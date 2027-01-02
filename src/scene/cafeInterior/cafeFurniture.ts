import * as THREE from 'three';
import { SceneMaterials } from '../materials';
import { CafeTextureSet } from './textures';

export interface CafeAssetTracker {
  geo: <T extends THREE.BufferGeometry>(g: T) => T;
  mat: <T extends THREE.Material>(m: T) => T;
}

export interface CafeDoorController {
  group: THREE.Group;
  hingePivot: THREE.Group;
  setOpen: (amount: number) => void;
  getWorldCenter: (out: THREE.Vector3) => THREE.Vector3;
}

/**
 * Interactive hinged glass-and-bronze Café Lumière entrance door.
 * Pivot sits at the north jamb (local z = -0.69), leaf spans toward +Z.
 * Swings inward (-X) cleanly so it never collides with terrace tables.
 */
export function buildCafeDoor(
  mats: SceneMaterials,
  track: CafeAssetTracker
): CafeDoorController {
  const doorW = 1.38;
  const doorH = 2.48;
  const thick = 0.065;

  const group = new THREE.Group();
  const hingePivot = new THREE.Group();
  hingePivot.position.set(0, 0, -doorW / 2);
  group.add(hingePivot);

  const leaf = new THREE.Group();
  leaf.position.set(0, 0, doorW / 2);
  hingePivot.add(leaf);

  // Outer stiles (vertical dark bronze rails)
  for (const s of [-1, 1]) {
    const stile = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(thick, doorH, 0.11)),
      mats.darkBronze
    );
    stile.position.set(0, doorH / 2, s * (doorW / 2 - 0.055));
    stile.castShadow = true;
    leaf.add(stile);
  }

  // Bottom solid kickplate panel (brass trim + bronze)
  const kickplate = new THREE.Mesh(
    track.geo(new THREE.BoxGeometry(thick + 0.008, 0.48, doorW - 0.16)),
    mats.darkBronze
  );
  kickplate.position.set(0, 0.24, 0);
  kickplate.castShadow = true;
  leaf.add(kickplate);

  const kickBrass = new THREE.Mesh(
    track.geo(new THREE.BoxGeometry(thick + 0.02, 0.06, doorW - 0.22)),
    mats.brushedBrass
  );
  kickBrass.position.set(0, 0.46, 0);
  leaf.add(kickBrass);

  // Top rail
  const topRail = new THREE.Mesh(
    track.geo(new THREE.BoxGeometry(thick, 0.14, doorW - 0.16)),
    mats.darkBronze
  );
  topRail.position.set(0, doorH - 0.07, 0);
  leaf.add(topRail);

  // Mid horizontal mullion rail
  const midRail = new THREE.Mesh(
    track.geo(new THREE.BoxGeometry(thick + 0.01, 0.055, doorW - 0.18)),
    mats.darkBronze
  );
  midRail.position.set(0, 1.02, 0);
  leaf.add(midRail);

  // Clear transparent door glass pane
  const glass = new THREE.Mesh(
    track.geo(new THREE.PlaneGeometry(doorW - 0.22, doorH - 0.62)),
    mats.cafeClearGlass
  );
  glass.position.set(0, 0.48 + (doorH - 0.62) / 2, 0);
  glass.rotation.y = Math.PI / 2;
  glass.renderOrder = 3;
  leaf.add(glass);

  // Brass push/pull vertical handles on BOTH sides of the door
  for (const side of [-1, 1]) {
    const handleBar = new THREE.Mesh(
      track.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 10)),
      mats.brushedBrass
    );
    handleBar.position.set(side * (thick / 2 + 0.065), 1.15, doorW / 2 - 0.21);
    handleBar.castShadow = true;
    leaf.add(handleBar);

    for (const hy of [0.92, 1.38]) {
      const standoff = new THREE.Mesh(
        track.geo(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 8)),
        mats.brushedBrass
      );
      standoff.rotation.z = Math.PI / 2;
      standoff.position.set(side * (thick / 2 + 0.032), hy, doorW / 2 - 0.21);
      leaf.add(standoff);
    }
  }

  // Hinges on north edge
  for (const hy of [0.42, 1.24, 2.08]) {
    const hinge = new THREE.Mesh(
      track.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8)),
      mats.brushedBrass
    );
    hinge.position.set(0, hy, -doorW / 2);
    leaf.add(hinge);
  }

  const _center = new THREE.Vector3();
  return {
    group,
    hingePivot,
    setOpen: (amount: number) => {
      const clamped = THREE.MathUtils.clamp(amount, 0, 1);
      // Swing inward (-X) toward the north wall
      hingePivot.rotation.y = clamped * (Math.PI * 0.58);
    },
    getWorldCenter: (out: THREE.Vector3) => {
      _center.set(0, 1.1, 0);
      group.localToWorld(_center);
      return out.copy(_center);
    },
  };
}

