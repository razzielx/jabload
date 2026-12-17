// Results panel (prototype showResults + cardHtml): recommendation card,
// shipment metrics, 3D viewer, split details, vehicle cards and the standing
// disclaimer. Result semantics per PRD §10.4: heuristic failure is reported as
// "no solution found", never as infeasibility; unassigned cargo stays visible.
//
// DOM order mirrors the prototype: recommendation → summary metrics → viewer →
// splitSection (success/split/warning) → alternatives → footer note.
import { For, Show, createEffect, createMemo } from 'solid-js';
import type { PackResult } from '../lib/domain/types';
import { vehicleFloorArea, vehicleVolume } from '../lib/domain/vehicles';
import { occupiedLdm } from '../lib/solver/packing';
import { kg, m2, payloadLabel, vehicleDimensionsLabel } from '../lib/format';
import { computing, displayedPlans, selectPlan, state } from '../lib/state/app-state';
import { unitTotals } from '../lib/state/totals';
import Viewer3D from './Viewer3D';

export default function ResultsPanel() {
  const statusText = (): string => {
    if (computing()) return 'Probíhá výpočet…';
    const r = state.result;
    if (!r) return 'Čeká se na zadání nákladu';
    return r.status === 'timeout' ? 'Výpočet dokončen · časový limit vyčerpán' : 'Výpočet dokončen';
  };

  return (
    <section class="panel">
      <div class="panelhead">
        <div>
          <div class="paneltitle">2. Doporučené vozidlo</div>
          <div class="panelhint">Nejlepší varianta pro celou zásilku a alternativy</div>
        </div>
        <span class="muted" style="font-size:10px">{statusText()}</span>
      </div>
      <div class="panelbody">
        <Show when={!state.result} fallback={<ResultsContent />}>
          <div class="results-empty">
            <div class="emptyicon">▱</div>
            <h3>Zde se zobrazí doporučení vozidla</h3>
            <Show
              when={computing()}
              fallback={
                <p>
                  Vyplňte údaje o nákladu a stiskněte „Najít vhodné vozidlo“ — JabLoad najde vhodná vozidla a
                  zobrazí nakládku v 3D náhledu.
                </p>
              }
            >
              <p>Probíhá hledání vhodných vozidel…</p>
            </Show>
          </div>
        </Show>
      </div>
    </section>
  );
}

