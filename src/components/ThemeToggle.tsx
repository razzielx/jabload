// Topbar theme switcher: an icon-only button cycling system → light → dark →
// system. Icons are inline SVGs stroked with currentColor, so they inherit the
// ink tokens and need no image assets. Each icon mounts fresh via <Show> on
// every switch, so its pop-in animation (App.css) replays automatically.
import { Show } from 'solid-js';
import { cycleTheme, state } from '../lib/state/app-state';

/** Czech description of each mode, for the accessible name / tooltip. */
const THEME_LABEL: Record<string, string> = {
  system: 'podle systému',
  light: 'světlý',
  dark: 'tmavý',
};

function MonitorIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export default function ThemeToggle() {
  return (
    <button
      class="theme-toggle"
      type="button"
      aria-label={`Přepnout motiv, nyní: ${THEME_LABEL[state.theme]}`}
      title={`Přepnout motiv, nyní: ${THEME_LABEL[state.theme]}`}
      onClick={cycleTheme}
    >
      <Show when={state.theme === 'system'}>
        <MonitorIcon />
      </Show>
      <Show when={state.theme === 'light'}>
        <SunIcon />
      </Show>
      <Show when={state.theme === 'dark'}>
        <MoonIcon />
      </Show>
    </button>
  );
}
