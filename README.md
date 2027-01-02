# Meridian Street Studio

An interactive 3D metropolitan street scene built with React, TypeScript, Vite, Tailwind CSS, and Three.js.

## Features

- **Metropolitan Street Environment**: Procedural asphalt avenue, raised sidewalks, crosswalks, ornate street lamps, cycling traffic signals, branching street trees, Café Lumière with outdoor bistro terrace, boutiques, mid-rise buildings, and a distant skyline.
- **Café Lumière Interior Scene**: Transparent front glass windows and an interactive hinged entrance door open straight into a dedicated interior scene (`src/scene/cafeInterior/`) featuring herringbone oak floors, subway-tiled back bar, chalkboard menu, marble order counter, espresso machine, glass pastry display case, dining tables, tufted leather banquette, potted plants, pendant lighting, and an animated barista behind the counter.
- **Scene Switcher**: Vertical icon menu in the top-left corner lets you jump smoothly between the **Outside Street** scene and **Inside Café Lumière**, keeping interior camera angles comfortably inside the café walls while looking both in and out through the glass.
- **Dynamic Weather & Day/Night Cycle**: Smooth 24-hour time slider (`Dawn`, `Day`, `Golden`, `Night`, plus Auto Cycle) and weather presets (`Clear`, `Cloudy`, `Rain`, `Fog`, `Snow`) with animated rain streaks, puddle splashes, wet road reflections, drifting snow, and night-reactive windows, signs, café lights, and headlights.
- **Interactive Character, Door & Car**: Walk forward, backward, and turn left/right around the street and right inside the café; press **Space** (or use the Controls tab buttons) near the Café Lumière door to open/close it, or near the parked grand tourer to open its hinged door, sit inside, and drive through traffic that yields to your vehicle.
- **People & Traffic Tab**: Choose the exact number of strolling pedestrians (`0`–`10`) and active traffic cars (`0`–`10`) via sliders or quick-select buttons, and adjust traffic speed on the fly.
- **Character & Car Customization**: Swap outerwear styles (Trench Coat, Blazer, Bomber, Hoodie), hair styles, accessories (Shades, Coffee, Phone, Umbrella), color swatches, car paint, and standing animations.
- **Camera System**: Seven relative viewing angles (`Hero`, `Character`, `Car Detail`, `Street`, `Café`, `Aerial`, `Orbit Tour` — keys `1`–`7`) that automatically follow your character on foot and your car while driving, plus free orbit/zoom, FOV, orbit speed, and handheld motion controls.
- **Real-Time Video Recording & Snapshots**: Capture the WebGL canvas directly using `MediaRecorder` with pause/resume, selectable FPS (`30`/`60`) and bitrate quality, optional procedural ambient city audio, instant video preview, PNG snapshots, and direct MP4/WebM export.

## Project Structure

- `src/scene/MetropolitanScene.ts` — Main Three.js engine, camera tracking, lighting loop, player/car physics, and scene switching
- `src/scene/models/` — Outside street models (buildings, street props, hero car, hero character, pedestrians, traffic)
- `src/scene/cafeInterior/` — Separate Café Lumière interior scene folder (`CafeInteriorScene.ts`, `cafeFurniture.ts`, `barista.ts`, `textures.ts`)
- `src/components/ControlDock.tsx` — Collapsible bottom dock (`Controls`, `World`, `Character`, `People & Traffic`, `Camera`, `Record`)
- `src/App.tsx` — Canvas host, top-left vertical scene switcher menu, quick capture strip, and recording preview modal

## Run Locally

Requires **Node.js** (18+ recommended).

```bash
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

## Build for Production

```bash
npm run build
npm run preview
```

## Controls

- `WASD` / `Arrow Keys`: Walk or drive (hold `Shift` to run on foot)
- `Space`: Open/close the Café Lumière door when nearby, or open door and enter / exit the car
- `Top-Left Icons`: Switch between Outside Street Scene and Inside Café Lumière
- `Mouse Drag` / `Scroll`: Orbit and zoom camera
- `1`–`7`: Switch camera angles
- `R`: Start / stop video recording
- `H`: Hide / show bottom control dock
