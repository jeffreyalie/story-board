import * as THREE from 'three';
import { SceneMaterials } from '../materials';
import { BaristaController, buildBarista } from './barista';
import {
  buildBanquetteBooth,
  buildBackBar,
  buildCafeDoor,
  buildIndoorPlant,
  buildInteriorCafeTable,
  buildOrderCounter,
  buildPendantLamp,
  CafeAssetTracker,
  CafeDoorController,
} from './cafeFurniture';
import { CafeTextureSet, createCafeTextures } from './textures';

/**
 * Exact Café Lumière storefront footprint inside the metropolitan avenue.
 * Front wall sits flush at x = -14.8 facing +X, doorway centered at z = 1.0.
 */
export const CAFE_WORLD_ORIGIN = new THREE.Vector3(-14.8, 0.165, 1.0);
export const CAFE_DEPTH = 10.8; // localX from -10.8 (back wall) to 0 (front glass wall)
export const CAFE_LENGTH = 15.1; // localZ from -7.55 (north wall) to +7.55 (south wall)
export const CAFE_HEIGHT = 4.22; // ceiling height inside café
export const CAFE_DOOR_WIDTH = 1.44;
export const CAFE_DOOR_HEIGHT = 2.52;

export interface CafeInteriorResult {
  group: THREE.Group;
  door: CafeDoorController;
  barista: BaristaController;
  doorWorldPos: THREE.Vector3;
  counterLight: THREE.PointLight;
  diningLight: THREE.PointLight;
  pendantBulbMat: THREE.MeshStandardMaterial;
  setNightFactor: (night: number) => void;
  update: (dt: number, elapsed: number, heroWorldPos: THREE.Vector3) => void;
  /** Keep walking hero clear of interior counter, side walls, and closed door. */
  clampPlayerPosition: (
    nx: number,
    nz: number,
    prevX: number,
    doorOpenAmount: number
  ) => { x: number; z: number };
  dispose: () => void;
}

