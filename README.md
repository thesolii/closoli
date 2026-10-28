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

## Features

- Smooth, human-proportioned 3D mannequin with an intentionally blank head: no eyes, nose, mouth, or facial textures.
- Gender-based proportions, six skin tones, four hairstyles, eight hair colors, and an adjustable body-size slider.
- Dimensional fitted clothing, including tees, knitwear, hoodie, denim, trousers, shorts, skirt, sneakers, and boots.
- Procedural cotton, knit, denim, leather, and hair bump textures; garment hems, seams, pockets, and laces.
- Physically based materials, studio environment lighting, rim lights, and shadows.
- Drag to orbit through a full 360 degrees; scroll or pinch to zoom; use arrow buttons to rotate in 45-degree increments.
- Catalog thumbnails rendered from the same 3D garment geometry used on the character.
- Search, favorites, randomization, reset, expanded preview (Escape to close), saved looks, and transparent PNG export.
- Saved looks include a small rendered thumbnail and persist in browser local storage. Existing 2D-era settings can be reopened in 3D.

## Implementation

- `src/lib/character.ts`: character types, swatches, and clothing catalog.
- `src/components/studio-3d.tsx`: Three.js scene, continuous lofted body and clothing geometry, materials, thumbnail rendering, orbit controls, and cleanup.
- `src/app/page.tsx`: creator UI, local storage, wardrobe, and image export.
- `src/app/globals.css`: responsive studio interface.

Models and fabric textures are generated locally in code; there are no remote model or texture requests, API keys, or paid asset dependencies. These are procedural mannequin meshes with textured clothing, not scanned humans or cloth-simulation assets. Garments follow the same proportion profiles as the body. For production fashion-grade photorealism, replace the procedural geometry with authored, rigged GLB body and clothing assets sharing a skeleton and body morph targets.

The main preview uses a single WebGL renderer. Catalog images are rendered once through the same renderer and color pipeline, and saved characters use image thumbnails rather than extra WebGL contexts. Rendering is on demand. Geometry, materials, textures, controls, observers, and the renderer are disposed on unmount.

Google Fonts load through CSS, with system sans-serif fallbacks offline.
