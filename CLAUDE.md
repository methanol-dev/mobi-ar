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

AR (WebXR, Scene Viewer, Quick Look) only works in a secure context on an actual mobile device, so `http://<LAN-IP>:5173` is not enough. The intended loop is: `npm run dev` + `npm run tunnel`, open the `trycloudflare.com` URL on the desktop, then scan the in-app QR code with the phone. The QR encodes the page's own URL, so it is only useful when the desktop page itself is opened through the tunnel URL.

`allowedHosts: true` in `vite.config.ts` (both `server` and `preview`) is what lets the tunnel hostname through Vite's host check — do not remove it.

On desktop, `canActivateAR` is always false; the expected behaviour there is the 3D viewer plus the QR block, not an AR button. A successful build says nothing about AR: any change touching `SofaArViewer` or the AR button has to be re-tested on a real iPhone and Android phone.

## Design intent

The page is a product page for a shopper, not a developer dashboard: light theme, body text at 16px or larger, tap targets at least 48px, and exactly one primary action ("Xem trong phòng của bạn"). Developer-facing facts (protocol, AR mode, library) live only inside the collapsed "Thông tin kỹ thuật" `<details>`. Keep new UI inside those rules. Theme tokens (`paper`, `ink`, `muted`, `line`, `brand`) are defined in `tailwind.config.js`.

## Architecture

`src/App.tsx` owns all shared state and passes it down; there is no router or state library.

- **`env`** — `detectDeviceEnvironment()` (`src/utils/deviceEnv.ts`) runs once and is memoised. It does UA sniffing for platform (`ios` / `android` / `desktop`, including iPadOS reporting as `MacIntel`), in-app WebViews (Zalo, Facebook/Messenger, Instagram, LINE, TikTok) and HTTPS/localhost. Every platform-specific message derives from this object — add new environment checks here rather than in components.
- **`model`** (`ModelInfo | null`) — variants, real-world dimensions and `canActivateAR`, reported once by `SofaArViewer` when the GLB has loaded. `null` means "still loading", which is why `canActivateAR` is `boolean | null` downstream.
- **`color`** — the selected material variant. It is read from the `?color=` query parameter on startup, validated against the model's variants on load, and written back with `history.replaceState`. `shareUrl` (used by both QR codes and the copy-link buttons) is built from it, so a colour picked on the desktop carries over to the phone that scans the QR.
- **`arScale`**, **`arFailed`**, **`qrModalOpen`** — plain UI state.
- **`customModel`** (`{ url, name } | null`) — a GLB the user picked in "Thử model của bạn"; `null` means the bundled sofa. The file is validated in `App` (size limit, `glTF` magic bytes), turned into a blob URL and passed to `SofaArViewer` as `src`; nothing is uploaded. The blob URL is revoked in the select/reset handlers (not in an effect cleanup, which StrictMode would run too early). While a custom model is shown: `arScale` defaults to `auto`, the colour is not written to the URL, and `shareUrl` / the QR code still point at the sofa page because a blob URL cannot be shared across devices.

### `SofaArViewer` and the `<model-viewer>` web component

`src/components/SofaArViewer.tsx` is the only place that talks to model-viewer:

- `@google/model-viewer` is loaded with a dynamic `import()` inside an effect (its own chunk; registers the custom element). Element listeners are attached only once `moduleReady` is true.
- The `<model-viewer>` JSX typing is a hand-written `declare global { namespace JSX { ... } }` block at the top of the file. Any new attribute used in JSX must be added there or the build fails.
- Interaction is via DOM events on a ref, not React props: `progress`, `load`, `error`, `ar-status`. `onModelReady` and `onArStatus` are dependencies of the listener effect, so `App` passes them as `useCallback` references — keep them stable.
- AR is started through the forwarded ref handle (`activateAR()`), called from `ArButton`'s click handler. It must stay inside a user gesture. The `<span slot="ar-button" hidden>` child exists only to suppress model-viewer's default AR icon.
- `ArButton` is rendered in two places for the same action: a sticky bottom bar on small screens (`App`) and inside `ProductPanel` on large ones. They are mutually exclusive by breakpoint (`lg`).
- Boolean attributes are passed as `value || undefined` (e.g. `auto-rotate`) so that false removes the attribute instead of rendering `"false"`.
- `ar-modes="webxr scene-viewer quick-look"`, `ar-placement="floor"`, and `ar-scale` (`fixed` = true 1:1 metres, the default; `auto` = user can pinch-scale). iOS has no USDZ asset — model-viewer converts the GLB to USDZ on device for Quick Look. For a user-picked file `ar-modes` drops `scene-viewer`: Scene Viewer is a separate app that fetches the model itself and cannot read a blob URL, so Android phones without WebXR report "AR unavailable" for custom files instead of failing after the tap.
- model-viewer's built-in progress bar is hidden in `src/index.css`; the loading and error overlays are React.

### Product data and colours

`src/data/sofa.ts` holds the product copy, model URL, credit line and `VARIANT_META`. Colour options are not defined in code: they are the `KHR_materials_variants` baked into `sofa.glb`. `VARIANT_META` only maps those variant names to a Vietnamese label and swatch colour; unknown names fall back to the raw name. Replacing the GLB means updating this file.

### `ProductPanel`

Renders one of three "view in your room" states from `canActivateAR` and `env`: AR available (button), desktop (QR code, steps, HTTP warning), or phone without AR (reason and a copy-link button — in-app browser, HTTP, or unsupported device).

### QR code

`src/hooks/useQrDataUrl.ts` generates the QR as a data URL locally with the `qrcode` package (no external QR service). It is used inline in `ProductPanel` and enlarged in `QrShareModal`, which is sized for scanning from a projector and closes on Escape.

## Static assets

The model is served from `public/models/`. `dist/` is build output (git-ignored) and contains a copy — edit the one in `public/`. `docs/slides.html` is a standalone export of the seminar deck, not part of the app.