export function buildCafeInteriorScene(
  renderer: THREE.WebGLRenderer,
  mats: SceneMaterials
): CafeInteriorResult {
  const group = new THREE.Group();
  group.name = 'CafeLumiereInterior';
  group.position.copy(CAFE_WORLD_ORIGIN);

  const geos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const track: CafeAssetTracker = {
    geo: (g) => {
      geos.push(g);
      return g;
    },
    mat: (m) => {
      localMats.push(m);
      return m;
    },
  };

  const cafeTex: CafeTextureSet = createCafeTextures(renderer);

  // --- Shared Interior Materials ---
  const floorMat = track.mat(
    new THREE.MeshStandardMaterial({
      map: cafeTex.woodFloorMap,
      bumpMap: cafeTex.woodFloorBump,
      bumpScale: 0.025,
      roughness: 0.42,
      metalness: 0.06,
    })
  );

  const plasterMat = track.mat(
    new THREE.MeshStandardMaterial({
      map: cafeTex.plasterWallMap,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  const wainscotMat = track.mat(
    new THREE.MeshStandardMaterial({
      color: 0x1e382d,
      roughness: 0.65,
      metalness: 0.05,
    })
  );

  const ceilingMat = track.mat(
    new THREE.MeshStandardMaterial({
      color: 0x2a241f,
      roughness: 0.85,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );

  const tileMat = track.mat(
    new THREE.MeshStandardMaterial({
      map: cafeTex.subwayTileMap,
      bumpMap: cafeTex.subwayTileBump,
      bumpScale: 0.02,
      roughness: 0.28,
      metalness: 0.05,
    })
  );

  const pendantBulbMat = track.mat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffba5c,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );

  // --- 1. Room Shell (Floor, Ceiling, Back Wall, North & South Walls) ---
  // Herringbone oak floor
  const floor = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(CAFE_DEPTH, CAFE_LENGTH)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(-CAFE_DEPTH / 2, 0, 0);
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle brass threshold strip right at the doorway
  const threshold = new THREE.Mesh(
    track.geo(new THREE.BoxGeometry(0.28, 0.018, CAFE_DOOR_WIDTH + 0.16)),
    mats.brushedBrass
  );
  threshold.position.set(0.02, 0.009, 0);
  group.add(threshold);

  // Welcome mat inside entrance
  const welcomeMat = new THREE.Mesh(
    track.geo(new THREE.PlaneGeometry(1.15, 1.75)),
    track.mat(new THREE.MeshStandardMaterial({ map: cafeTex.welcomeMatMap, roughness: 0.92 }))
  );
  welcomeMat.rotation.x = -Math.PI / 2;
  welcomeMat.rotation.z = Math.PI / 2;
  welcomeMat.position.set(-0.92, 0.012, 0);
  welcomeMat.receiveShadow = true;
  group.add(welcomeMat);

  // Ceiling slab + exposed dark walnut beams
  const ceiling = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(CAFE_DEPTH, CAFE_LENGTH)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(-CAFE_DEPTH / 2, CAFE_HEIGHT, 0);
  group.add(ceiling);

  for (let i = 0; i < 4; i++) {
    const bx = -1.6 - i * 2.6;
    const beam = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(0.26, 0.24, CAFE_LENGTH)),
      mats.darkWood
    );
    beam.position.set(bx, CAFE_HEIGHT - 0.12, 0);
    group.add(beam);
  }

  // Back wall (subway tile behind bar + cream plaster above)
  const backWall = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(CAFE_LENGTH, CAFE_HEIGHT)), plasterMat);
  backWall.rotation.y = Math.PI / 2;
  backWall.position.set(-CAFE_DEPTH, CAFE_HEIGHT / 2, 0);
  backWall.receiveShadow = true;
  group.add(backWall);

  const backsplash = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(CAFE_LENGTH, 2.45)), tileMat);
  backsplash.rotation.y = Math.PI / 2;
  backsplash.position.set(-CAFE_DEPTH + 0.02, 1.225, 0);
  backsplash.receiveShadow = true;
  group.add(backsplash);

  // North & South side walls with deep green wainscoting panels
  for (const side of [-1, 1]) {
    const wz = side * (CAFE_LENGTH / 2);
    const sideWall = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(CAFE_DEPTH, CAFE_HEIGHT)), plasterMat);
    sideWall.position.set(-CAFE_DEPTH / 2, CAFE_HEIGHT / 2, wz);
    if (side === 1) sideWall.rotation.y = Math.PI;
    sideWall.receiveShadow = true;
    group.add(sideWall);

    const wainscot = new THREE.Mesh(track.geo(new THREE.BoxGeometry(CAFE_DEPTH, 1.15, 0.06)), wainscotMat);
    wainscot.position.set(-CAFE_DEPTH / 2, 0.575, wz - side * 0.03);
    group.add(wainscot);

    const chairRail = new THREE.Mesh(track.geo(new THREE.BoxGeometry(CAFE_DEPTH, 0.06, 0.1)), mats.warmWood);
    chairRail.position.set(-CAFE_DEPTH / 2, 1.16, wz - side * 0.04);
    group.add(chairRail);
  }

  // --- 2. Framed Wall Art Posters & Vintage Brass Wall Clock ---
  cafeTex.posterMaps.forEach((pMap, i) => {
    const posterGroup = new THREE.Group();
    const px = -2.4 - i * 2.45;
    posterGroup.position.set(px, 2.42, -CAFE_LENGTH / 2 + 0.05);

    const frame = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.98, 1.26, 0.06)), mats.darkWood);
    posterGroup.add(frame);

    const art = new THREE.Mesh(
      track.geo(new THREE.PlaneGeometry(0.84, 1.12)),
      track.mat(new THREE.MeshStandardMaterial({ map: pMap, roughness: 0.6 }))
    );
    art.position.z = 0.035;
    posterGroup.add(art);
    group.add(posterGroup);
  });

  // Vintage wall clock on south wall above banquette
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-5.2, 2.9, CAFE_LENGTH / 2 - 0.06);
  clockGroup.rotation.y = Math.PI;
  const clockRim = new THREE.Mesh(track.geo(new THREE.TorusGeometry(0.36, 0.04, 10, 28)), mats.brushedBrass);
  clockGroup.add(clockRim);
  const clockFace = new THREE.Mesh(
    track.geo(new THREE.CircleGeometry(0.35, 28)),
    track.mat(new THREE.MeshStandardMaterial({ map: cafeTex.clockFaceMap, roughness: 0.5 }))
  );
  clockFace.position.z = 0.01;
  clockGroup.add(clockFace);
  group.add(clockGroup);

  // --- 3. Interactive Bronze & Glass Entrance Door ---
  const door = buildCafeDoor(mats, track);
  door.group.position.set(0, 0, 0);
  group.add(door.group);

  // Door frame jambs & lintel header
  for (const s of [-1, 1]) {
    const jamb = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(0.24, CAFE_DOOR_HEIGHT + 0.1, 0.12)),
      mats.darkBronze
    );
    jamb.position.set(0, (CAFE_DOOR_HEIGHT + 0.1) / 2, s * (CAFE_DOOR_WIDTH / 2 + 0.04));
    group.add(jamb);
  }
  const lintel = new THREE.Mesh(
    track.geo(new THREE.BoxGeometry(0.24, 0.14, CAFE_DOOR_WIDTH + 0.24)),
    mats.darkBronze
  );
  lintel.position.set(0, CAFE_DOOR_HEIGHT + 0.04, 0);
  group.add(lintel);

  // Transom glass window right above door
  const transomGlass = new THREE.Mesh(
    track.geo(new THREE.PlaneGeometry(CAFE_DOOR_WIDTH, 0.72)),
    mats.cafeClearGlass
  );
  transomGlass.position.set(0.02, CAFE_DOOR_HEIGHT + 0.46, 0);
  transomGlass.rotation.y = Math.PI / 2;
  transomGlass.renderOrder = 3;
  group.add(transomGlass);

  // --- 4. Order Counter, Espresso Bar & Back Bar Shelving ---
  const orderCounter = buildOrderCounter(mats, track);
  orderCounter.position.set(-6.9, 0, -0.15);
  group.add(orderCounter);

  const backBar = buildBackBar(mats, cafeTex, track);
  backBar.position.set(-CAFE_DEPTH + 0.03, 0, -0.15);
  group.add(backBar);

  // --- 5. Barista Character Standing at the Order Counter ---
  const barista = buildBarista(mats);
  barista.group.position.set(-8.15, 0, -0.2);
  barista.group.rotation.y = Math.PI / 2; // Facing +X toward customers & front glass windows
  group.add(barista.group);

  // --- 6. Dining Tables, Chairs, Leather Banquette & Potted Plants ---
  const tableCoords: [number, number][] = [
    [-2.5, -5.0],
    [-2.5, -2.5],
    [-2.5, 2.5],
    [-2.5, 5.0],
  ];
  for (const [tx, tz] of tableCoords) {
    const t = buildInteriorCafeTable(mats, track);
    t.position.set(tx, 0, tz);
    group.add(t);
  }

  // Cozy tufted leather banquette along South wall
  const banquette = buildBanquetteBooth(mats, 3.8, track);
  banquette.position.set(-4.8, 0, CAFE_LENGTH / 2 - 0.36);
  banquette.rotation.y = Math.PI;
  group.add(banquette);

  // Small marble table in front of banquette
  const boothTable = buildInteriorCafeTable(mats, track);
  boothTable.position.set(-4.8, 0, CAFE_LENGTH / 2 - 1.38);
  group.add(boothTable);

  // Potted indoor plants flanking doorway & corners
  const plantPlacements: [number, number, number][] = [
    [-0.85, -1.6, 0.95],
    [-0.85, 1.6, 0.95],
    [-5.6, -6.6, 1.15],
    [-9.5, -6.4, 1.2],
    [-9.5, 6.4, 1.2],
  ];
  for (const [px, pz, scale] of plantPlacements) {
    const plant = buildIndoorPlant(scale, track);
    plant.position.set(px, 0, pz);
    group.add(plant);
  }

  // --- 7. Warm Hanging Brass Pendant Lamps ---
  const counterLampZs = [-2.4, -0.25, 1.95];
  for (const lz of counterLampZs) {
    const lamp = buildPendantLamp(mats, 1.45, pendantBulbMat, track);
    lamp.position.set(-6.9, CAFE_HEIGHT - 0.05, lz);
    group.add(lamp);
  }
  for (const [tx, tz] of tableCoords) {
    const lamp = buildPendantLamp(mats, 1.62, pendantBulbMat, track);
    lamp.position.set(tx, CAFE_HEIGHT - 0.05, tz);
    group.add(lamp);
  }

  // --- 8. Warm Practical Interior Lighting (glows cleanly day & night through front glass!) ---
  const counterLight = new THREE.PointLight(0xffcb88, 7.5, 16, 1.35);
  counterLight.position.set(-6.2, 3.05, -0.15);
  group.add(counterLight);

  const diningLight = new THREE.PointLight(0xffd7a3, 6.5, 16, 1.35);
  diningLight.position.set(-2.6, 3.1, 0.2);
  group.add(diningLight);

  const doorWorldPos = new THREE.Vector3(CAFE_WORLD_ORIGIN.x, 0.165, CAFE_WORLD_ORIGIN.z);

  const setNightFactor = (night: number) => {
    pendantBulbMat.emissiveIntensity = 1.0 + night * 2.2;
    counterLight.intensity = 6.5 + night * 9.0;
    diningLight.intensity = 5.5 + night * 7.5;
  };

  const update = (dt: number, elapsed: number, heroWorldPos: THREE.Vector3) => {
    barista.update(dt, elapsed, heroWorldPos);
  };

  const clampPlayerPosition = (
    nx: number,
    nz: number,
    prevX: number,
    doorOpenAmount: number
  ): { x: number; z: number } => {
    const wallX = CAFE_WORLD_ORIGIN.x; // -14.8
    const zMin = CAFE_WORLD_ORIGIN.z - CAFE_LENGTH / 2 + 0.55; // -6.0
    const zMax = CAFE_WORLD_ORIGIN.z + CAFE_LENGTH / 2 - 0.55; // +8.0
    const inFrontOfCafe = nz >= zMin - 0.65 && nz <= zMax + 0.65;
    const inDoorway = Math.abs(nz - CAFE_WORLD_ORIGIN.z) < CAFE_DOOR_WIDTH * 0.44;
    const canPassDoor = doorOpenAmount > 0.52 && inDoorway;

    let x = nx;
    let z = nz;

    // Handle front storefront glass wall at x = -14.8
    if (inFrontOfCafe) {
      if (prevX >= wallX && x < wallX + 0.42 && !canPassDoor) {
        x = wallX + 0.42;
      } else if (prevX < wallX && x > wallX - 0.42 && !canPassDoor) {
        x = wallX - 0.42;
      }
    }

    // If inside the café room (x < wallX), clamp to walls & stop cleanly before order counter
    if (x < wallX) {
      const counterFrontWorldX = CAFE_WORLD_ORIGIN.x - 6.9 + 0.95; // ~ -20.75
      x = Math.max(counterFrontWorldX, x);
      z = THREE.MathUtils.clamp(z, zMin, zMax);
    }

    return { x, z };
  };

  return {
    group,
    door,
    barista,
    doorWorldPos,
    counterLight,
    diningLight,
    pendantBulbMat,
    setNightFactor,
    update,
    clampPlayerPosition,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of localMats) m.dispose();
      cafeTex.dispose();
      barista.dispose();
    },
  };
}
