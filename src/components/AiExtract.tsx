// AI extraction entry point: a small button next to the worksheet tag opens a
// modal with the order text; the Cloudflare Worker turns it into cargo rows
// that REPLACE the worksheet (agreed apply mode). Rows the model could not
// fill completely are skipped and reported via toast. Closing the dialog
// aborts an in-flight extraction. (Re-transform trigger comment.)
import { createEffect, createSignal, Show } from 'solid-js';
import { ExtractFailedError, extractCargo } from '../lib/ai/extract';
import { replaceCargo, showToast } from '../lib/state/app-state';

const SAMPLE_TEXT = `Prosím o přepravu:
- 3 euro palety, 120 × 80 cm, výška cca 145 cm, 280 kg/ks
- 6 krabic 60 × 40 × 35 cm, 18 kg/krabice
- 1 industriální čerpadlo, délka 1,6 m, hmotnost 750 kg. Šířka a výška budou upřesněny.
Doručení: Brno.`;

/** Czech plural for "položka" (1 / 2–4 / 5+). */
function itemsWord(n: number): string {
  if (n === 1) return 'položka';
  const d10 = n % 10;
  const d100 = n % 100;
  if (d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)) return 'položky';
  return 'položek';
}

/** Czech plural for "neplatný řádek" (1 / 2–4 / 5+). */
function linesWord(n: number): string {
  if (n === 1) return 'neplatný řádek';
  const d10 = n % 10;
  const d100 = n % 100;
  if (d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)) return 'neplatné řádky';
  return 'neplatných řádků';
}

function failureMessage(err: unknown): string {
  if (err instanceof ExtractFailedError) {
    if (err.kind === 'network') return 'Spojení s AI službou selhalo. Zkontrolujte připojení a zkuste to znovu.';
    if (err.kind === 'http') {
      return err.detail
        ? `AI služba vrátila chybu: ${err.detail}`
        : `AI služba vrátila chybu (HTTP ${err.status ?? '?'}). Zkuste to prosím znovu.`;
    }
    return 'AI služba vrátila neočekávanou odpověď.';
  }
  return 'Extrakce selhala. Zkuste to prosím znovu.';
}

export default function AiExtract() {
  const [open, setOpen] = createSignal(false);
  const [text, setText] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [formError, setFormError] = createSignal<string | null>(null);
  let dlgEl: HTMLDialogElement | undefined;
  let taEl: HTMLTextAreaElement | undefined;
  let controller: AbortController | undefined;

  // Native <dialog> gives us the focus trap and Escape handling; showModal()
  // runs from the effect's apply phase once the conditional render has
  // inserted the element (and the ref callbacks have run). Escape closes the
  // dialog natively before <Show> unmounts it, so the apply phase must stay
  // inert while open() is false — re-opening there, or calling showModal() on
  // the already-detached element, threw InvalidStateError and halted
  // reactivity (the P0 freeze). isConnected guards the detached case too.
  createEffect(
    () => open(),
    (isOpen) => {
      if (isOpen && dlgEl?.isConnected && !dlgEl.open) {
        dlgEl.showModal();
        taEl?.focus();
      }
    },
  );

  const close = () => {
    // An extraction in flight is meaningless once the dialog is gone.
    controller?.abort();
    setOpen(false);
  };

  const submit = async () => {
    const body = text().trim();
    if (!body) {
      setFormError('Vložte nejprve text objednávky.');
      return;
    }
    setFormError(null);
    setBusy(true);
    const ctrl = new AbortController();
    controller = ctrl;
    try {
      const outcome = await extractCargo(body, ctrl.signal);
      if (!outcome.items.length) {
        setFormError(
          outcome.skipped
            ? 'Žádný řádek neobsahoval platné rozměry a hmotnost — nic nebylo načteno.'
            : 'V textu nebyly rozpoznány žádné položky nákladu.',
        );
        return;
      }
      replaceCargo(outcome.items);
      setOpen(false);
      // Noun-phrase form avoids Czech verb-agreement traps and keeps "ks"
      // (pieces, used by the table footer) out of the row count.
      showToast(
        `AI extrakce: ${outcome.items.length} ${itemsWord(outcome.items.length)} v tabulce` +
          (outcome.skipped ? ` · přeskočeno: ${outcome.skipped} ${linesWord(outcome.skipped)}` : ''),
      );
    } catch (err) {
      if (ctrl.signal.aborted) return; // closed mid-flight: nothing to report
      setFormError(failureMessage(err));
    } finally {
      setBusy(false);
      if (controller === ctrl) controller = undefined;
    }
  };

  return (
    <>
      <button
        class="btn small ai-btn"
        type="button"
        aria-haspopup="dialog"
        aria-label="AI extrakce nákladu z textu"
        title="AI extrakce nákladu z textu"
        onClick={() => {
          setFormError(null);
          setOpen(true);
        }}
      >
        ✦ AI
      </button>
      <Show when={open()}>
        <dialog
          class="ai-dialog"
          aria-labelledby="ai-dialog-title"
          ref={(el) => {
            dlgEl = el;
          }}
          onClose={close}
          onClick={(e) => {
            // Click on the backdrop (the dialog element itself) closes.
            if (e.target === dlgEl) close();
          }}
        >
          <div class="ai-dialog-body">
            <h2 id="ai-dialog-title">AI extrakce nákladu</h2>
            <p class="ai-dialog-hint">
              Vložte text objednávky, e-mail nebo zprávu. AI vytvoří řádky tabulky zásilky a nahradí aktuální položky.
            </p>
            <label for="ai-order-text">Text objednávky</label>
            <textarea
              id="ai-order-text"
              ref={(el) => {
                taEl = el;
              }}
              value={text()}
              placeholder="Např.: 4 palety 120 × 80 × 150 cm, 350 kg/ks…"
              disabled={busy()}
              onInput={(e) => setText(e.currentTarget.value)}
            />
            <Show when={formError()}>
              <div class="inline-error" role="alert">
                {formError()}
              </div>
            </Show>
            <div class="ai-dialog-actions">
              <button class="btn" type="button" disabled={busy()} onClick={() => setText(SAMPLE_TEXT)}>
                Vložit ukázku
              </button>
              <span class="ai-dialog-spacer" />
              <button class="btn" type="button" onClick={close}>
                Zrušit
              </button>
              <button class="btn primary" type="button" disabled={busy()} onClick={submit}>
                {busy() ? 'Extrahuji…' : 'Extrahovat náklad'}
              </button>
            </div>
          </div>
        </dialog>
      </Show>
    </>
  );
}