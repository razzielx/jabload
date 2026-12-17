// Advanced constraints (prototype constraintbox): vehicle-type filter, access
// mode, vehicle-count cap, max vehicle dimensions, upright/no-stack switches,
// plus the "N active" summary. The solver only *collects* access/stop info for
// filtering — side access and unloading order are not enforced (PRD §10.2),
// which the advanced note states.
import { For } from 'solid-js';
import { VEHICLES } from '../lib/domain/vehicles';
import { activeConstraintCount, setStore, state, toggleConstraints, toggleVehicleFilter } from '../lib/state/app-state';

export default function ConstraintsPanel() {
  const o = () => state.options;

  return (
    <div class="constraintbox">
      <div
        class="constrainttop"
        role="button"
        tabindex="0"
        aria-expanded={state.constraintsOpen ? 'true' : 'false'}
        onClick={toggleConstraints}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleConstraints();
          }
        }}
      >
        <span>{state.constraintsOpen ? '−' : '＋'} &nbsp; Pokročilé požadavky <span class="muted" style="font-weight:450">(volitelné)</span></span>
        <span class="constraint-summary">
          {/* "omezení" is an invariant neuter noun — the same form serves every count. */}
          {activeConstraintCount() ? `${activeConstraintCount()} omezení` : 'Bez omezení'}
        </span>
        <span class="muted">{state.constraintsOpen ? 'Skrýt' : 'Zobrazit'}</span>
      </div>
      <div class={state.constraintsOpen ? '' : 'hidden'}>
        <div class="constraintgrid">
          <div class="vehicle-filter">
            <span class="vehicle-filter-label">Optimalizovat pro typy vozidel</span>
            <div class="vehicle-filter-buttons" role="group" aria-label="Typy vozidel">
              <For each={VEHICLES}>
                {(v) => (
                  <button
                    type="button"
                    class={o().selectedVehicleIds.includes(v.id) ? 'vehicle-filter-btn active' : 'vehicle-filter-btn'}
                    aria-pressed={o().selectedVehicleIds.includes(v.id) ? 'true' : 'false'}
                    onClick={() => toggleVehicleFilter(v.id)}
                  >
                    {v.name}
                  </button>
                )}
              </For>
            </div>
          </div>
          <div class="field">
            <label for="accessSelect">Požadovaný způsob nakládky</label>
            <select
              id="accessSelect"
              value={o().access}
              onChange={(e) => setStore((s) => { s.options.access = e.currentTarget.value as typeof s.options.access; })}
            >
              <option value="any">Libovolný</option>
              <option value="rear">Zadní</option>
              <option value="side">Boční</option>
              <option value="rear-side">Zadní + boční</option>
            </select>
          </div>
          <div class="field">
            <label for="maxVehiclesSelect">Maximální počet vozidel</label>
            <select
              id="maxVehiclesSelect"
              value={String(o().maxVehicles)}
              onChange={(e) => setStore((s) => { s.options.maxVehicles = Number(e.currentTarget.value); })}
            >
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
              <option value="6">6</option>
              <option value="8">8</option>
              <option value="10">10</option>
            </select>
          </div>
          <div class="field">
            <label for="maxVehicleL">Max. délka vozidla (mm)</label>
            <input
              id="maxVehicleL"
              type="number"
              min="1"
              placeholder="Bez omezení"
              value={o().maxVehicleL ?? ''}
              onInput={(e) => setStore((s) => { s.options.maxVehicleL = e.currentTarget.value === '' ? null : Number(e.currentTarget.value); })}
            />
          </div>
          <div class="field">
            <label for="maxVehicleW">Max. šířka vozidla (mm)</label>
            <input
              id="maxVehicleW"
              type="number"
              min="1"
              placeholder="Bez omezení"
              value={o().maxVehicleW ?? ''}
              onInput={(e) => setStore((s) => { s.options.maxVehicleW = e.currentTarget.value === '' ? null : Number(e.currentTarget.value); })}
            />
          </div>
          <div class="field">
            <label for="maxVehicleH">Max. výška vozidla (mm)</label>
            <input
              id="maxVehicleH"
              type="number"
              min="1"
              placeholder="Bez omezení"
              value={o().maxVehicleH ?? ''}
              onInput={(e) => setStore((s) => { s.options.maxVehicleH = e.currentTarget.value === '' ? null : Number(e.currentTarget.value); })}
            />
          </div>
        </div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:11px">
          <label class="checkrow">
            <input type="checkbox" checked={o().upright} onChange={(e) => setStore((s) => { s.options.upright = e.currentTarget.checked; })} /> Přepravovat
            nastojato
          </label>
          <label class="checkrow">
            <input type="checkbox" checked={o().noStack} onChange={(e) => setStore((s) => { s.options.noStack = e.currentTarget.checked; })} /> Standardně
            zakázat stohování
          </label>
        </div>
        <div class="advanced-note">
          Stohovatelnost a pořadí vykládky nastavíte u každé položky. Kontrola pořadí vykládky a bočního přístupu zatím nejsou implementovány.
        </div>
      </div>
    </div>
  );
}