function ResultsContent() {
  let detailsEl: HTMLDetailsElement | undefined;

  const plans = (): PackResult[] => displayedPlans(state.result);

  // The prototype closed the alternatives panel on every fresh result; mirror
  // that by resetting `open` whenever a new result lands.
  createEffect(
    () => state.result,
    () => {
      if (detailsEl) detailsEl.open = false;
    },
  );

  const metrics = createMemo(() => {
    const r = state.result;
    return r ? unitTotals(r.units) : null;
  });

  const alternativesTitle = (): { title: string; muted: boolean } => {
    const t = state.result?.type;
    if (t === 'split') return { title: 'Vozidla v tomto plánu', muted: true };
    if (t === 'partial') return { title: 'Vozidla k prohlédnutí', muted: true };
    return { title: 'Další vhodná vozidla', muted: t !== 'none' };
  };

  const type = () => state.result!.type;
  const firstPlan = () => state.result!.plans[0];

  return (
    <div class="results-content" style="display:block">
      <Show when={state.result!.status === 'timeout'}>
        <div class="warning">
          Byl vyčerpán časový limit pro hledání řešení — výsledek nemusí být úplný. Neúspěch hledání nedokazuje, že
          řešení neexistuje; zkuste zmenšit zásilku nebo omezení.
        </div>
      </Show>

      <Show when={type() === 'single'}>
        <div class="recommend">
          <div class="rec-top">
            <div>
              <span class="tag">✓ Celá zásilka se vejde</span>
              <div class="rec-name">{firstPlan().vehicle.name}</div>
              <div class="rec-meta">
                {firstPlan().vehicle.class} · {vehicleDimensionsLabel(firstPlan().vehicle)} vnitřní rozměry
              </div>
            </div>
            <div style="text-align:right">
              <div class="tag">Doporučeno</div>
              <div class="rec-side">1 vozidlo</div>
            </div>
          </div>
          <RecStats plan={firstPlan()} pcs={metrics()?.pcs ?? 0} />
        </div>
      </Show>

      <Show when={type() === 'split'}>
        <div class="recommend recommend-split">
          <span class="tag tag-warn">
            {state.result!.splits[0].complete ? 'Kompletní řešení s více vozidly' : 'Částečné rozdělení mezi vozidla'}
          </span>
          <div class="rec-name">
            {state.result!.splits[0].vehicles.length} vozidel{' '}
            {state.result!.splits[0].complete ? 'potřeba' : 'zatím přiřazeno'}
          </div>
          <div class="rec-meta">
            Nepodařilo se najít řešení pro jedno vozidlo. Plánovač zkouší další vozidla a může kombinovat různé typy.
          </div>
        </div>
      </Show>

      <Show when={type() === 'none'}>
        <div class="warning">
          Žádný profil vozidla nevyhovuje maximálním rozměrům a požadavkům na přístup. Zvyšte nebo zrušte některý z
          maximálních rozměrů.
        </div>
      </Show>

      <Show when={type() === 'partial' && state.result!.plans.length}>
        <div class="recommend recommend-partial">
          <span class="tag tag-warn">Pouze částečné naložení</span>
          <div class="rec-name">{firstPlan().vehicle.name}</div>
          <div class="rec-meta">
            Umístěno {firstPlan().placed.length} z {metrics()?.pcs ?? 0} kusů pomocí heuristiky.
          </div>
        </div>
      </Show>
      <Show when={type() === 'partial' && !state.result!.plans.length}>
        <div class="warning">Žádný profil vozidla nevyhovuje aktuálnímu požadavku na přístup.</div>
      </Show>

      <div class="summary">
        <div class="metric">
          <div class="label">Celkem kusů</div>
          <div class="value">{metrics()?.pcs ?? '—'}</div>
        </div>
        <div class="metric">
          <div class="label">Celková hmotnost</div>
          <div class="value">{metrics() ? `${kg(metrics()!.kg)} kg` : '—'}</div>
        </div>
        <div class="metric">
          <div class="label">Objem nákladu</div>
          <div class="value">{metrics() ? `${metrics()!.vol.toFixed(2)} m³` : '—'}</div>
        </div>
        <div class="metric">
          <div class="label">Půdorysná plocha nákladu</div>
          <div class="value">{metrics() ? `${metrics()!.footprint.toFixed(2)} m²` : '—'}</div>
          <div class="unit">Součet ploch podstav bez stohování</div>
        </div>
      </div>

      <Viewer3D />

      {/* splitSection: prototype position — after the viewer, before alternatives. */}
      <Show when={type() === 'single'}>
        <div class="successnote">
          Celý náklad se vejde do jednoho vozidla. Jde o preferovanou variantu nabídky. Před potvrzením ověřte
          skutečnou vlastní a užitečnou hmotnost vozidla a omezení zatížení náprav.
        </div>
      </Show>
      <Show when={type() === 'split'}>
        <SplitBox />
      </Show>
      <Show when={type() === 'partial' && state.result!.plans.length}>
        <div class="warning">
          Zbývá nepřiřazeno {firstPlan().remaining.length} kusů. Zkuste větší vozidlo, zvyšte maximální počet vozidel
          nebo upravte omezení nákladu. Neúspěch heuristiky nedokazuje, že neexistuje platné řešení.
        </div>
      </Show>

      <Show when={plans().length}>
        <details class="alternatives" ref={(el) => { detailsEl = el; }}>
          <summary>
            {alternativesTitle().title}{' '}
            <Show when={alternativesTitle().muted}>
              <span class="muted" style="font-weight:450">· Vyberte pro zobrazení</span>
            </Show>
          </summary>
          <div class="vehiclecards">
            <For each={plans()}>
              {(p, i) => (
                <div
                  class={i() === state.selectedPlan ? 'vcard active' : 'vcard'}
                  role="button"
                  tabindex="0"
                  aria-pressed={i() === state.selectedPlan ? 'true' : 'false'}
                  onClick={() => selectPlan(i())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectPlan(i());
                    }
                  }}
                >
                  <div class="vname">{p.vehicle.name}</div>
                  <div class="vdesc">{p.vehicle.class}</div>
                  <div class="vmetrics">
                    <span>
                      {((100 * p.floorArea) / vehicleFloorArea(p.vehicle)).toFixed(0)} % podlahy ·{' '}
                      {((100 * p.volume) / vehicleVolume(p.vehicle)).toFixed(0)} % objemu
                    </span>
                    <span>
                      {occupiedLdm(p).toFixed(2)} ldm · {kg(p.weight)} / {payloadLabel(p.vehicle)}
                    </span>
                  </div>
                </div>
              )}
            </For>
          </div>
        </details>
      </Show>

      <div class="footer-note">
        LDM znamená podélnou délku obsazenou nákladem od přední stěny ložného prostoru (u kabiny); u soupravy se délky
        obou samostatných prostorů sčítají. Algoritmus minimalizuje obsazenou délku od kabiny a kontroluje pouze
        celkovou hmotnost nákladu proti užitečné hmotnosti vozidla. Neprovádí výpočet těžiště ani rozložení zatížení
        náprav. Před nakládkou ověřte skutečnou užitečnou hmotnost a zákonné limity.
      </div>
    </div>
  );
}

