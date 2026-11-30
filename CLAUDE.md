# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Task 03 · Mobile WebAR" — a single-page Vite + React 18 + TypeScript + Tailwind 3 app that shows a 3D sofa (`public/models/sofa.glb`) with `@google/model-viewer` and lets a phone place it in a real room via AR. All UI copy is Vietnamese; code identifiers and comments are English.

There is no test runner, linter, or formatter configured. The sofa model is GlamVelvetSofa © 2021 Wayfair, CC BY 4.0 — the attribution in the app footer and README must stay.

## Commands

```bash
npm run dev      # Vite dev server on http://localhost:5173 (host: true, reachable over LAN)
npm run build    # tsc -b (type-check, the only static check available) && vite build
npm run preview  # serve dist/ on port 5173
npm run tunnel   # cloudflared quick tunnel -> public HTTPS URL for localhost:5173
```

- `npm run build` is the only verification step. `tsconfig.app.json` is strict with `noUnusedLocals` / `noUnusedParameters`, so unused imports or params fail the build.
- `npm run tunnel` needs the `cloudflared` binary on PATH (it is not an npm dependency) and a dev/preview server already running in another terminal.
- Import alias `@/` maps to `src/` (declared in both `vite.config.ts` and `tsconfig.app.json` — keep them in sync).

## Testing AR needs HTTPS on a real phone

AR (WebXR, Scene Viewer, Quick Look) only works in a secure context on an actual mobile device, so `http://<LAN-IP>:5173` is not enough. The intended loop is: `npm run dev` + `npm run tunnel`, open the `trycloudflare.com` URL on the desktop, then scan the in-app QR code with the phone. The QR always encodes `window.location.href`, so it is only useful when the desktop page itself is opened through the tunnel URL.

`allowedHosts: true` in `vite.config.ts` (both `server` and `preview`) is what lets the tunnel hostname through Vite's host check — do not remove it.

On desktop, `canActivateAR` is always false; the app's expected behaviour there is the 3D viewer plus the QR fallback, not an AR button.

## Architecture

`src/App.tsx` owns the three pieces of shared state and passes them down; there is no router or state library.

- **`env`** — `detectDeviceEnvironment()` (`src/utils/deviceEnv.ts`) is run once and memoised. It does UA sniffing for platform (`ios` / `android` / `desktop`, including iPadOS reporting as `MacIntel`), in-app WebViews (Zalo, Facebook/Messenger, Instagram, LINE, TikTok), iOS non-Safari browsers, and HTTPS/localhost. Every warning banner, HTTPS badge, and platform-specific message in the app derives from this object — add new environment checks here rather than in components.
- **`canActivateAR`** — produced by `SofaArViewer` (read from the `<model-viewer>` element on its `load` event) and lifted to `App` through `onArCapabilityChange`, so `MobileGuideCard` can show AR readiness. `onArCapabilityChange` is in the dependency list of the effect that binds the element listeners, so it must stay a stable reference (currently the `useState` setter).
- **`qrModalOpen`** — one `QrShareModal` instance in `App`, opened from the header, the viewer toolbar, the viewer's non-AR fallback CTA, and the guide card.

### `SofaArViewer` and the `<model-viewer>` web component

`src/components/SofaArViewer.tsx` is the core of the app and the only place that talks to model-viewer:

- `@google/model-viewer` is loaded with a dynamic `import()` inside an effect (it becomes its own chunk and registers the custom element). Element event listeners are only attached once `moduleReady` is true.
- The `<model-viewer>` JSX typing is a hand-written `declare global { namespace JSX { ... } }` block at the top of the file. Any new attribute used in JSX must be added there or the build fails.
- Interaction is via DOM events on a ref, not React props: `progress`, `load`, `error`, `ar-status`. On `load` the component reads `availableVariants`, `canActivateAR`, and `getDimensions()` from the element.
- Colour options are not defined in code: they are the `KHR_materials_variants` baked into `sofa.glb`. `VARIANT_META` only maps those variant names to a Vietnamese label and swatch colour; names missing from the map fall back to the raw name. Replacing the GLB means updating `VARIANT_META` to match.
- Boolean attributes are passed as `value || undefined` (e.g. `auto-rotate`) so that false removes the attribute instead of rendering `"false"`.
- AR entry uses model-viewer's `slot="ar-button"` child, which the library shows only when AR is available. The separate "scan QR" CTA is rendered by React when `modelLoaded && !canActivateAR`; the two are meant to be mutually exclusive in the same screen position.
- `ar-modes="webxr scene-viewer quick-look"`, `ar-placement="floor"`, and `ar-scale` (`fixed` = true 1:1 metres, the default; `auto` = user can pinch-scale). iOS has no USDZ asset — model-viewer converts the GLB to USDZ on device for Quick Look.
- model-viewer's built-in progress bar is hidden in `src/index.css` (`model-viewer::part(default-progress-bar)`); the loading and error overlays are React. The loading overlay text hard-codes the model size ("3.14 MB") — update it if the model changes.

### QR code

`src/hooks/useQrDataUrl.ts` generates the QR as a data URL locally with the `qrcode` package (no external QR service). It is used at two sizes: the inline card in `MobileGuideCard` and the enlarged `QrShareModal`.

## Static assets

`MODEL_URL` is `/models/sofa.glb`, served from `public/models/`. `dist/` is build output (git-ignored) and contains a copy — edit the one in `public/`.
