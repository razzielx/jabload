// 3D loading preview (prototype initScene/drawScene/setView). The solver
// remains the source of truth; this scene only maps solver coordinates
// through `scale` (x=length, z=height, y=width) and is never authoritative.
// Three.js comes from the bundled npm package (no CDN dependency).
import { createEffect, deep, For, onSettled, snapshot } from 'solid-js';
import * as THREE from 'three';
import type { PackResult } from '../lib/domain/types';
import { vehicleSpaces } from '../lib/domain/vehicles';
import { occupiedLdm } from '../lib/solver/packing';
import { vehicleDimensionsLabel } from '../lib/format';
import { state, displayedPlans } from '../lib/state/app-state';

/** Per-cargo-row palette: every worksheet row gets its own color (by row
 *  order, cycling once there are more rows than colors). The first color is
 *  the Jabor accent blue (#278CD2) so the scene matches the parent brand.
 *  The legend dots below render from this same array, so scene and legend
 *  can never drift apart. */
const ROW_COLORS = [
  '#278cd2',
  '#e9a34b',
  '#8a77c7',
  '#36a58a',
  '#d97878',
  '#69a9b5',
  '#6aa84f',
  '#c77fb0',
  '#d9c153',
  '#a8834a',
];

/** Color for the cargo row an item came from — worksheet row order decides,
 *  never the placement/load order. Units of a stale plan that reference a row
 *  no longer in the worksheet fall back to a stable hash of the id, so their
 *  color does not jump around between redraws. */
const rowColor = (id: number | string, rowIds: (number | string)[]): string => {
  const at = rowIds.indexOf(id);
  if (at >= 0) return ROW_COLORS[at % ROW_COLORS.length];
  let h = 0;
  const s = String(id);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return ROW_COLORS[Math.abs(h) % ROW_COLORS.length];
};

type ViewName = 'top' | 'side' | 'iso';