/**
 * Full Order Counter & Espresso Bar with marble top, fluted dark green front,
 * dual-group espresso machine, coffee grinder, POS tablet, and illuminated pastry case.
 */
export function buildOrderCounter(
  mats: SceneMaterials,
  track: CafeAssetTracker
): THREE.Group {
  const counter = new THREE.Group();
  const len = 7.4;
  const depth = 0.96;
  const h = 1.02;

  const greenWoodMat = track.mat(
    new THREE.MeshStandardMaterial({ color: 0x1e382d, roughness: 0.62, metalness: 0.06 })
  );
  const ceramicWhite = track.mat(
    new THREE.MeshStandardMaterial({ color: 0xf4f0e7, roughness: 0.22, metalness: 0.04 })
  );
  const pastryGold = track.mat(
    new THREE.MeshStandardMaterial({ color: 0xc98842, roughness: 0.72, metalness: 0.02 })
  );
  const macaronPink = track.mat(
    new THREE.MeshStandardMaterial({ color: 0xd98092, roughness: 0.65 })
  );
  const macaronGreen = track.mat(
    new THREE.MeshStandardMaterial({ color: 0x8cb37a, roughness: 0.65 })
  );
  const macaronCream = track.mat(
    new THREE.MeshStandardMaterial({ color: 0xecdcb9, roughness: 0.65 })
  );
  const screenMat = track.mat(
    new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.35,
      roughness: 0.15,
    })
  );

  // Main body
  const baseBody = new THREE.Mesh(track.geo(new THREE.BoxGeometry(depth, h, len)), greenWoodMat);
  baseBody.position.set(0, h / 2, 0);
  baseBody.castShadow = true;
  baseBody.receiveShadow = true;
  counter.add(baseBody);

  // Vertical decorative fluted slats facing +X (customers)
  const slatGeo = track.geo(new THREE.BoxGeometry(0.032, h - 0.18, 0.065));
  for (let i = 0; i < 34; i++) {
    const sz = -len / 2 + 0.16 + i * ((len - 0.32) / 33);
    const slat = new THREE.Mesh(slatGeo, greenWoodMat);
    slat.position.set(depth / 2 + 0.012, h / 2 + 0.02, sz);
    counter.add(slat);
  }

  // Brass toe-kick & footrest rail
  const toeKick = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.05, 0.12, len + 0.02)), mats.darkBronze);
  toeKick.position.set(depth / 2 + 0.01, 0.06, 0);
  counter.add(toeKick);

  const footRail = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.02, 0.02, len - 0.3, 10)), mats.brushedBrass);
  footRail.rotation.x = Math.PI / 2;
  footRail.position.set(depth / 2 + 0.16, 0.22, 0);
  counter.add(footRail);

  // Marble countertop with overhang + brass trim
  const topSlab = new THREE.Mesh(track.geo(new THREE.BoxGeometry(depth + 0.18, 0.065, len + 0.18)), mats.marble);
  topSlab.position.set(0.03, h + 0.032, 0);
  topSlab.castShadow = true;
  topSlab.receiveShadow = true;
  counter.add(topSlab);

  const brassEdge = new THREE.Mesh(track.geo(new THREE.BoxGeometry(depth + 0.2, 0.022, len + 0.2)), mats.brushedBrass);
  brassEdge.position.set(0.03, h + 0.005, 0);
  counter.add(brassEdge);

  const topY = h + 0.065;

  // --- 1. Dual-Group Chrome & Brass Espresso Machine (North side: localZ = -2.1) ---
  const machine = new THREE.Group();
  machine.position.set(-0.08, topY, -2.05);

  const mBase = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.54, 0.08, 0.92)), mats.chrome);
  mBase.position.y = 0.04;
  machine.add(mBase);

  const mBody = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.46, 0.44, 0.88)), mats.chrome);
  mBody.position.set(-0.03, 0.3, 0);
  mBody.castShadow = true;
  machine.add(mBody);

  const mBrassAccent = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.04, 0.16, 0.9)), mats.brushedBrass);
  mBrassAccent.position.set(0.21, 0.42, 0);
  machine.add(mBrassAccent);

  // Dual group heads & portafilters
  for (const gz of [-0.2, 0.2]) {
    const groupHead = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.055, 0.055, 0.09, 12)), mats.chrome);
    groupHead.position.set(0.24, 0.28, gz);
    machine.add(groupHead);

    const handle = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.016, 0.018, 0.18, 8)), mats.darkWood);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.32, 0.25, gz);
    machine.add(handle);

    const cup = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.04, 0.03, 0.07, 10)), ceramicWhite);
    cup.position.set(0.24, 0.115, gz);
    machine.add(cup);
  }

  // Cup warmer stack on top of machine
  for (let i = 0; i < 4; i++) {
    const wc = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.045, 0.035, 0.07, 10)), ceramicWhite);
    wc.position.set(-0.04, 0.555, -0.26 + i * 0.16);
    machine.add(wc);
  }
  counter.add(machine);

  // --- 2. Coffee Grinder next to espresso machine ---
  const grinder = new THREE.Group();
  grinder.position.set(-0.05, topY, -1.22);
  const gBase = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.24, 0.34, 0.22)), mats.castIron);
  gBase.position.y = 0.17;
  gBase.castShadow = true;
  grinder.add(gBase);
  const hopper = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.11, 0.06, 0.24, 14)), mats.cafeClearGlass);
  hopper.position.y = 0.45;
  grinder.add(hopper);
  const beans = new THREE.Mesh(
    track.geo(new THREE.CylinderGeometry(0.098, 0.055, 0.13, 12)),
    track.mat(new THREE.MeshStandardMaterial({ color: 0x3a2415, roughness: 0.72 }))
  );
  beans.position.y = 0.41;
  grinder.add(beans);
  counter.add(grinder);

  // --- 3. POS Register Tablet at Order Station (center, clear sightline to barista!) ---
  const pos = new THREE.Group();
  pos.position.set(0.05, topY, 0.22);
  pos.rotation.y = -0.35;
  const posStand = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.14, 0.18, 0.14)), mats.castIron);
  posStand.position.y = 0.09;
  pos.add(posStand);
  const posScreen = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.03, 0.22, 0.3)), screenMat);
  posScreen.position.set(0.03, 0.24, 0);
  posScreen.rotation.z = -0.35;
  pos.add(posScreen);
  counter.add(pos);

  // Order pickup saucer + ceramic cup sitting in front of barista
  const saucer = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.09, 0.075, 0.015, 14)), ceramicWhite);
  saucer.position.set(0.24, topY + 0.008, -0.38);
  counter.add(saucer);
  const pickupCup = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.048, 0.036, 0.082, 14)), ceramicWhite);
  pickupCup.position.set(0.24, topY + 0.055, -0.38);
  counter.add(pickupCup);

  // --- 4. Illuminated Glass Pastry Display Case (South side: localZ = +2.05) ---
  const pCase = new THREE.Group();
  pCase.position.set(0.05, topY, 2.0);
  const caseW = 0.72;
  const caseH = 0.62;
  const caseL = 1.85;

  const caseBase = new THREE.Mesh(track.geo(new THREE.BoxGeometry(caseW, 0.08, caseL)), mats.darkBronze);
  caseBase.position.y = 0.04;
  pCase.add(caseBase);

  // Two glass shelves with pastries
  for (const sy of [0.16, 0.37]) {
    const shelf = new THREE.Mesh(track.geo(new THREE.BoxGeometry(caseW - 0.14, 0.02, caseL - 0.12)), mats.brushedBrass);
    shelf.position.y = sy;
    pCase.add(shelf);

    // Croissants & macarons arranged on trays
    for (let i = 0; i < 4; i++) {
      const pz = -0.62 + i * 0.42;
      if (sy < 0.25) {
        const croissant = new THREE.Mesh(track.geo(new THREE.TorusGeometry(0.07, 0.03, 8, 12, Math.PI * 1.15)), pastryGold);
        croissant.rotation.x = Math.PI / 2;
        croissant.position.set(0.06, sy + 0.045, pz);
        pCase.add(croissant);
      } else {
        const colors = [macaronPink, macaronGreen, macaronCream];
        for (let m = 0; m < 3; m++) {
          const mac = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.038, 0.038, 0.026, 12)), colors[m]);
          mac.position.set(-0.08 + m * 0.09, sy + 0.025, pz);
          pCase.add(mac);
        }
      }
    }
  }

  // Case bronze corner frame posts
  for (const fx of [-caseW / 2, caseW / 2]) {
    for (const fz of [-caseL / 2, caseL / 2]) {
      const post = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.035, caseH, 0.035)), mats.darkBronze);
      post.position.set(fx, caseH / 2, fz);
      pCase.add(post);
    }
  }
  const caseTopFrame = new THREE.Mesh(track.geo(new THREE.BoxGeometry(caseW + 0.02, 0.035, caseL + 0.02)), mats.darkBronze);
  caseTopFrame.position.y = caseH;
  pCase.add(caseTopFrame);

  // Transparent glass panes on pastry case
  const frontGlass = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(caseL - 0.04, caseH - 0.1)), mats.cafeClearGlass);
  frontGlass.position.set(caseW / 2, caseH / 2 + 0.02, 0);
  frontGlass.rotation.y = Math.PI / 2;
  frontGlass.renderOrder = 3;
  pCase.add(frontGlass);

  const topGlass = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(caseW - 0.04, caseL - 0.04)), mats.cafeClearGlass);
  topGlass.position.y = caseH + 0.005;
  topGlass.rotation.x = -Math.PI / 2;
  topGlass.renderOrder = 3;
  pCase.add(topGlass);

  counter.add(pCase);

  // Small brass tip jar & wooden menu stand
  const tipJar = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.055, 0.05, 0.13, 12)), mats.cafeClearGlass);
  tipJar.position.set(0.24, topY + 0.065, 0.68);
  counter.add(tipJar);

  return counter;
}

