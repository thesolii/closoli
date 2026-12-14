# CLOSOLI 3D Character Studio

*closely, by Soli*

A faceless 3D character creator built with Next.js App Router, TypeScript, React, and Three.js.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. The browser needs WebGL / hardware acceleration enabled.

The home page opens on the **Library**, where **CLO reference** uses CLO’s published garment and avatar renders. Switch to **CLOSOLI originals** to try six original garments on an interactive mannequin, combine separates, and preview denim, jersey, and silk finishes.

## Production

```bash
npm run build
npm start
```

## Cloudflare deployment

The studio runs in the browser and can be deployed as static assets, without a Next.js server.

For **Cloudflare Workers Builds**, use:

- Build command: `npm run build:cloudflare`
- Deploy command: `npx wrangler deploy`

`wrangler.jsonc` points Cloudflare to the exported `out/` directory and also runs the static build when deploying directly with `npx wrangler deploy`.

For **Cloudflare Pages**, use build command `npm run build:cloudflare` and build output directory `out`.

`npm run build` and `npm start` remain available for Node.js hosting. The Cloudflare build uses Next.js static export; do not use `.next` as the static deployment directory.

## Features

- Continuous, human-proportioned 3D mannequin with a smooth faceless head and blended shoulders, neck, hips, and limbs.
- Porcelain, obsidian, and amethyst satin finishes, selectable independently of the three body forms, plus an adjustable body-size slider.
- Neutral fitting backdrop, soft studio lighting, and floor shadows.
- 45 wearable pieces: tees, cropped knits, satin shirts, biker jackets, hoodies, denim, cargos, wide-leg trousers, shorts, mini/midi skirts, sneakers, boots, heels, loafers, and accessories.
- Procedural cotton, knit, denim, and leather textures, plus satin and metallic materials; garment hems, seams, pockets, and laces.
- Physically based materials, studio environment lighting, rim lights, and shadows.
- Drag to orbit through a full 360 degrees; scroll or pinch to zoom; use arrow buttons to rotate in 45-degree increments.
- Catalog thumbnails rendered from the same 3D garment geometry used on the character.
- Toggle between the bare mannequin and its outfit, or frame the full body, upper body, lower body, or footwear for a closer look.
- Import self-contained, uncompressed `.glb` models locally, preserving their original geometry and materials, with automatic centering and scale normalization.
- Search, favorites, randomization, reset, expanded preview (Escape to close), saved looks, and transparent PNG export.
- Saved looks include a small rendered thumbnail and persist in browser local storage. Existing 2D-era settings can be reopened in 3D.

## Implementation

- `src/components/character.ts`: swatches, fabric assignments, and clothing catalog.
- `src/hooks/useStudio.tsx`: Three.js scene, mannequin and fitted garment geometry, GLB import, thumbnails, and orbit controls.
- `src/components/Studio3D.tsx`: live preview viewport.
- `src/app/page.tsx`: creator UI, local storage, wardrobe, and image export.
- `src/app/globals.css`: responsive studio interface.

Built-in models and fabric textures are generated locally in code, with no API keys or paid asset dependencies. The built-in forms approximate retail mannequins; they are not scans of the reference photograph. Garments follow the same proportion profiles as the studio body. Production fashion-grade photorealism requires authored or scanned body and clothing assets.

## Importing a detailed mannequin

Use **Import .glb model** in the mannequin panel. Choose a self-contained, uncompressed GLB with embedded geometry and textures. The studio preserves its original materials, centers it, and normalizes its height for the fitting preview. Imported files stay in memory for the current session and can be exported as PNG images.

The built-in wardrobe fits the studio forms. Selecting a wardrobe piece while previewing an imported model returns to the studio mannequin. Saved looks use studio mannequins; custom model files are not stored in local storage. A photograph alone cannot supply the original 3D geometry: use the source GLB to reproduce a particular mannequin exactly.

The main preview uses a single WebGL renderer. Catalog images are rendered once through the same renderer and color pipeline, and saved characters use image thumbnails rather than extra WebGL contexts. Rendering is on demand. Geometry, materials, textures, controls, observers, and the renderer are disposed on unmount.

Google Fonts load through CSS, with system sans-serif fallbacks offline.
