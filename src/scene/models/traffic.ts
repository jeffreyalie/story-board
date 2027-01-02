import * as THREE from 'three';
import { SceneMaterials } from '../materials';

type VehicleKind = 'sedan' | 'suv' | 'taxi' | 'van' | 'hatch';

interface TrafficCar {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  laneX: number;
  dir: 1 | -1; // +1 moves +Z, -1 moves -Z
  baseSpeed: number;
  currentSpeed: number;
  z: number;
  length: number;
}

export interface TrafficController {
  group: THREE.Group;
  setCount: (count: number) => void;
  update: (
    dt: number,
    speedMultiplier: number,
    signalPhase: 'green' | 'yellow' | 'red',
    lightLevel: number,
    playerCarPos?: THREE.Vector3
  ) => void;
  dispose: () => void;
}

export function buildActiveTraffic(mats: SceneMaterials): TrafficController {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const cars: TrafficCar[] = [];
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16));
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.255, 10));
  hubGeo.rotateZ(Math.PI / 2);

  const headConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffebc2,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const coneGeo = trackGeo(new THREE.ConeGeometry(0.95, 5.8, 12, 1, true));
  coneGeo.translate(0, -2.9, 0);
  coneGeo.rotateX(-Math.PI / 2);

  const taxiSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe484,
      emissive: 0xffc436,
      emissiveIntensity: 0.6,
      roughness: 0.3,
    })
  );

  function buildVehicle(kind: VehicleKind, colorHex: string): { root: THREE.Group; wheels: THREE.Mesh[]; length: number } {
    const root = new THREE.Group();
    const paint = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: colorHex,
        metalness: kind === 'van' ? 0.25 : 0.62,
        roughness: kind === 'van' ? 0.42 : 0.28,
        clearcoat: kind === 'van' ? 0.35 : 0.9,
        clearcoatRoughness: 0.12,
      })
    );

    let len = 4.5;
    let bodyH = 0.68;
    let width = 1.84;
    let cabinL = 2.2;
    let cabinH = 0.52;
    let cabinZ = -0.15;

    if (kind === 'suv') {
      len = 4.75;
      bodyH = 0.82;
      width = 1.94;
      cabinL = 2.95;
      cabinH = 0.64;
      cabinZ = -0.45;
    } else if (kind === 'van') {
      len = 5.1;
      bodyH = 0.92;
      width = 1.96;
      cabinL = 4.1;
      cabinH = 0.92;
      cabinZ = -0.35;
    } else if (kind === 'hatch') {
      len = 3.95;
      bodyH = 0.64;
      width = 1.76;
      cabinL = 2.25;
      cabinH = 0.56;
      cabinZ = -0.3;
    }

    // Contact shadow
    const shadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(width + 0.9, len + 1.0)),
      mats.contactShadowMat
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    // Lower chassis body
    const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, bodyH, len)), paint);
    lower.position.y = 0.34 + bodyH / 2;
    lower.castShadow = true;
    lower.receiveShadow = true;
    root.add(lower);

    // Upper cabin
    const cabin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(width - 0.18, cabinH, cabinL)),
      kind === 'van' ? paint : mats.carGlass
    );
    cabin.position.set(0, 0.34 + bodyH + cabinH / 2 - 0.04, cabinZ);
    cabin.castShadow = true;
    root.add(cabin);

    if (kind !== 'van') {
      const roof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(width - 0.22, 0.06, cabinL - 0.35)),
        paint
      );
      roof.position.set(0, 0.34 + bodyH + cabinH - 0.02, cabinZ);
      root.add(roof);
    } else {
      // Van windshield pane
      const ws = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width - 0.28, 0.62)), mats.carGlass);
      ws.position.set(0, 1.56, cabinZ + cabinL / 2 + 0.01);
      root.add(ws);
    }

    // Taxi roof light sign
    if (kind === 'taxi') {
      const taxiBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.16, 0.2)), taxiSignMat);
      taxiBox.position.set(0, 0.34 + bodyH + cabinH + 0.09, cabinZ + 0.1);
      root.add(taxiBox);
    }

    // Bumpers & headlights/taillights (front = +Z)
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.11, 0.06)), mats.headlightMat);
      hl.position.set(side * (width * 0.34), 0.66, len / 2 + 0.01);
      root.add(hl);

      const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.11, 0.06)), mats.taillightMat);
      tl.position.set(side * (width * 0.33), 0.68, -len / 2 - 0.01);
      root.add(tl);

      const cone = new THREE.Mesh(coneGeo, headConeMat);
      cone.position.set(side * (width * 0.34), 0.58, len / 2 + 0.08);
      cone.rotation.x = 0.07;
      root.add(cone);
    }

    // Spinning wheels
    const wheels: THREE.Mesh[] = [];
    const wz = len * 0.31;
    const wx = width / 2 + 0.01;
    for (const [x, z] of [
      [-wx, wz],
      [wx, wz],
      [-wx, -wz],
      [wx, -wz],
    ]) {
      const tire = new THREE.Mesh(wheelGeo, mats.rubber);
      tire.position.set(x, 0.34, z);
      tire.castShadow = true;
      const hub = new THREE.Mesh(hubGeo, mats.chrome);
      tire.add(hub);
      root.add(tire);
      wheels.push(tire);
    }

    return { root, wheels, length: len };
  }

  // Active lanes avoid parked hero car at x = -5.8
  const spawns: { laneX: number; dir: 1 | -1; z: number; speed: number; kind: VehicleKind; color: string }[] = [
    // Southbound inner lane (x = -2.0, driving +Z)
    { laneX: -2.0, dir: 1, z: -48, speed: 9.2, kind: 'taxi', color: '#e6a817' },
    { laneX: -2.0, dir: 1, z: -18, speed: 8.6, kind: 'sedan', color: '#334155' },
    { laneX: -2.0, dir: 1, z: 14, speed: 8.8, kind: 'suv', color: '#2b3036' },
    { laneX: -2.0, dir: 1, z: 46, speed: 9.0, kind: 'hatch', color: '#8f2d36' },

    // Northbound inner lane (x = +2.0, driving -Z)
    { laneX: 2.0, dir: -1, z: 42, speed: 10.2, kind: 'sedan', color: '#d4d8dc' },
    { laneX: 2.0, dir: -1, z: 8, speed: 9.6, kind: 'taxi', color: '#e6a817' },
    { laneX: 2.0, dir: -1, z: -26, speed: 10.0, kind: 'suv', color: '#1f364d' },
    { laneX: 2.0, dir: -1, z: -58, speed: 9.5, kind: 'hatch', color: '#455a4a' },

    // Northbound outer lane (x = +5.25, driving -Z)
    { laneX: 5.25, dir: -1, z: 24, speed: 7.4, kind: 'van', color: '#e8e6e0' },
    { laneX: 5.25, dir: -1, z: -14, speed: 8.0, kind: 'sedan', color: '#5c262c' },
    { laneX: 5.25, dir: -1, z: -50, speed: 7.8, kind: 'suv', color: '#28313b' },
  ];

  for (const s of spawns) {
    const built = buildVehicle(s.kind, s.color);
    built.root.position.set(s.laneX, 0, s.z);
    built.root.rotation.y = s.dir === 1 ? 0 : Math.PI;
    group.add(built.root);
    cars.push({
      group: built.root,
      wheels: built.wheels,
      laneX: s.laneX,
      dir: s.dir,
      baseSpeed: s.speed,
      currentSpeed: s.speed,
      z: s.z,
      length: built.length,
    });
  }

  let activeCount = Math.min(10, cars.length);
  const setCount = (count: number) => {
    activeCount = Math.max(0, Math.min(cars.length, Math.round(count)));
    for (let i = 0; i < cars.length; i++) {
      cars[i].group.visible = i < activeCount;
    }
  };
  setCount(activeCount);

  const update = (
    dt: number,
    speedMultiplier: number,
    signalPhase: 'green' | 'yellow' | 'red',
    lightLevel: number,
    playerCarPos?: THREE.Vector3
  ) => {
    headConeMat.opacity = lightLevel * 0.095;
    taxiSignMat.emissiveIntensity = 0.5 + lightLevel * 1.4;

    for (let i = 0; i < activeCount; i++) {
      const c = cars[i];
      let targetSpeed = c.baseSpeed * speedMultiplier;

      // Gently slow for red crosswalk stop line when approaching it
      if (signalPhase === 'red') {
        if (c.dir === 1 && c.z > 8.5 && c.z < 15.2) targetSpeed = 0;
        if (c.dir === -1 && c.z < -8.5 && c.z > -15.2) targetSpeed = 0;
      }

      // Yield for the player's car if it is stopped/moving directly ahead in this lane
      if (playerCarPos) {
        const lat = Math.abs(playerCarPos.x - c.laneX);
        const gapToPlayer = (playerCarPos.z - c.z) * c.dir;
        if (lat < 2.05 && gapToPlayer > 1.0 && gapToPlayer < 12.0) {
          targetSpeed = 0;
        }
      }

      // Simple same-lane spacing guard so visible vehicles never overlap
      for (let j = 0; j < activeCount; j++) {
        if (i === j) continue;
        const other = cars[j];
        if (other.laneX !== c.laneX || other.dir !== c.dir) continue;
        const gap = (other.z - c.z) * c.dir;
        if (gap > 0 && gap < 10.5) {
          targetSpeed = Math.min(targetSpeed, other.currentSpeed * 0.75);
        }
      }

      c.currentSpeed = THREE.MathUtils.damp(c.currentSpeed, targetSpeed, 3.8, dt);
      c.z += c.dir * c.currentSpeed * dt;

      // Seamless loop past fog horizon
      if (c.dir === 1 && c.z > 84) c.z = -84;
      if (c.dir === -1 && c.z < -84) c.z = 84;

      c.group.position.z = c.z;

      // Spin wheels accurately matching traveled ground speed
      const wheelSpin = (c.currentSpeed * dt) / 0.34;
      for (const w of c.wheels) {
        w.rotation.x += wheelSpin;
      }
    }
  };

  return {
    group,
    setCount,
    update,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}
