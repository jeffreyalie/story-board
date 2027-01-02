import * as THREE from 'three';
import { SceneMaterials } from '../materials';
import { ProceduralTextureSet } from '../textures';

export interface HeroCarResult {
  group: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  setPaintColor: (hex: string) => void;
  setLightLevel: (level: number) => void; // 0 = day, 1 = night/fog
  setBraking: (braking: boolean) => void;
  setDoorOpen: (side: 'left' | 'right', openAmount: number) => void; // 0 closed .. 1 open
  setWheelKinematics: (steerAngle: number, spinDelta: number) => void;
  getSeatWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  getDoorEntryWorldPos: (side: 'left' | 'right', out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

export function buildHeroCar(
  tex: ProceduralTextureSet,
  mats: SceneMaterials,
  initialColor: string
): HeroCarResult {
  const group = new THREE.Group();
  group.scale.setScalar(1.15);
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

  // Sculpted clearcoat metallic car paint
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialColor),
      metalness: 0.65,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.35,
    })
  );

  const trimDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191e,
      roughness: 0.48,
      metalness: 0.35,
    })
  );

  const interiorLeather = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b241e,
      roughness: 0.72,
      metalness: 0.06,
    })
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.35,
      metalness: 0.45,
    })
  );

  const heroHeadlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff3d1,
      emissiveIntensity: 0.8,
      roughness: 0.12,
    })
  );

  const heroTaillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc91824,
      emissive: 0xff2233,
      emissiveIntensity: 0.9,
      roughness: 0.18,
    })
  );

  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.plateMap,
      roughness: 0.38,
      metalness: 0.12,
    })
  );

  // Translucent tinted glass so seated character and interior dashboard are clearly visible
  const cabinGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1b2c3d,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Soft contact shadow directly underneath car
  const shadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 6.2)), mats.contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.022, 0);
  group.add(shadow);

  // --- Hollow Lower Chassis (Front Hood + Rear Deck + Floor Pan + Side Sills) ---
  // Floor pan
  const floorPan = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.12, 4.45)), trimDark);
  floorPan.position.set(0, 0.32, 0);
  floorPan.castShadow = true;
  floorPan.receiveShadow = true;
  group.add(floorPan);

  // Front engine bay / sculpted hood section (+Z)
  const frontBodyShape = new THREE.Shape();
  frontBodyShape.moveTo(0.68, 0.28);
  frontBodyShape.lineTo(2.26, 0.28);
  frontBodyShape.lineTo(2.38, 0.48);
  frontBodyShape.lineTo(2.28, 0.74);
  frontBodyShape.lineTo(0.68, 0.94);
  frontBodyShape.closePath();

  const frontGeo = trackGeo(
    new THREE.ExtrudeGeometry(frontBodyShape, {
      depth: 1.78,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.05,
      bevelSegments: 3,
    })
  );
  frontGeo.translate(0, 0, -0.89);
  frontGeo.rotateY(-Math.PI / 2);
  const frontMesh = new THREE.Mesh(frontGeo, paintMat);
  frontMesh.castShadow = true;
  frontMesh.receiveShadow = true;
  group.add(frontMesh);

  // Rear trunk & quarter panel section (-Z)
  const rearBodyShape = new THREE.Shape();
  rearBodyShape.moveTo(-2.28, 0.3);
  rearBodyShape.lineTo(-0.72, 0.3);
  rearBodyShape.lineTo(-0.72, 0.96);
  rearBodyShape.lineTo(-1.35, 0.96);
  rearBodyShape.lineTo(-2.12, 0.92);
  rearBodyShape.lineTo(-2.34, 0.76);
  rearBodyShape.lineTo(-2.34, 0.36);
  rearBodyShape.closePath();

  const rearGeo = trackGeo(
    new THREE.ExtrudeGeometry(rearBodyShape, {
      depth: 1.78,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.05,
      bevelSegments: 3,
    })
  );
  rearGeo.translate(0, 0, -0.89);
  rearGeo.rotateY(-Math.PI / 2);
  const rearMesh = new THREE.Mesh(rearGeo, paintMat);
  rearMesh.castShadow = true;
  rearMesh.receiveShadow = true;
  group.add(rearMesh);

  // Hood sculpted power dome accent
  const hoodCrease = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.045, 1.32)), paintMat);
  hoodCrease.position.set(0, 0.87, 1.46);
  hoodCrease.rotation.x = 0.11;
  group.add(hoodCrease);

  // Interior cabin: center console, dashboard, front seats & steering wheel
  const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.62, 0.36, 0.48)), trimDark);
  dash.position.set(0, 0.78, 0.56);
  group.add(dash);

  const consoleMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.24, 1.25)), trimDark);
  consoleMesh.position.set(0, 0.5, -0.05);
  group.add(consoleMesh);

  // Steering wheel (Right-hand drive: driver seat is at -X when facing +Z!)
  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(-0.42, 0.84, 0.32);
  steeringPivot.rotation.x = -0.45;
  const swRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.024, 8, 18)), trimDark);
  steeringPivot.add(swRim);
  const swSpoke = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.032, 0.025)), mats.chrome);
  steeringPivot.add(swSpoke);
  group.add(steeringPivot);

  // Sculpted driver (-X right side) & passenger (+X left side) leather seats
  for (const sx of [-0.42, 0.42]) {
    const seatBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.14, 0.5)), interiorLeather);
    seatBase.position.set(sx, 0.44, -0.18);
    group.add(seatBase);
    const seatBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.64, 0.12)), interiorLeather);
    seatBack.position.set(sx, 0.78, -0.42);
    seatBack.rotation.x = -0.18;
    group.add(seatBack);
    const headrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.18, 0.1)), interiorLeather);
    headrest.position.set(sx, 1.17, -0.48);
    group.add(headrest);
  }

  // Painted roof cap panel + A/C pillars + front/rear windshields (generous headroom for seated driver)
  const roofCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.075, 1.54)), paintMat);
  roofCap.position.set(0, 1.54, -0.24);
  roofCap.castShadow = true;
  group.add(roofCap);

  // Side pillars (A & C)
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.8, 0.095)), paintMat);
    aPillar.position.set(side * 0.74, 1.22, 0.64);
    aPillar.rotation.x = -0.58;
    aPillar.castShadow = true;
    group.add(aPillar);

    const cPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.115, 0.88, 0.145)), paintMat);
    cPillar.position.set(side * 0.74, 1.22, -1.16);
    cPillar.rotation.x = 0.68;
    cPillar.castShadow = true;
    group.add(cPillar);

    // Side skirt along door sill
    const skirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.13, 1.54)), trimDark);
    skirt.position.set(side * 0.94, 0.3, -0.02);
    group.add(skirt);
  }

  // Front windshield glass
  const windshield = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.44, 0.82)), cabinGlassMat);
  windshield.position.set(0, 1.22, 0.66);
  windshield.rotation.x = -0.62;
  windshield.renderOrder = 2;
  group.add(windshield);

  // Rear fastback window glass
  const rearGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.42, 0.86)), cabinGlassMat);
  rearGlass.position.set(0, 1.22, -1.18);
  rearGlass.rotation.x = Math.PI + 0.68;
  rearGlass.renderOrder = 2;
  group.add(rearGlass);

  // --- Hinged Front Doors (left = +X driver side, right = -X curb side) ---
  function buildHingedDoor(side: 1 | -1): THREE.Group {
    // Hinge placed at front A-pillar edge (z = +0.66)
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.94, 0.62, 0.66);

    // Door panel runs backward (-Z from hinge)
    const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.6, 1.38)), paintMat);
    panel.position.set(0, 0.02, -0.69);
    panel.castShadow = true;
    panel.receiveShadow = true;
    pivot.add(panel);

    // Inner leather door card
    const card = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.5, 1.24)), interiorLeather);
    card.position.set(-side * 0.06, 0.02, -0.69);
    pivot.add(card);

    // Chrome window beltline trim
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.035, 1.36)), mats.chrome);
    trim.position.set(side * 0.05, 0.32, -0.69);
    pivot.add(trim);

    // Flush door handle
    const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.04, 0.22)), mats.chrome);
    handle.position.set(side * 0.075, 0.16, -1.06);
    pivot.add(handle);

    // Window pane sitting on top of door meeting raised roofline
    const winPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.22, 0.56)), cabinGlassMat);
    winPane.position.set(-side * 0.08, 0.6, -0.74);
    winPane.rotation.y = side * (Math.PI / 2);
    winPane.rotation.z = side * 0.0;
    winPane.renderOrder = 2;
    pivot.add(winPane);

    // Sculpted side mirror attached to door
    const mirrorStem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.08)), trimDark);
    mirrorStem.position.set(side * 0.1, 0.36, -0.22);
    pivot.add(mirrorStem);
    const mirrorCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.1, 0.2)), paintMat);
    mirrorCap.position.set(side * 0.16, 0.38, -0.24);
    mirrorCap.castShadow = true;
    pivot.add(mirrorCap);

    return pivot;
  }

  const leftDoorPivot = buildHingedDoor(1); // +X side (left / passenger side)
  const rightDoorPivot = buildHingedDoor(-1); // -X side (right / driver side)
  leftDoorPivot.traverse((obj) => {
    obj.userData.carDoorSide = 'left';
  });
  rightDoorPivot.traverse((obj) => {
    obj.userData.carDoorSide = 'right';
  });
  group.add(leftDoorPivot, rightDoorPivot);

  // Invisible anchor nodes for exact world-space seat (right-hand drive -X) & door entry targeting
  const seatAnchor = new THREE.Object3D();
  seatAnchor.position.set(-0.42, 0.08, -0.18);
  group.add(seatAnchor);

  const leftEntryAnchor = new THREE.Object3D();
  leftEntryAnchor.position.set(1.62, 0, -0.05);
  group.add(leftEntryAnchor);

  const rightEntryAnchor = new THREE.Object3D();
  rightEntryAnchor.position.set(-1.62, 0, -0.05);
  group.add(rightEntryAnchor);

  // Front grille with horizontal chrome slats & lower splitter
  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.28, 0.08)), trimDark);
  grille.position.set(0, 0.5, 2.38);
  group.add(grille);
  for (const sy of [0.43, 0.5, 0.57]) {
    const slat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.02, 0.05)), mats.chrome);
    slat.position.set(0, sy, 2.41);
    group.add(slat);
  }
  const splitter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.05, 0.22)), trimDark);
  splitter.position.set(0, 0.24, 2.35);
  group.add(splitter);

  // Sculpted LED Headlights (front = +Z)
  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.13, 0.14)), trimDark);
    housing.position.set(side * 0.68, 0.68, 2.31);
    housing.rotation.y = side * -0.18;
    group.add(housing);

    const lens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.085, 0.06)), heroHeadlightMat);
    lens.position.set(side * 0.68, 0.68, 2.37);
    lens.rotation.y = side * -0.18;
    group.add(lens);
  }

  // Rear full-width LED taillight bar & diffuser + dual exhaust
  const tailBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.08, 0.06)), heroTaillightMat);
  tailBar.position.set(0, 0.78, -2.35);
  group.add(tailBar);

  const diffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.18, 0.16)), trimDark);
  diffuser.position.set(0, 0.3, -2.3);
  group.add(diffuser);

  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 12)), mats.chrome);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(side * 0.56, 0.29, -2.38);
    group.add(tip);
  }

  // Front & rear license plates
  const fPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.13, 0.03)), plateMat);
  fPlate.position.set(0, 0.39, 2.42);
  group.add(fPlate);
  const rPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.13, 0.03)), plateMat);
  rPlate.position.set(0, 0.55, -2.36);
  group.add(rPlate);

  // Subtle volumetric headlight glow cones visible at dusk / night / fog
  const coneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffe8b5,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const coneGeo = trackGeo(new THREE.ConeGeometry(1.15, 7.5, 16, 1, true));
  coneGeo.translate(0, -3.75, 0);
  coneGeo.rotateX(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(side * 0.68, 0.62, 2.4);
    cone.rotation.x = 0.06;
    group.add(cone);
  }

  // --- 4 Multi-Part Wheels (Front pair pivot for steering, all 4 spin) ---
  const wheelCoords: { x: number; z: number; front: boolean }[] = [
    { x: -0.95, z: 1.44, front: true },
    { x: 0.95, z: 1.44, front: true },
    { x: -0.95, z: -1.42, front: false },
    { x: 0.95, z: -1.42, front: false },
  ];
  const tireGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 22));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.25, 0.25, 0.27, 18));
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.44, 0.045));
  const discGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 16));
  discGeo.rotateZ(Math.PI / 2);
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.295, 10));
  hubGeo.rotateZ(Math.PI / 2);

  const steerPivots: THREE.Group[] = [];
  const spinGroups: THREE.Group[] = [];

  for (const w of wheelCoords) {
    const steerGroup = new THREE.Group();
    steerGroup.position.set(w.x, 0.36, w.z);
    if (w.front) steerPivots.push(steerGroup);

    const spinGroup = new THREE.Group();
    spinGroups.push(spinGroup);
    steerGroup.add(spinGroup);

    const tire = new THREE.Mesh(tireGeo, mats.rubber);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinGroup.add(tire);

    const disc = new THREE.Mesh(discGeo, trimDark);
    spinGroup.add(disc);

    const rim = new THREE.Mesh(rimGeo, mats.chrome);
    spinGroup.add(rim);

    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, mats.chrome);
      spoke.rotation.x = (s / 5) * Math.PI;
      spinGroup.add(spoke);
    }

    const hub = new THREE.Mesh(hubGeo, trimDark);
    spinGroup.add(hub);

    const caliper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.16, 0.09)), caliperMat);
    caliper.position.set(w.x > 0 ? -0.02 : 0.02, 0.12, w.z > 0 ? -0.14 : 0.14);
    steerGroup.add(caliper);

    group.add(steerGroup);
  }

  let currentLightLevel = 0;
  let isBraking = false;

  return {
    group,
    leftDoorPivot,
    rightDoorPivot,
    setPaintColor: (hex: string) => {
      paintMat.color.set(hex);
    },
    setLightLevel: (level: number) => {
      currentLightLevel = THREE.MathUtils.clamp(level, 0, 1);
      heroHeadlightMat.emissiveIntensity = 0.55 + currentLightLevel * 3.0;
      heroTaillightMat.emissiveIntensity = (isBraking ? 3.8 : 0.65) + currentLightLevel * 2.2;
      coneMat.opacity = currentLightLevel * 0.12;
    },
    setBraking: (braking: boolean) => {
      isBraking = braking;
      heroTaillightMat.emissiveIntensity = (isBraking ? 3.8 : 0.65) + currentLightLevel * 2.2;
    },
    setDoorOpen: (side: 'left' | 'right', openAmount: number) => {
      const a = THREE.MathUtils.clamp(openAmount, 0, 1) * 1.12; // ~64 deg max swing
      if (side === 'left') {
        leftDoorPivot.rotation.y = -a; // +X swings outward toward +X
      } else {
        rightDoorPivot.rotation.y = a; // -X swings outward toward -X
      }
    },
    setWheelKinematics: (steerAngle: number, spinDelta: number) => {
      for (const sp of steerPivots) {
        sp.rotation.y = steerAngle;
      }
      steeringPivot.rotation.z = steerAngle * 2.4;
      for (const sg of spinGroups) {
        sg.rotation.x += spinDelta;
      }
    },
    getSeatWorldPos: (out: THREE.Vector3) => {
      group.updateMatrixWorld(true);
      return seatAnchor.getWorldPosition(out);
    },
    getDoorEntryWorldPos: (side: 'left' | 'right', out: THREE.Vector3) => {
      group.updateMatrixWorld(true);
      return (side === 'left' ? leftEntryAnchor : rightEntryAnchor).getWorldPosition(out);
    },
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}
