# CLOSOLI 3D Character Studio

*closely, by Soli*

A faceless 3D character creator built with Next.js App Router, TypeScript, React, and Three.js.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. The browser needs WebGL / hardware acceleration enabled.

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
- Glossy porcelain-white and obsidian-black finishes, three body forms, and an adjustable body-size slider.
- Dark purple studio, animated stardust, illuminated display platform, and reduced-motion support.
- 45 wearable pieces: tees, cropped knits, satin shirts, biker jackets, hoodies, denim, cargos, wide-leg trousers, shorts, mini/midi skirts, sneakers, boots, heels, loafers, and accessories.
- Procedural cotton, knit, denim, and leather textures, plus satin and metallic materials; garment hems, seams, pockets, and laces.
- Physically based materials, studio environment lighting, rim lights, and shadows.
- Drag to orbit through a full 360 degrees; scroll or pinch to zoom; use arrow buttons to rotate in 45-degree increments.
- Catalog thumbnails rendered from the same 3D garment geometry used on the character.
- Toggle between the bare mannequin and its outfit, or switch to a closer detail view.
- Import self-contained, uncompressed `.glb` models locally, preserving their original geometry and materials, with automatic centering and scale normalization.
- Search, favorites, randomization, reset, expanded preview (Escape to close), saved looks, and transparent PNG export.
- Saved looks include a small rendered thumbnail and persist in browser local storage. Existing 2D-era settings can be reopened in 3D.

## Implementation

- `src/pages/character.ts`: character types, swatches, and clothing catalog.
- `src/pages/mannequin-geometry.ts`: cached implicit body surfaces with smoothly blended anatomical forms.
- `src/components/studio-3d.tsx`: Three.js scene, fitted clothing geometry, materials, GLB import, thumbnail rendering, orbit controls, and cleanup.
- `src/app/page.tsx`: creator UI, local storage, wardrobe, and image export.
- `src/app/globals.css`: responsive studio interface.

Built-in models and fabric textures are generated locally in code, with no API keys or paid asset dependencies. The built-in forms approximate retail mannequins; they are not scans of the reference photograph. Garments follow the same proportion profiles as the studio body. Production fashion-grade photorealism requires authored or scanned body and clothing assets.

## Importing a detailed mannequin

Use **Import .glb model** in the mannequin panel. Choose a self-contained, uncompressed GLB with embedded geometry and textures. The studio preserves its original materials, centers it, and fits its height to the display platform. Imported files stay in memory for the current session and can be exported as PNG images.

The built-in wardrobe fits the studio forms. Selecting a wardrobe piece while previewing an imported model returns to the studio mannequin. Saved looks use studio mannequins; custom model files are not stored in local storage. A photograph alone cannot supply the original 3D geometry: use the source GLB to reproduce a particular mannequin exactly.

The main preview uses a single WebGL renderer. Catalog images are rendered once through the same renderer and color pipeline, and saved characters use image thumbnails rather than extra WebGL contexts. Rendering is on demand. Geometry, materials, textures, controls, observers, and the renderer are disposed on unmount.

Google Fonts load through CSS, with system sans-serif fallbacks offline.
