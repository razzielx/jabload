// Quick-add row (prototype addQuickCargo()): Enter in any field adds the line;
// invalid input surfaces in the shared worksheet error slot.
import { createSignal } from 'solid-js';
import { addCargoItem, setStore } from '../lib/state/app-state';

let nameInput: HTMLInputElement | undefined;

export default function QuickAdd() {
  const [name, setName] = createSignal('');
  const [qty, setQty] = createSignal('1');
  const [L, setL] = createSignal('800');
  const [W, setW] = createSignal('600');
  const [H, setH] = createSignal('500');
  const [kgPer, setKgPer] = createSignal('50');

  const add = () => {
    const q = +qty(),
      l = +L(),
      w = +W(),
      h = +H(),
      k = +kgPer();
    if (!Number.isInteger(q) || q < 1 || ![l, w, h].every((v) => Number.isFinite(v) && v > 0) || !Number.isFinite(k) || k < 0) {
      setStore((s) => {
        s.error = 'Zadejte platné množství, kladné rozměry a nezápornou hmotnost.';
      });
      return;
    }
    addCargoItem({
      id: Date.now() + Math.random(),
      name: name().trim(),
      qty: q,
      L: l,
      W: w,
      H: h,
      kg: k,
      stop: 1,
      stack: false,
      stackOverride: 'default',
      maxStack: 1,
      rot: true,
    });
    setStore((s) => {
      s.error = null;
    });
    setName('');
    nameInput?.focus();
  };

  const enterAdds = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };

  return (
    <div class="quick-add" aria-label="Rychlé přidání nákladu">
      <div class="quick-add-title">Přidat náklad</div>
      <div class="quick-add-grid">
        <div class="field quick-name">
          <label for="quickName">Popis</label>
          <input
            id="quickName"
            type="text"
            placeholder="Např. Paleta zboží"
            autocomplete="off"
            ref={(el) => {
              nameInput = el;
            }}
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
            onKeyDown={enterAdds}
          />
        </div>
        <div class="field">
          <label for="quickQty">Ks</label>
          <input id="quickQty" type="number" min="1" value={qty()} onInput={(e) => setQty(e.currentTarget.value)} onKeyDown={enterAdds} />
        </div>
        <div class="field">
          <label for="quickL">Délka (mm)</label>
          <input id="quickL" type="number" min="1" value={L()} onInput={(e) => setL(e.currentTarget.value)} onKeyDown={enterAdds} />
        </div>
        <div class="field">
          <label for="quickW">Šířka (mm)</label>
          <input id="quickW" type="number" min="1" value={W()} onInput={(e) => setW(e.currentTarget.value)} onKeyDown={enterAdds} />
        </div>
        <div class="field">
          <label for="quickH">Výška (mm)</label>
          <input id="quickH" type="number" min="1" value={H()} onInput={(e) => setH(e.currentTarget.value)} onKeyDown={enterAdds} />
        </div>
        <div class="field">
          <label for="quickKg">kg / kus</label>
          <input id="quickKg" type="number" min="0" value={kgPer()} onInput={(e) => setKgPer(e.currentTarget.value)} onKeyDown={enterAdds} />
        </div>
        <button class="btn primary quick-add-btn" type="button" title="Přidat položku" onClick={add}>
          ＋
        </button>
      </div>
      <div class="quick-add-hint">Stiskněte Enter v kterémkoli poli pro přidání položky.</div>
    </div>
  );
}
