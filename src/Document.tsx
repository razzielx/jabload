import type { ParentProps } from 'solid-js';
import { HydrationScript } from '@solidjs/web';

// The document shell (the index.html replacement). Czech UI per the product
// spec: lang="cs" on <html>. <HydrationScript /> is stripped from the
// prerendered shell in client mode and activates under `ssr: true`.
export default function Document(props: ParentProps) {
  return (
    <html lang="cs">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="description" content="LoadPilot — navrhne vhodné vozidlo nebo rozdělení mezi vozidla podle rozměrů a hmotnosti nákladu." />
        <link rel="icon" href="favicon.ico" />
        <title>LoadPilot — Plánování přepravy</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