/**
 * Back-bar preparation counter, subway-tiled shelving, coffee jars, syrup bottles & chalkboard menu.
 */
export function buildBackBar(
  mats: SceneMaterials,
  cafeTex: CafeTextureSet,
  track: CafeAssetTracker
): THREE.Group {
  const back = new THREE.Group();
  const len = 8.4;

  // Lower prep credenza
  const credenza = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.75, 0.96, len)), mats.darkWood);
  credenza.position.set(0.38, 0.48, 0);
  credenza.castShadow = true;
  credenza.receiveShadow = true;
  back.add(credenza);

  const cTop = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.82, 0.05, len + 0.1)), mats.marble);
  cTop.position.set(0.4, 0.985, 0);
  cTop.receiveShadow = true;
  back.add(cTop);

  // Hanging Chalkboard Menu centered high above barista
  const menuW = 4.2;
  const menuH = 1.95;
  const menuFrame = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.1, menuH + 0.14, menuW + 0.14)), mats.darkWood);
  menuFrame.position.set(0.08, 3.02, 0);
  back.add(menuFrame);

  const menuMat = track.mat(
    new THREE.MeshStandardMaterial({
      map: cafeTex.menuBoardMap,
      emissive: 0xffe4b8,
      emissiveMap: cafeTex.menuBoardMap,
      emissiveIntensity: 0.24,
      roughness: 0.62,
    })
  );
  const menuFace = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(menuW, menuH)), menuMat);
  menuFace.position.set(0.14, 3.02, 0);
  menuFace.rotation.y = Math.PI / 2;
  back.add(menuFace);

  // Flanking open walnut & brass shelving with bottles and jars
  const bottleColors = [0x6f3c23, 0x2c4b3a, 0xa86f2d, 0x802a2a, 0xd4a45c];
  for (const side of [-1, 1]) {
    const shelfZ = side * 3.1;
    for (const sy of [1.65, 2.35, 3.05]) {
      const plank = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.32, 0.045, 1.85)), mats.warmWood);
      plank.position.set(0.22, sy, shelfZ);
      plank.castShadow = true;
      back.add(plank);

      for (const bz of [-0.75, 0.75]) {
        const rod = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 6)), mats.brushedBrass);
        rod.position.set(0.32, sy + 0.35, shelfZ + bz);
        back.add(rod);
      }

      // Syrup bottles & ceramic canister jars
      for (let i = 0; i < 5; i++) {
        const color = bottleColors[(i + (side === 1 ? 2 : 0) + Math.round(sy)) % bottleColors.length];
        const jar = new THREE.Mesh(
          track.geo(new THREE.CylinderGeometry(0.052, 0.058, 0.22 + (i % 2) * 0.08, 10)),
          track.mat(new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.15 }))
        );
        jar.position.set(0.22, sy + 0.13 + (i % 2) * 0.04, shelfZ - 0.65 + i * 0.32);
        back.add(jar);
      }
    }
  }

  return back;
}

