// Global toast (prototype #toast): fixed-position status message that fades.
// The message text persists (app-state never clears it, mirroring the prototype
// that keeps textContent) while `toastVisible` toggles the fade class — so the
// fade-out keeps its content. Both are read straight from source; no relay.
// role="status" makes it a polite live region: new messages are announced
// without stealing focus. While faded out the CSS keeps it visibility:hidden
// so stale text never lingers in the accessibility tree.
import { toastMessage, toastVisible } from '../lib/state/app-state';

export default function Toast() {
  return (
    <div class={toastVisible() ? 'toast show' : 'toast'} role="status">
      {toastMessage()}
    </div>
  );
}