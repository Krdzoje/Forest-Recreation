# Forest Recreation V1

A playable 3D first-person forest survival game built with **Three.js**, **React**, **TypeScript**, and **Tailwind CSS**.

All textures, geometries, sky shaders, and ambient Web Audio sound effects are generated procedurally in code — no external assets required.

## Core Gameplay

- **Explorable 3D Forest**: Rolling hills, clearings, dense instanced pine and deciduous groves, boulders, fallen logs, drifting leaves, evening fireflies, and a tranquil lake with shallow wading.
- **First-Person Controller**: Smooth WASD movement, mouse look (Pointer Lock with seamless drag-to-look fallback), sprinting, jumping, coyote time, solid collisions, and responsive mobile touch controls.
- **Survival System**: Health, hunger, and thirst statistics. Eat gathered berries or drink lake water to recover; stand near a campfire at night for warmth and slow health recovery.
- **Resource Gathering**: Look at fallen wood, stone clusters, berry bushes, lake water, or forest trees (once you craft the Basic Axe) and press `E`.
- **Crafting & Building**:
  - **Basic Axe** — 5 Wood, 2 Stone (chop wood directly from trees)
  - **Campfire** — 5 Wood, 3 Stone (emits flickering night light, sparks, and warmth)
  - **Wooden Shelter** — 10 Wood, 2 Stone (solid walls, lantern trim, lets you rest until morning)
- **Building Preview**: Translucent placement preview with ground-slope & obstacle validation, rotation (`R` or mouse wheel), and confirmation (`Left Click` or `E`).
- **Day / Night Cycle**: Dynamic sky gradient, sun/moon arcs, stars, fireflies, fog density, and adjustable speed/time-of-day controls in **Settings**.
- **Objective**: *Survive Your First Night* (7 milestones tracked in the HUD).
- **Local Saves**: Automatic & manual `localStorage` persistence with **Continue** support.

## Controls

### Desktop (PC)
- `WASD` / Arrow Keys: Move
- `Mouse`: Look (click viewport to lock pointer, or click-drag)
- `Shift`: Sprint
- `Space`: Jump
- `E`: Collect / Chop / Rest / Confirm placement
- `1` / `2`: Quick Eat Berries / Drink Water
- `R` / Mouse Wheel: Rotate building preview
- `Q` / `Right Click`: Cancel placement
- `Tab`: Inventory
- `C`: Crafting
- `Esc`: Pause

### Mobile / Touch
- Virtual movement joystick (bottom-left)
- Swipe right half of screen to look around
- Dedicated Sprint, Jump, Interact, and Inventory buttons (bottom-right)

## Running Locally

```bash
npm install
npm run dev
```

Then open the printed local URL in your browser.

## Production Build & itch.io Packaging

This project is pre-configured with `base: './'` so the static HTML5 bundle runs cleanly inside itch.io iframes:

```bash
npm run build
```

The production-ready static files are output to `dist/`.
To create an itch.io-ready ZIP upload from the build output:

```bash
cd dist && zip -r ../forest-recreation-v1-itch.zip .
```

Upload `forest-recreation-v1-itch.zip` to itch.io, set **Kind of project** to **HTML**, check **"This file will be played in the browser"**, and enjoy!
