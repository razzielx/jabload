// Editable cargo worksheet table (prototype renderCargo()). Numeric cells are
// controlled (value={String(...)}) so the store stays the source of truth.
// Rows are keyed by item id: "Obnovit ukázku" swaps in fresh objects with the
// same ids, and identity keying would rebuild every row (UNSTABLE_LIST_IDENTITY).
import { For, Show, createMemo, createSignal } from 'solid-js';
import type { CargoItem } from '../lib/domain/types';
import { removeCargoItem, state, updateCargoField } from '../lib/state/app-state';
import { cargoTotals } from '../lib/state/totals';
import { kg } from '../lib/format';

export default function CargoTable() {
  // Which rows show their advanced per-item options (prototype details rows).
  const [openRows, setOpenRows] = createSignal<Set<number>>(new Set());

  const totals = createMemo(() => cargoTotals(state.cargo));

  const toggleRow = (i: number) => {
    setOpenRows((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const numField = (
    item: CargoItem,
    index: () => number,
    key: 'qty' | 'L' | 'W' | 'H' | 'kg' | 'maxStack',
    ariaLabel: string,
    min: number,
  ) => (
    <td>
      <input
        class="num"
        type="number"
        min={min}
        aria-label={ariaLabel}
        value={String(item[key])}
        onInput={(e) => updateCargoField(index(), key, Number(e.currentTarget.value))}
      />
    </td>
  );

  return (
    <>
      <div class="tablewrap">
        <table class="cargo-table">
          <thead>
            <tr>
              <th style="width:29%">Popis</th>
              <th>Ks</th>
              <th>Délka</th>
              <th>Šířka</th>
              <th>Výška</th>
              <th>kg / kus</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <For each={state.cargo} keyed={(item) => item.id}>
              {(item, index) => (
                <>
                  <tr>
                    <td>
                      <input
                        value={item().name}
                        aria-label="Popis"
                        onInput={(e) => updateCargoField(index(), 'name', e.currentTarget.value)}
                      />
                    </td>
                    {numField(item(), index, 'qty', 'Počet kusů', 1)}
                    {numField(item(), index, 'L', 'Délka v milimetrech', 1)}
                    {numField(item(), index, 'W', 'Šířka v milimetrech', 1)}
                    {numField(item(), index, 'H', 'Výška v milimetrech', 1)}
                    {numField(item(), index, 'kg', 'Hmotnost kusu v kilogramech', 0)}
                    <td>
                      <button
                        class="row-options"
                        type="button"
                        aria-expanded={openRows().has(index()) ? 'true' : 'false'}
                        aria-label={openRows().has(index()) ? 'Skrýt možnosti' : 'Další možnosti'}
                        onClick={() => toggleRow(index())}
                      >
                        ⋮
                      </button>
                      <button
                        class="delete"
                        type="button"
                        title="Odebrat položku"
                        aria-label={`Odebrat ${item().name}`}
                        onClick={() => {
                          removeCargoItem(index());
                          setOpenRows(new Set<number>());
                        }}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                  <tr class={openRows().has(index()) ? 'details-row' : 'details-row hidden'}>
                    <td colspan="8">
                      <div class="item-details">
                        <label>
                          Pořadí vykládky{' '}
                          <select
                            value={String(item().stop)}
                            onChange={(e) => updateCargoField(index(), 'stop', Number(e.currentTarget.value))}
                          >
                            <option value="1">Vykládka 1</option>
                            <option value="2">Vykládka 2</option>
                            <option value="3">Vykládka 3</option>
                            <option value="4">Vykládka 4</option>
                          </select>
                        </label>
                        <label>
                          Stohovatelnost{' '}
                          <select
                            value={item().stackOverride}
                            onChange={(e) => updateCargoField(index(), 'stackOverride', e.currentTarget.value)}
                          >
                            <option value="default">Podle výchozího nastavení</option>
                            <option value="yes">Stohovatelný</option>
                            <option value="no">Nestohovatelný</option>
                          </select>
                        </label>
                        <label>
                          Max. počet kusů ve sloupci{' '}
                          <input
                            type="number"
                            min="1"
                            max="20"
                            step="1"
                            style="width:62px"
                            value={String(item().maxStack)}
                            onInput={(e) => updateCargoField(index(), 'maxStack', Number(e.currentTarget.value))}
                          />
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={item().rot}
                            onChange={(e) => updateCargoField(index(), 'rot', e.currentTarget.checked)}
                          />{' '}
                          Povolit otočení
                        </label>
                      </div>
                    </td>
                  </tr>
                </>
              )}
            </For>
            <Show when={!state.cargo.length}>
              <tr class="empty-row">
                <td colspan="7">Zatím žádné položky — přidejte je dole rychlým formulářem nebo extrakcí přes ✦ AI.</td>
              </tr>
            </Show>
          </tbody>
        </table>
      </div>
      <div class="tablefoot">
        <strong>{totals().pcs} ks</strong>
        <span>
          {kg(totals().kg)} · {totals().vol.toFixed(2)} m³ · {totals().footprint.toFixed(2)} m² podlahy
        </span>
      </div>
    </>
  );
}
