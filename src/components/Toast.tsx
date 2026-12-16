// Global toast (prototype #toast): fixed-position status message that fades.
// The message text persists (app-state never clears it, mirroring the prototype
// that keeps textContent) while `toastVisible` toggles the fade class — so the
// fade-out keeps its content. Both are read straight from source; no relay.
import { toastMessage, toastVisible } from '../lib/state/app-state';

export default function Toast() {
  return <div class={toastVisible() ? 'toast show' : 'toast'}>{toastMessage()}</div>;
}