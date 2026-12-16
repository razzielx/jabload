// Global toast (prototype #toast): fixed-position status message that fades.
// The text lags behind the visible flag so the fade-out keeps its content.
import { createEffect, createSignal } from 'solid-js';
import { toastMessage } from '../lib/state/app-state';

export default function Toast() {
  const [text, setText] = createSignal('');
  createEffect(
    () => toastMessage(),
    (msg) => {
      if (msg) setText(msg);
    },
  );
  return <div class={toastMessage() ? 'toast show' : 'toast'}>{text()}</div>;
}