export default function Viewer3D() {
  let canvas!: HTMLCanvasElement;

  // --- three.js state (plain closure vars: not reactive, drawn imperatively).
  let scene: THREE.Scene | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let cameraTarget: THREE.Vector3 | null = null;
  let cameraFitDistance = 6;
  let vehicleGroup: THREE.Group | null = null;
  let rafId = 0;
  let resizeObserver: ResizeObserver | null = null;
  const controls = { drag: false, lastX: 0, lastY: 0, theta: 0.75, phi: 1.05, radius: 1.0 };
  let currentView: ViewName = 'iso';

  const selectedPlan = (): PackResult | null => {
    const list = displayedPlans(state.result);
    return list[state.selectedPlan] ?? list[0] ?? null;
  };

  const isDark = (): boolean => {
    const t = document.documentElement.dataset.theme;
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  };

  const updateSceneTheme = () => {
    if (!scene || !renderer) return;
    const bg = isDark() ? 0x121d23 : 0xf1f5f6;
    scene.background = new THREE.Color(bg);
    renderer.setClearColor(bg, 1);
  };

  const updateCamera = () => {
    if (!camera) return;
    const target = cameraTarget ?? new THREE.Vector3(0, 0, 0);
    const r = cameraFitDistance * controls.radius;
    camera.position.set(
      target.x + Math.cos(controls.theta) * Math.sin(controls.phi) * r,
      target.y + Math.cos(controls.phi) * r,
      target.z + Math.sin(controls.theta) * Math.sin(controls.phi) * r,
    );
    camera.lookAt(target);
  };

  const resizeScene = () => {
    if (!renderer || !camera || !canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    updateCamera();
  };

  const setView = (view: ViewName) => {
    currentView = view;
    if (!camera) return;
    if (view === 'top') {
      controls.phi = 0.12;
      controls.theta = 0;
      controls.radius = 1.0;
    } else if (view === 'side') {
      controls.phi = 1.45;
      controls.theta = 0;
      controls.radius = 1.0;
    } else {
      controls.phi = 1.05;
      controls.theta = 0.75;
      controls.radius = 1.0;
    }
    updateCamera();
  };

  const disposeGroup = (group: THREE.Group) => {
    group.traverse((obj) => {
      const mesh = obj as unknown as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
      else mesh.material?.dispose();
    });
  };

  const drawScene = (p: PackResult, rowIds: (number | string)[]) => {
    if (!scene || !camera || !p) return;
    if (vehicleGroup) {
      scene.remove(vehicleGroup);
      disposeGroup(vehicleGroup);
    }
    vehicleGroup = new THREE.Group();
    scene.add(vehicleGroup);
    const spaces = vehicleSpaces(p.vehicle);
    const gap = spaces.length > 1 ? 350 : 0;
    const totalL = spaces.reduce((sum, x) => sum + x.L, 0) + gap * (spaces.length - 1);
    const maxW = Math.max(...spaces.map((x) => x.W));
    const maxH = Math.max(...spaces.map((x) => x.H));
    const scale = (1 / Math.max(totalL, maxW, maxH)) * 4.5;
    let offset = 0;
    spaces.forEach((space, index) => {
      const L = space.L * scale;
      const W = space.W * scale;
      const H = space.H * scale;
      const centerX = (-totalL / 2 + offset + space.L / 2) * scale;
      const geo = new THREE.BoxGeometry(L, H, W);
      const mat = new THREE.MeshPhongMaterial({ color: 0xb4c7ce, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false });
      const shell = new THREE.Mesh(geo, mat);
      shell.position.x = centerX;
      vehicleGroup!.add(shell);
      const wire = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x6e8791, transparent: true, opacity: 0.7 }));
      wire.position.x = centerX;
      vehicleGroup!.add(wire);
      const floor = new THREE.Mesh(new THREE.BoxGeometry(L, 0.035, W), new THREE.MeshPhongMaterial({ color: 0xd8e2e6 }));
      floor.position.set(centerX, -H / 2, 0);
      vehicleGroup!.add(floor);
      const doorX = (-totalL / 2 + offset + space.L) * scale;
      const doorPoints = [
        new THREE.Vector3(doorX, -H / 2, -W / 2),
        new THREE.Vector3(doorX, H / 2, -W / 2),
        new THREE.Vector3(doorX, H / 2, W / 2),
        new THREE.Vector3(doorX, -H / 2, W / 2),
        new THREE.Vector3(doorX, -H / 2, -W / 2),
      ];
      vehicleGroup!.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(doorPoints), new THREE.LineBasicMaterial({ color: 0x0078c1 })));
      p.placed
        .filter((pl) => (pl.spaceIndex || 0) === index)
        .forEach((pl) => {
          const d = pl.d.map((x) => x * scale);
          const g = new THREE.BoxGeometry(d[0], d[2], d[1]);
          const color = rowColor(pl.item.id, rowIds);
          const mesh = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color, shininess: 35 }));
          mesh.position.set(
            (-totalL / 2 + offset + pl.x + pl.d[0] / 2) * scale,
            -H / 2 + (pl.z + pl.d[2] / 2) * scale,
            -W / 2 + (pl.y + pl.d[1] / 2) * scale,
          );
          vehicleGroup!.add(mesh);
          const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x35505a, transparent: true, opacity: 0.7 }));
          edge.position.copy(mesh.position);
          vehicleGroup!.add(edge);
        });
      offset += space.L + gap;
    });
    vehicleGroup.position.set(0, 0, 0);
    // Fit the complete loading body, including unused space, into the view.
    const bounds = new THREE.Box3().setFromObject(vehicleGroup);
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    cameraTarget = sphere.center.clone();
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
    const limitingFov = Math.min(verticalFov, horizontalFov);
    cameraFitDistance = (sphere.radius / Math.sin(limitingFov / 2)) * 1.04;
    controls.radius = 1;
    setView(currentView);
  };

  onSettled(() => {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f6);
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 10000);
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    } catch {
      // No WebGL (blocked/driver issue): keep the rest of the page usable.
      canvas.parentElement!.innerHTML =
        '<div style="padding:30px;text-align:center;color:var(--muted)">3D náhled se nepodařilo inicializovat (WebGL není dostupné).</div>';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0xf1f5f6, 1);
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const light = new THREE.DirectionalLight(0xffffff, 0.85);
    light.position.set(1, 2, 3);
    scene.add(light);
    const light2 = new THREE.DirectionalLight(0xffffff, 0.35);
    light2.position.set(-2, 1, -1);
    scene.add(light2);

    // Orbit controls: one finger / mouse drag rotates, wheel or two-finger
    // pinch zooms (prototype mouse semantics extended with touch).
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDist = 0;
    const pinchDistance = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const resumeDragFromRemaining = () => {
      const [p] = [...pointers.values()];
      controls.drag = true;
      controls.lastX = p.x;
      controls.lastY = p.y;
    };
    canvas.addEventListener('pointerdown', (e) => {
      // Capture is an enhancement; synthetic or already-released pointers can
      // legitimately reject it.
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        controls.drag = true;
        controls.lastX = e.clientX;
        controls.lastY = e.clientY;
      } else if (pointers.size === 2) {
        controls.drag = false;
        pinchDist = pinchDistance();
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size >= 2) {
        // Pinch: spreading fingers zooms in (radius shrinks).
        const dist = pinchDistance();
        if (pinchDist > 0 && dist > 0) {
          controls.radius = Math.max(0.65, Math.min(2.8, controls.radius * (pinchDist / dist)));
          updateCamera();
        }
        pinchDist = dist;
        return;
      }
      if (!controls.drag) return;
      const dx = e.clientX - controls.lastX;
      const dy = e.clientY - controls.lastY;
      controls.lastX = e.clientX;
      controls.lastY = e.clientY;
      controls.theta -= dx * 0.008;
      controls.phi = Math.max(0.15, Math.min(1.48, controls.phi + dy * 0.008));
      updateCamera();
    });
    const endPointer = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        controls.drag = false;
        pinchDist = 0;
      } else if (pointers.size === 1) {
        pinchDist = 0;
        resumeDragFromRemaining();
      }
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        controls.radius = Math.max(0.65, Math.min(2.8, controls.radius + e.deltaY * 0.001));
        updateCamera();
      },
      { passive: false },
    );
    window.addEventListener('resize', resizeScene);
    if (window.ResizeObserver) {
      resizeObserver = new ResizeObserver(() => resizeScene());
      resizeObserver.observe(canvas.parentElement!);
    }
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemThemeChange = () => updateSceneTheme();
    systemTheme.addEventListener('change', onSystemThemeChange);
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (renderer && scene && camera) renderer.render(scene, camera);
    };
    animate();
    updateSceneTheme();
    // One-shot initial draw: snapshot() keeps the imperative scene code off
    // the live store proxy (the redraw effect below tracks via deep()).
    const plan = selectedPlan();
    if (plan) drawScene(snapshot(plan), snapshot(state.cargo).map((item) => item.id));

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resizeScene);
      systemTheme.removeEventListener('change', onSystemThemeChange);
      if (vehicleGroup && scene) {
        scene.remove(vehicleGroup);
        disposeGroup(vehicleGroup);
      }
      vehicleGroup = null;
      scene = null;
      renderer?.dispose();
      renderer = null;
      camera = null;
    };
  });

  // Redraw whenever the selected plan changes (result or selection) or the
  // worksheet rows change (row order drives the per-row colors). The compute
  // phase deep-tracks the plan and the cargo ids and hands the apply phase
  // plain data — drawScene reads placements imperatively and must never touch
  // proxies.
  createEffect(
    () => {
      const p = selectedPlan();
      if (!p) return null;
      return { plan: deep(p), rowIds: state.cargo.map((item) => item.id) };
    },
    (snap) => {
      if (snap) drawScene(snap.plan, snap.rowIds);
    },
  );

  // Follow theme changes: store mode via the effect, system preference via the
  // matchMedia listener registered in onSettled.
  createEffect(
    () => state.theme,
    () => updateSceneTheme(),
  );

  const plan = selectedPlan;

  return (
    <>
      <div class="viewerhead">
        <div>
          <strong style="font-size:12px">3D náhled nakládky</strong>
          <div class="muted" style="font-size:10px">
            {plan()
              ? `${plan()!.vehicle.name} · ${plan()!.placed.length} ks · ${occupiedLdm(plan()!).toFixed(2)} ldm od kabiny`
              : 'Vybrané vozidlo'}
          </div>
        </div>
        <button class="btn small" type="button" onClick={() => setView('iso')}>
          ↻ Obnovit pohled
        </button>
      </div>
      <div class="viewer">
        <canvas ref={canvas} id="scene" />
        <div class="viewbadge">
          {plan() ? `${vehicleDimensionsLabel(plan()!.vehicle)} ložného prostoru` : 'Ložný prostor · pohled zezadu'}
        </div>
        <div class="viewcontrols">
          <button type="button" onClick={() => setView('top')}>
            Shora
          </button>
          <button type="button" onClick={() => setView('side')}>
            Z boku
          </button>
          <button type="button" onClick={() => setView('iso')}>
            3D
          </button>
        </div>
      </div>
      <div class="viewerfoot">
        <div class="legend">
          {/* One dot per cargo row, same palette/order as the 3D boxes. */}
          <For each={state.cargo}>
            {(item, index) => (
              <span>
                <i class="dot" style={`background:${ROW_COLORS[index() % ROW_COLORS.length]}`} />
                {item.name.trim() || `Položka ${index() + 1}`}
              </span>
            )}
          </For>
        </div>
        <span>Kabina na začátku ložné délky · nakládací vrata na konci · tažením otáčejte, dvěma prsty přibližujte</span>
      </div>
    </>
  );
}