function RecStats(props: { plan: PackResult; pcs: number }) {
  const p = () => props.plan;
  // Memos, not body reads: the plan proxy can be swapped (plan selection) and
  // the derived values must track with it.
  const floorTotal = createMemo(() => vehicleFloorArea(p().vehicle));
  const payloadOk = createMemo(() => Number.isFinite(p().vehicle.payload));
  return (
    <div class="rec-stats">
      <div class="rec-stat">
        <b>
          {m2(p().floorArea)} / {m2(floorTotal())} m²
        </b>
        <span>Obsazená / celková plocha</span>
      </div>
      <div class="rec-stat">
        <b>{((100 * p().floorArea) / floorTotal()).toFixed(1)}%</b>
        <span>Využití podlahové plochy</span>
      </div>
      <div class="rec-stat">
        <b>{((100 * p().volume) / vehicleVolume(p().vehicle)).toFixed(1)}%</b>
        <span>Využití objemu</span>
      </div>
      <div class="rec-stat">
        <b>{kg(p().weight)} kg</b>
        <span>Hmotnost nákladu</span>
      </div>
      <div class="rec-stat">
        <b>{payloadOk() ? `${kg(p().vehicle.payload - p().weight)} kg` : '—'}</b>
        <span>{payloadOk() ? 'Zbývající nosnost' : 'Nosnost nezadána'}</span>
      </div>
      <div class="rec-stat">
        <b>{occupiedLdm(p()).toFixed(2)} ldm</b>
        <span>Ložná délka od kabiny</span>
      </div>
      <div class="rec-stat">
        <b>
          {p().placed.length}/{props.pcs}
        </b>
        <span>Naložené kusy</span>
      </div>
    </div>
  );
}

function SplitBox() {
  const split = () => state.result!.splits[0];
  return (
    <div class="splitbox">
      <div class="splithead">
        <span>Navržené rozdělení vozidel</span>
        <span>{split().vehicles.length} vozidel</span>
      </div>
      <For each={split().vehicles}>
        {(p, i) => (
          <div class="splitrow">
            <span>
              <b>Vozidlo {i() + 1}:</b> {p.vehicle.name}
            </span>
            <span>
              {p.placed.length} ks · {kg(p.weight)} kg · {occupiedLdm(p).toFixed(2)} ldm · {m2(p.floorArea)} m²
              podlahy
            </span>
          </div>
        )}
      </For>
      <Show
        when={split().complete}
        fallback={
          <div class="warning">
            {split().remaining?.length ?? 0} kusů zůstává nepřiřazeno. Zvyšte maximální počet vozidel nebo
            zkontrolujte rozměry, hmotnost a omezení nákladu.
          </div>
        }
      >
        <div class="successnote">Veškerý náklad byl přiřazen vybraným vozidlům.</div>
      </Show>
    </div>
  );
}