/**
 * Interior Café Marble Bistro Table + 2 Bentwood Chairs + Cup & Bud Vase.
 */
export function buildInteriorCafeTable(
  mats: SceneMaterials,
  track: CafeAssetTracker
): THREE.Group {
  const g = new THREE.Group();

  // Cast iron pedestal base
  const base = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 16)), mats.castIron);
  base.position.y = 0.02;
  base.castShadow = true;
  g.add(base);

  const pole = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.036, 0.048, 0.7, 10)), mats.castIron);
  pole.position.y = 0.37;
  pole.castShadow = true;
  g.add(pole);

  // Round marble top + brass edge
  const top = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 22)), mats.marble);
  top.position.y = 0.74;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const rim = new THREE.Mesh(track.geo(new THREE.TorusGeometry(0.46, 0.018, 8, 26)), mats.brushedBrass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.74;
  g.add(rim);

  // Tabletop cup & brass bud vase
  const cupMat = track.mat(new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.25 }));
  const saucer = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.072, 0.056, 0.012, 12)), cupMat);
  saucer.position.set(0.14, 0.768, 0.1);
  g.add(saucer);
  const cup = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.042, 0.032, 0.068, 12)), cupMat);
  cup.position.set(0.14, 0.805, 0.1);
  g.add(cup);

  const vase = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.026, 0.04, 0.11, 10)), mats.brushedBrass);
  vase.position.set(-0.09, 0.815, -0.06);
  g.add(vase);
  const flower = new THREE.Mesh(
    track.geo(new THREE.DodecahedronGeometry(0.044, 0)),
    track.mat(new THREE.MeshStandardMaterial({ color: 0xc94f62, roughness: 0.72 }))
  );
  flower.position.set(-0.09, 0.89, -0.06);
  g.add(flower);

  // Two bentwood café chairs
  const cushionMat = track.mat(new THREE.MeshStandardMaterial({ color: 0x2f4b3e, roughness: 0.82 }));
  for (const side of [-1, 1]) {
    const chair = new THREE.Group();
    chair.position.set(0, 0, side * 0.72);
    chair.rotation.y = side === -1 ? 0.14 : Math.PI - 0.14;

    const seatFrame = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.22, 0.21, 0.038, 14)), mats.darkWood);
    seatFrame.position.y = 0.44;
    seatFrame.castShadow = true;
    chair.add(seatFrame);

    const cushion = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.19, 0.19, 0.032, 14)), cushionMat);
    cushion.position.y = 0.47;
    chair.add(cushion);

    for (const lx of [-0.14, 0.14]) {
      for (const lz of [-0.14, 0.14]) {
        const leg = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.016, 0.012, 0.44, 6)), mats.darkWood);
        leg.position.set(lx, 0.22, lz);
        leg.castShadow = true;
        chair.add(leg);
      }
    }

    for (const sx of [-0.14, 0.14]) {
      const post = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 6)), mats.darkWood);
      post.position.set(sx, 0.65, -0.17);
      chair.add(post);
    }
    const backArch = new THREE.Mesh(track.geo(new THREE.BoxGeometry(0.36, 0.1, 0.032)), mats.darkWood);
    backArch.position.set(0, 0.82, -0.17);
    backArch.castShadow = true;
    chair.add(backArch);

    g.add(chair);
  }

  return g;
}

