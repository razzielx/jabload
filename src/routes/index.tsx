// The single page: worksheet panel (left) + results panel (right), matching
// the v15 prototype layout. All solver work happens in the worker (TASK-029);
// this route only wires state to components.
import { Title } from '@solidjs/meta';
import { Show } from 'solid-js';
import AiExtract from '../components/AiExtract';
import CargoTable from '../components/CargoTable';
import ConstraintsPanel from '../components/ConstraintsPanel';
import QuickAdd from '../components/QuickAdd';
import ResultsPanel from '../components/ResultsPanel';
import Toast from '../components/Toast';
import { vehicleFloorArea } from '../lib/domain/vehicles';
import {
  cancelCompute,
  computing,
  cycleTheme,
  findVehicle,
  newOrder,
  resetSample,
  showToast,
  state,
} from '../lib/state/app-state';
import { cargoTotals, summaryString } from '../lib/state/totals';

const THEME_TEXT: Record<string, string> = {
  system: 'Motiv: systém',
  light: 'Světlý motiv',
  dark: 'Tmavý motiv',
};
const THEME_TITLE: Record<string, string> = {
  system: 'Motiv: podle systému',
  light: 'Motiv: světlý',
  dark: 'Motiv: tmavý',
};

/** Plain-text export of the current recommendation (prototype exportBtn). */
function exportSummary(): void {
  const r = state.result;
  if (!r) {
    showToast('Nejprve vypočítejte doporučené vozidlo.');
    return;
  }
  const t = cargoTotals(state.cargo);
  const lines = [
    'Doporučení přepravy JabLoad',
    `Počet kusů: ${t.pcs}`,
    `Hmotnost nákladu: ${t.kg} kg`,
    `Objem nákladu: ${t.vol.toFixed(2)} m³`,
    `Půdorysná plocha bez stohování: ${t.footprint.toFixed(2)} m²`,
    `Výsledek: ${r.type}`,
  ];
  if (r.status === 'timeout') {
    lines.push('Pozor: hledání doběhlo na časový limit — výsledek nemusí být úplný.');
  }
  if (r.type === 'single') {
    lines.push(`Doporučeno: ${r.plans[0].vehicle.name}`);
  } else {
    r.plans.forEach((p, i) =>
      lines.push(
        `Vozidlo ${i + 1}: ${p.vehicle.name} — ${p.placed.length} ks, ${p.weight} kg, ${(p.floorArea / 1e6).toFixed(2)} m² půdorysné plochy (${((100 * p.floorArea) / vehicleFloorArea(p.vehicle)).toFixed(1)} % podlahy)`,
      ),
    );
  }
  lines.push(
    '',
    'Pouze orientační výsledek. Ověřte parametry vozidla, užitečnou hmotnost, zatížení náprav, zajištění nákladu a zákonné limity.',
  );
  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'jabload-doporuceni.txt';
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Home() {
  return (
    <>
      <Title>JabLoad — Plánování přepravy</Title>
      <div class="app">
        <header class="topbar">
          <div class="brand">
            <div class="logo">↗</div>JabLoad{' '}
            <span style="font-weight:450;color:#8792a2;font-size:12px">/ Plánovač přepravy</span>
          </div>
          <div class="topright">
            <button
              class="btn small"
              type="button"
              aria-label={THEME_TITLE[state.theme]}
              title={THEME_TITLE[state.theme]}
              onClick={cycleTheme}
            >
              {THEME_TEXT[state.theme]}
            </button>
          </div>
        </header>
        <main>
          <div class="pagehead">
            <div>
              <div class="eyebrow">Přepravní poptávka · Nová nabídka</div>
              <h1>Najděte vhodné vozidlo</h1>
              <div class="sub">Zadejte náklad. JabLoad vybere vhodné vozidlo, případně navrhne rozdělení.</div>
            </div>
            <div class="head-actions">
              <button class="btn" type="button" onClick={newOrder}>
                ＋ Nová zakázka
              </button>
              <button class="btn" type="button" onClick={resetSample}>
                ↺ Obnovit ukázku
              </button>
              <button class="btn" type="button" onClick={exportSummary}>
                ↓ Exportovat souhrn
              </button>
            </div>
          </div>
          <div class="layout">
            <section class="panel">
              <div class="panelhead">
                <div>
                  <div class="paneltitle">1. Zadejte zásilku</div>
                  <div class="panelhint">Začněte rozměry a hmotností nákladu</div>
                </div>
                <div class="panelhead-actions">
                  <AiExtract />
                </div>
              </div>
              <div class="panelbody">
                <div class="sectionline">
                  <strong>Položky nákladu</strong>
                </div>
                <CargoTable />
                <QuickAdd />
                <ConstraintsPanel />
                <div class="actionrow">
                  <div class="input-summary">
                    <span>{summaryString(state.cargo)}</span>
                    <span>mm · kg</span>
                  </div>
                  <Show when={state.error}>
                    <div class="inline-error" role="alert">
                      {state.error}
                    </div>
                  </Show>
                  <div class="button-row">
                    <button class="btn primary" type="button" disabled={computing()} onClick={findVehicle}>
                      {computing() ? 'Probíhá výpočet…' : 'Najít vhodné vozidlo →'}
                    </button>
                    <Show when={computing()}>
                      <button class="btn" type="button" onClick={cancelCompute}>
                        Zrušit
                      </button>
                    </Show>
                  </div>
                </div>
              </div>
            </section>
            <ResultsPanel />
          </div>
        </main>
      </div>
      <Toast />
    </>
  );
}
