import * as THREE from 'three';
import { SceneMaterials } from '../materials';
import { ProceduralTextureSet } from '../textures';

export interface StreetPropsResult {
  group: THREE.Group;
  lampHalos: THREE.Sprite[];
  treeCanopies: { mesh: THREE.Object3D; phase: number; baseRotZ: number }[];
  updateTrafficLights: (elapsed: number) => 'green' | 'yellow' | 'red';
  dispose: () => void;
}

export function buildStreetAndProps(
  tex: ProceduralTextureSet,
  mats: SceneMaterials
): StreetPropsResult {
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

  const lampHalos: THREE.Sprite[] = [];
  const treeCanopies: { mesh: THREE.Object3D; phase: number; baseRotZ: number }[] = [];

  // Broad base ground plane extending to horizon so no void ever shows
  const outerGround = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(340, 340)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.95 }))
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Asphalt roadway (x = -7.5 to +7.5, length = 260)
  const road = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(15.2, 260)), mats.asphalt);
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0;
  road.receiveShadow = true;
  group.add(road);

  // Center double yellow lane dividers
  for (const offset of [-0.16, 0.16]) {
    const line = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.11, 220)), mats.roadStripeYellow);
    line.rotation.x = -Math.PI / 2;
    line.position.set(offset, 0.014, 0);
    line.receiveShadow = true;
    group.add(line);
  }

  // Dashed lane separators at x = -3.7 and x = +3.7 (using InstancedMesh)
  const dashGeo = trackGeo(new THREE.PlaneGeometry(0.11, 3.0));
  const dashCount = 64;
  const dashInst = new THREE.InstancedMesh(dashGeo, mats.roadStripeWhite, dashCount);
  const dummy = new THREE.Object3D();
  let di = 0;
  for (const lx of [-3.7, 3.7]) {
    for (let z = -96; z <= 92; z += 6) {
      if (di >= dashCount) break;
      // Leave gap over crosswalks
      if (Math.abs(z - 18) < 3.6 || Math.abs(z + 18) < 3.6) continue;
      dummy.position.set(lx, 0.014, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashInst.setMatrixAt(di++, dummy.matrix);
    }
  }
  dashInst.count = di;
  dashInst.computeBoundingSphere();
  dashInst.receiveShadow = true;
  group.add(dashInst);

  // Zebra crosswalks at z = +18 and z = -18
  const zebraGeo = trackGeo(new THREE.PlaneGeometry(0.68, 3.2));
  const zebraInst = new THREE.InstancedMesh(zebraGeo, mats.roadStripeWhite, 22);
  let zi = 0;
  for (const cz of [-18, 18]) {
    for (let x = -6.2; x <= 6.2; x += 1.24) {
      if (zi >= 22) break;
      dummy.position.set(x, 0.016, cz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      zebraInst.setMatrixAt(zi++, dummy.matrix);
    }
  }
  zebraInst.count = zi;
  zebraInst.computeBoundingSphere();
  zebraInst.receiveShadow = true;
  group.add(zebraInst);

  // Sidewalks (raised y = 0.16) & curb blocks on both sides
  const sidewalkSnowMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f6,
    roughness: 0.92,
    transparent: true,
    opacity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  mats.snowCapMats.push(sidewalkSnowMat);

  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 0.16, 260)), mats.sidewalk);
    sw.position.set(side * 12.75, 0.08, 0);
    sw.receiveShadow = true;
    group.add(sw);

    const curb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.18, 260)), mats.curbStone);
    curb.position.set(side * 7.62, 0.09, 0);
    curb.receiveShadow = true;
    curb.castShadow = true;
    group.add(curb);

    // Subtle snow dusting strip when snowing
    const snowEdge = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.5, 210)), sidewalkSnowMat);
    snowEdge.rotation.x = -Math.PI / 2;
    snowEdge.position.set(side * 12.0, 0.17, 0);
    group.add(snowEdge);
  }

  // Manhole covers on asphalt
  const manholeGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.015, 16));
  for (const [mx, mz] of [
    [-1.4, 8.5],
    [1.6, -7.2],
    [-4.1, -26],
    [4.2, 31],
  ]) {
    const mh = new THREE.Mesh(manholeGeo, mats.castIron);
    mh.position.set(mx, 0.008, mz);
    mh.receiveShadow = true;
    group.add(mh);
  }

  // --- Ornate Cast-Iron Street Lamps ---
  function buildStreetLamp(x: number, z: number, facingRoad: 1 | -1): THREE.Group {
    const lamp = new THREE.Group();
    lamp.position.set(x, 0.16, z);

    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.3, 0.65, 10)), mats.castIron);
    plinth.position.y = 0.325;
    plinth.castShadow = true;
    lamp.add(plinth);

    const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.045, 8, 14)), mats.castIron);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.68;
    lamp.add(collar);

    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.12, 4.9, 10)), mats.castIron);
    pole.position.y = 3.1;
    pole.castShadow = true;
    lamp.add(pole);

    // Curved overhanging arm pointing toward roadway
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.075, 0.075)), mats.castIron);
    arm.position.set(facingRoad * 0.56, 5.45, 0);
    arm.castShadow = true;
    lamp.add(arm);

    const brace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 6)), mats.castIron);
    brace.position.set(facingRoad * 0.32, 5.18, 0);
    brace.rotation.z = facingRoad * -0.78;
    lamp.add(brace);

    // Lantern cap & glowing glass bulb
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.22, 8)), mats.castIron);
    cap.position.set(facingRoad * 1.05, 5.38, 0);
    lamp.add(cap);

    const bulb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 8)), mats.lampBulb);
    bulb.position.set(facingRoad * 1.05, 5.18, 0);
    lamp.add(bulb);

    // Soft additive halo sprite visible at dusk/night/fog
    const halo = new THREE.Sprite(mats.lampHaloMat);
    halo.position.set(facingRoad * 1.05, 5.16, 0);
    halo.scale.set(2.8, 2.8, 1);
    lampHalos.push(halo);
    lamp.add(halo);

    return lamp;
  }

  for (const lz of [-46, -24, -4, 14, 34, 54]) {
    group.add(buildStreetLamp(-8.2, lz, 1));
    group.add(buildStreetLamp(8.2, lz + 4, -1));
  }

  // --- Cycling Traffic Lights at Crosswalks ---
  const redMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b1111, emissive: 0xff2222, emissiveIntensity: 0 })
  );
  const yellowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b2f0e, emissive: 0xffbb22, emissiveIntensity: 0 })
  );
  const greenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0e331e, emissive: 0x22ee66, emissiveIntensity: 1.6 })
  );

  function buildTrafficSignal(x: number, z: number, facingRoad: 1 | -1): THREE.Group {
    const sig = new THREE.Group();
    sig.position.set(x, 0.16, z);

    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.35, 10)), mats.castIron);
    base.position.y = 0.175;
    sig.add(base);

    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 5.8, 10)), mats.castIron);
    mast.position.y = 2.9;
    mast.castShadow = true;
    sig.add(mast);

    const boom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.13, 0.13)), mats.castIron);
    boom.position.set(facingRoad * 1.9, 5.65, 0);
    boom.castShadow = true;
    sig.add(boom);

    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 1.15, 0.36)), mats.castIron);
    housing.position.set(facingRoad * 3.1, 5.45, 0);
    housing.castShadow = true;
    sig.add(housing);

    const lensGeo = trackGeo(new THREE.SphereGeometry(0.11, 10, 10));
    const lensSide = z > 0 ? -0.17 : 0.17;
    const redLens = new THREE.Mesh(lensGeo, redMat);
    redLens.position.set(facingRoad * 3.1, 5.82, lensSide);
    const yelLens = new THREE.Mesh(lensGeo, yellowMat);
    yelLens.position.set(facingRoad * 3.1, 5.45, lensSide);
    const grnLens = new THREE.Mesh(lensGeo, greenMat);
    grnLens.position.set(facingRoad * 3.1, 5.08, lensSide);
    sig.add(redLens, yelLens, grnLens);

    return sig;
  }

  group.add(buildTrafficSignal(-8.1, 19.6, 1));
  group.add(buildTrafficSignal(8.1, -19.6, -1));

  // --- Multi-Part Branching Street Trees ---
  const barkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.92 }));
  const leafColors = [0x3c6334, 0x4b7439, 0x5c7c3a, 0x355832];

  function buildTree(x: number, z: number, scale: number, seed: number): THREE.Group {
    const t = new THREE.Group();
    t.position.set(x, 0.16, z);

    // Cast-iron tree grate flush with sidewalk
    const grate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.04, 1.8)), mats.castIron);
    grate.position.y = 0.02;
    grate.receiveShadow = true;
    t.add(grate);

    const soil = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.3, 0.06, 1.3)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x2c2218, roughness: 0.98 }))
    );
    soil.position.y = 0.02;
    t.add(soil);

    // Tapered trunk
    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14 * scale, 0.24 * scale, 2.7 * scale, 8)),
      barkMat
    );
    trunk.position.y = 1.35 * scale;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    t.add(trunk);

    // Canopy cluster group for gentle wind sway
    const canopy = new THREE.Group();
    canopy.position.y = 2.6 * scale;

    // 3 main ascending branches
    const branchAngles = [0.2, 2.3, 4.4];
    for (let i = 0; i < 3; i++) {
      const ang = branchAngles[i] + seed * 0.3;
      const br = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.05 * scale, 0.1 * scale, 1.5 * scale, 6)),
        barkMat
      );
      br.position.set(Math.cos(ang) * 0.4 * scale, 0.55 * scale, Math.sin(ang) * 0.4 * scale);
      br.rotation.z = -Math.cos(ang) * 0.55;
      br.rotation.x = Math.sin(ang) * 0.55;
      br.castShadow = true;
      canopy.add(br);
    }

    // Layered multi-cluster foliage crown
    const clusterDefs: [number, number, number, number][] = [
      [0, 1.65, 0, 1.25],
      [0.75, 1.15, 0.45, 0.92],
      [-0.72, 1.22, 0.48, 0.88],
      [0.15, 1.1, -0.78, 0.95],
      [-0.5, 1.55, -0.45, 0.85],
      [0.52, 1.72, -0.25, 0.78],
    ];
    clusterDefs.forEach(([cx, cy, cz, r], i) => {
      const lm = trackMat(
        new THREE.MeshStandardMaterial({
          color: leafColors[(i + Math.floor(seed)) % leafColors.length],
          roughness: 0.85,
          metalness: 0.02,
        })
      );
      const puff = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(r * scale, 1)), lm);
      puff.position.set(cx * scale, cy * scale, cz * scale);
      puff.scale.set(1.06, 0.88, 1.02);
      puff.castShadow = true;
      puff.receiveShadow = true;
      canopy.add(puff);
    });

    t.add(canopy);
    treeCanopies.push({ mesh: canopy, phase: seed * 1.7, baseRotZ: 0 });
    return t;
  }

  const treeSpots: [number, number, number, number][] = [
    [-9.1, -11.5, 1.05, 1],
    [-9.1, 10.6, 0.96, 2],
    [-9.1, 27.5, 1.08, 3],
    [-9.1, -29.0, 1.0, 4],
    [9.1, -6.5, 1.04, 5],
    [9.1, 12.2, 0.98, 6],
    [9.1, -25.0, 1.1, 7],
    [9.1, 31.0, 0.95, 8],
  ];
  for (const [tx, tz, ts, seed] of treeSpots) {
    group.add(buildTree(tx, tz, ts, seed));
  }

  // --- Sidewalk Benches, Bollards, Trash Bins & Fire Hydrant ---
  function buildBench(x: number, z: number, rotY: number): THREE.Group {
    const b = new THREE.Group();
    b.position.set(x, 0.16, z);
    b.rotation.y = rotY;
    for (const sx of [-0.72, 0.72]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.44, 0.48)), mats.castIron);
      leg.position.set(sx, 0.22, 0);
      leg.castShadow = true;
      b.add(leg);
      const backLeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.46, 0.08)), mats.castIron);
      backLeg.position.set(sx, 0.65, -0.22);
      backLeg.rotation.x = -0.18;
      b.add(backLeg);
    }
    for (let i = 0; i < 3; i++) {
      const slat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.05, 0.13)), mats.warmWood);
      slat.position.set(0, 0.46, -0.16 + i * 0.16);
      slat.castShadow = true;
      b.add(slat);
    }
    for (let i = 0; i < 2; i++) {
      const bslat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.14, 0.045)), mats.warmWood);
      bslat.position.set(0, 0.64 + i * 0.18, -0.24 - i * 0.03);
      bslat.rotation.x = -0.18;
      bslat.castShadow = true;
      b.add(bslat);
    }
    return b;
  }

  group.add(buildBench(10.5, 4.5, -Math.PI / 2));
  group.add(buildBench(10.5, -15.5, -Math.PI / 2));
  group.add(buildBench(-10.2, 23.0, Math.PI / 2));

  // Decorative cast-iron bollards along west curb (InstancedMesh)
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.105, 0.86, 10));
  const bollardPositions: [number, number][] = [
    [-8.1, -7.8],
    [-8.1, -5.0],
    [-8.1, 7.6],
    [-8.1, 16.5],
    [-8.1, 20.0],
    [8.1, -16.5],
    [8.1, 16.5],
    [8.1, 20.0],
  ];
  const bollardInst = new THREE.InstancedMesh(bollardGeo, mats.castIron, bollardPositions.length);
  bollardPositions.forEach(([bx, bz], i) => {
    dummy.position.set(bx, 0.59, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
  });
  bollardInst.castShadow = true;
  bollardInst.receiveShadow = true;
  bollardInst.computeBoundingSphere();
  group.add(bollardInst);

  // Fire hydrant near corner
  const hydrant = new THREE.Group();
  hydrant.position.set(-8.15, 0.16, 15.0);
  const hydMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa62626, roughness: 0.42, metalness: 0.25 }));
  const hBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.17, 0.68, 12)), hydMat);
  hBody.position.y = 0.34;
  hBody.castShadow = true;
  hydrant.add(hBody);
  const hCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 10, 8)), hydMat);
  hCap.position.y = 0.68;
  hydrant.add(hCap);
  const hNoz = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 8)), mats.chrome);
  hNoz.rotation.z = Math.PI / 2;
  hNoz.position.y = 0.48;
  hydrant.add(hNoz);
  group.add(hydrant);

  // Trash bins
  for (const [bx, bz] of [
    [-8.35, 9.0],
    [8.35, -3.5],
    [8.35, 14.5],
  ]) {
    const bin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.78, 12)), mats.castIron);
    bin.position.set(bx, 0.55, bz);
    bin.castShadow = true;
    group.add(bin);
    const lid = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.03, 6, 14)), mats.brushedBrass);
    lid.rotation.x = Math.PI / 2;
    lid.position.set(bx, 0.94, bz);
    group.add(lid);
  }

  // --- Glass Metro Bus Shelter (East sidewalk) ---
  const shelter = new THREE.Group();
  shelter.position.set(9.35, 0.16, 25.5);
  for (const pz of [-2.1, 2.1]) {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 2.65, 0.11)), mats.castIron);
    post.position.set(0.55, 1.325, pz);
    post.castShadow = true;
    shelter.add(post);
  }
  const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.1, 4.7)), mats.castIron);
  roof.position.set(0, 2.68, 0);
  roof.castShadow = true;
  shelter.add(roof);

  const backPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 2.2, 4.2)), mats.windowGlass);
  backPanel.position.set(0.55, 1.3, 0);
  shelter.add(backPanel);

  const mapFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.1, 1.55, 1.05)),
    mats.castIron
  );
  mapFrame.position.set(0.45, 1.35, -1.65);
  shelter.add(mapFrame);
  const mapPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.92, 1.4)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.busMapTexture,
        emissive: 0xffffff,
        emissiveMap: tex.busMapTexture,
        emissiveIntensity: 0.25,
        roughness: 0.35,
      })
    )
  );
  mapPlane.rotation.y = -Math.PI / 2;
  mapPlane.position.set(0.39, 1.35, -1.65);
  shelter.add(mapPlane);

  const shelterBench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.08, 2.2)), mats.warmWood);
  shelterBench.position.set(0.18, 0.5, 0.4);
  shelterBench.castShadow = true;
  shelter.add(shelterBench);
  group.add(shelter);

  // --- Traffic light cycle controller (18s full cycle) ---
  let lastPhase: 'green' | 'yellow' | 'red' = 'green';
  const updateTrafficLights = (elapsed: number): 'green' | 'yellow' | 'red' => {
    const t = elapsed % 18;
    const phase: 'green' | 'yellow' | 'red' = t < 9 ? 'green' : t < 11.5 ? 'yellow' : 'red';
    if (phase !== lastPhase) {
      lastPhase = phase;
      redMat.emissiveIntensity = phase === 'red' ? 2.2 : 0.0;
      yellowMat.emissiveIntensity = phase === 'yellow' ? 2.0 : 0.0;
      greenMat.emissiveIntensity = phase === 'green' ? 1.8 : 0.0;
    }
    return phase;
  };

  return {
    group,
    lampHalos,
    treeCanopies,
    updateTrafficLights,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}