/**
 * Tufted leather banquette booth sofa mounted along a wall.
 */
export function buildBanquetteBooth(
  mats: SceneMaterials,
  length: number,
  track: CafeAssetTracker
): THREE.Group {
  const booth = new THREE.Group();
  const leatherMat = track.mat(
    new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.56, metalness: 0.08 })
  );

  // Wooden base plinth
  const base = new THREE.Mesh(track.geo(new THREE.BoxGeometry(length, 0.18, 0.66)), mats.darkWood);
  base.position.set(0, 0.09, 0);
  base.castShadow = true;
  booth.add(base);

  // Seat cushion
  const seat = new THREE.Mesh(track.geo(new THREE.BoxGeometry(length, 0.28, 0.62)), leatherMat);
  seat.position.set(0, 0.32, 0.02);
  seat.castShadow = true;
  seat.receiveShadow = true;
  booth.add(seat);

  // Tufted vertical backrest channels
  const segCount = Math.max(4, Math.round(length / 0.46));
  const segW = length / segCount;
  for (let i = 0; i < segCount; i++) {
    const sx = -length / 2 + (i + 0.5) * segW;
    const tuft = new THREE.Mesh(track.geo(new THREE.BoxGeometry(segW - 0.03, 0.66, 0.16)), leatherMat);
    tuft.position.set(sx, 0.78, -0.24);
    tuft.castShadow = true;
    booth.add(tuft);
  }

  // Brass top trim rail
  const trim = new THREE.Mesh(track.geo(new THREE.BoxGeometry(length + 0.06, 0.04, 0.18)), mats.brushedBrass);
  trim.position.set(0, 1.13, -0.24);
  booth.add(trim);

  return booth;
}

