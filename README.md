# Meridian Street Studio

An interactive 3D metropolitan street scene built with React, TypeScript, Vite, Tailwind CSS, and Three.js.

## Features

- **Metropolitan Street Environment**: Procedural asphalt avenue, raised sidewalks, crosswalks, ornate street lamps, cycling traffic signals, branching street trees, Café Lumière with outdoor bistro terrace, boutiques, mid-rise buildings, and a distant skyline.
- **Dynamic Weather & Day/Night Cycle**: Smooth 24-hour time slider (`Dawn`, `Day`, `Golden`, `Night`, plus Auto Cycle) and weather presets (`Clear`, `Cloudy`, `Rain`, `Fog`, `Snow`) with animated rain streaks, puddle splashes, wet road reflections, drifting snow, and night-reactive windows, signs, and headlights.
- **Interactive Character & Car**: Walk forward, backward, and turn left/right around the street; press **Space** near the parked grand tourer to open the nearest hinged door, sit inside, and drive through active traffic that yields to your vehicle.
- **Character & Car Customization**: Swap outerwear styles (Trench Coat, Blazer, Bomber, Hoodie), hair styles, accessories (Shades, Coffee, Phone, Umbrella), color swatches, car paint, and standing animations.
- **Camera System**: Seven relative viewing angles (`Hero`, `Character`, `Car Detail`, `Street`, `Café`, `Aerial`, `Orbit Tour` — keys `1`–`7`) that automatically follow your character on foot and your car while driving, plus free orbit/zoom, FOV, orbit speed, and handheld motion controls.
- **Real-Time Video Recording & Snapshots**: Capture the WebGL canvas directly using `MediaRecorder` with pause/resume, selectable FPS (`30`/`60`) and bitrate quality, optional procedural ambient city audio, instant video preview, PNG snapshots, and direct MP4/WebM export.
- **Blender (.glb) Export**: Export binary `.glb` files with embedded textures directly from the **Record** tab (`Full Scene`, `Hero Car`, `Character`, `Buildings & Café`, `Street & Props`, or `Traffic`) and import them into Blender via `File → Import → glTF 2.0 (.glb/.gltf)`.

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
- `Space`: Open door and enter / exit the car
- `Mouse Drag` / `Scroll`: Orbit and zoom camera
- `1`–`7`: Switch camera angles
- `R`: Start / stop video recording
- `H`: Hide / show bottom control dock