/**
 * Suspended brushed-brass & warm glowing amber glass pendant lamp.
 */
export function buildPendantLamp(
  mats: SceneMaterials,
  dropLength: number,
  bulbMat: THREE.MeshStandardMaterial,
  track: CafeAssetTracker
): THREE.Group {
  const lamp = new THREE.Group();

  const canopy = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.08, 0.09, 0.04, 12)), mats.brushedBrass);
  canopy.position.y = -0.02;
  lamp.add(canopy);

  const cord = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.008, 0.008, dropLength, 6)), mats.castIron);
  cord.position.y = -dropLength / 2;
  lamp.add(cord);

  const shade = new THREE.Mesh(
    track.geo(new THREE.CylinderGeometry(0.06, 0.24, 0.2, 16, 1, false)),
    mats.brushedBrass
  );
  shade.position.y = -dropLength;
  lamp.add(shade);

  const bulb = new THREE.Mesh(track.geo(new THREE.SphereGeometry(0.09, 12, 10)), bulbMat);
  bulb.position.y = -dropLength - 0.09;
  lamp.add(bulb);

  return lamp;
}

/**
 * Potted indoor café plant (terracotta pot + layered fiddle-leaf canopy).
 */
export function buildIndoorPlant(
  scale: number,
  track: CafeAssetTracker
): THREE.Group {
  const p = new THREE.Group();
  const potMat = track.mat(new THREE.MeshStandardMaterial({ color: 0x9b5a3c, roughness: 0.86 }));
  const leafMat1 = track.mat(new THREE.MeshStandardMaterial({ color: 0x2b5434, roughness: 0.72 }));
  const leafMat2 = track.mat(new THREE.MeshStandardMaterial({ color: 0x3b6e42, roughness: 0.76 }));
  const stemMat = track.mat(new THREE.MeshStandardMaterial({ color: 0x4b3624, roughness: 0.9 }));

  const pot = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.24, 0.17, 0.44, 12)), potMat);
  pot.position.y = 0.22;
  pot.castShadow = true;
  p.add(pot);

  const soil = new THREE.Mesh(
    track.geo(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 12)),
    track.mat(new THREE.MeshStandardMaterial({ color: 0x2e2218, roughness: 0.95 }))
  );
  soil.position.y = 0.43;
  p.add(soil);

  const stem = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(0.024, 0.036, 0.82, 8)), stemMat);
  stem.position.y = 0.78;
  p.add(stem);

  const offsets: [number, number, number, number, boolean][] = [
    [0, 1.24, 0, 0.28, false],
    [0.16, 1.04, 0.14, 0.22, true],
    [-0.18, 1.08, 0.08, 0.24, true],
    [0.08, 1.0, -0.18, 0.21, false],
    [-0.12, 1.28, -0.1, 0.2, true],
  ];
  for (const [lx, ly, lz, r, alt] of offsets) {
    const leaf = new THREE.Mesh(track.geo(new THREE.DodecahedronGeometry(r, 1)), alt ? leafMat2 : leafMat1);
    leaf.position.set(lx, ly, lz);
    leaf.scale.set(1.1, 0.85, 1.0);
    leaf.castShadow = true;
    p.add(leaf);
  }

  p.scale.setScalar(scale);
  return p;
}
