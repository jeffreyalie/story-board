import * as THREE from 'three';
import { SceneMaterials } from '../materials';
import { ProceduralTextureSet } from '../textures';

export interface BuildingsResult {
  group: THREE.Group;
  stringLights: THREE.MeshStandardMaterial;
  dispose: () => void;
}

interface BuildingSpec {
  x: number;
  z: number;
  width: number; // along X (depth away from street)
  length: number; // along Z (street frontage)
  height: number;
  facing: 1 | -1; // +1 faces +X (west side), -1 faces -X (east side)
  facadeKey: keyof ProceduralTextureSet['buildingFacades'];
  groundHeight?: number;
  baseColor?: number;
  signKey?: string;
  awningMap?: THREE.CanvasTexture;
  interiorMat?: 'cafe' | 'warm' | 'cool';
  hasBalconies?: boolean;
  hasRooftopTower?: boolean;
  isCafeHero?: boolean;
  isFlorist?: boolean;
}

export function buildMetropolitanBuildings(
  tex: ProceduralTextureSet,
  mats: SceneMaterials
): BuildingsResult {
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

  const stringLights = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: 0xffb857,
      emissiveIntensity: 0.6,
      roughness: 0.25,
    })
  );

  // Shared snow cap material for roof edges
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xedf2f7,
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 0,
  });
  mats.snowCapMats.push(snowRoofMat);

  function addRoofSnowCap(parent: THREE.Group, w: number, l: number, y: number) {
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.3, 0.14, l - 0.3)), snowRoofMat);
    cap.position.y = y;
    cap.receiveShadow = true;
    parent.add(cap);
  }

  function makeFacadeMaterial(key: keyof ProceduralTextureSet['buildingFacades'], repeatX = 1, repeatY = 1) {
    const f = tex.buildingFacades[key];
    const map = f.map;
    const emissive = f.emissive;
    const bump = f.bump;

    // Clone only when repeats differ so base textures stay reusable
    const needClone = repeatX !== 1 || repeatY !== 1;
    const mMap = needClone ? map.clone() : map;
    const mEmis = needClone ? emissive.clone() : emissive;
    const mBump = needClone ? bump.clone() : bump;
    if (needClone) {
      mMap.repeat.set(repeatX, repeatY);
      mEmis.repeat.set(repeatX, repeatY);
      mBump.repeat.set(repeatX, repeatY);
      mMap.needsUpdate = true;
      mEmis.needsUpdate = true;
      mBump.needsUpdate = true;
    }

    const mat = new THREE.MeshStandardMaterial({
      map: mMap,
      bumpMap: mBump,
      bumpScale: key === 'curtain' ? 0.06 : 0.05,
      emissive: 0xffffff,
      emissiveMap: mEmis,
      emissiveIntensity: 0.18,
      roughness: key === 'curtain' ? 0.25 : 0.78,
      metalness: key === 'curtain' ? 0.55 : 0.06,
    });
    mats.buildingWindowMats.push(mat);
    return mat;
  }

  function buildBistroSet(x: number, z: number, facing: 1 | -1): THREE.Group {
    const set = new THREE.Group();
    set.position.set(x, 0.16, z);

    // Table pedestal base
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 14)), mats.castIron);
    base.position.y = 0.02;
    base.castShadow = true;
    set.add(base);

    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.042, 0.7, 10)), mats.castIron);
    pole.position.y = 0.37;
    pole.castShadow = true;
    set.add(pole);

    // Marble tabletop + brass rim
    const top = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.035, 20)), mats.marble);
    top.position.y = 0.74;
    top.castShadow = true;
    top.receiveShadow = true;
    set.add(top);

    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.42, 0.018, 8, 24)), mats.brushedBrass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.74;
    set.add(rim);

    // Little coffee cup & saucer on table
    const cupMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.25 }));
    const saucer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.06, 0.012, 12)), cupMat);
    saucer.position.set(0.11, 0.764, 0.08);
    set.add(saucer);
    const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.032, 0.068, 12)), cupMat);
    cup.position.set(0.11, 0.8, 0.08);
    set.add(cup);

    // Small vase with flower accent
    const vase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.042, 0.1, 10)), mats.brushedBrass);
    vase.position.set(-0.08, 0.81, -0.05);
    set.add(vase);
    const bloom = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.045, 0)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xc84b5b, roughness: 0.75 }))
    );
    bloom.position.set(-0.08, 0.88, -0.05);
    set.add(bloom);

    // Two bistro chairs flanking along Z
    for (const side of [-1, 1]) {
      const chair = new THREE.Group();
      chair.position.set(0, 0, side * 0.68);
      chair.rotation.y = side === -1 ? 0.12 * facing : Math.PI - 0.14 * facing;

      const seat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.21, 0.2, 0.035, 14)), mats.warmWood);
      seat.position.y = 0.45;
      seat.castShadow = true;
      chair.add(seat);

      for (const lx of [-0.13, 0.13]) {
        for (const lz of [-0.13, 0.13]) {
          const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.012, 0.45, 6)), mats.castIron);
          leg.position.set(lx, 0.225, lz);
          leg.castShadow = true;
          chair.add(leg);
        }
      }

      // Curved backrest arch
      const backLeft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 6)), mats.castIron);
      backLeft.position.set(-0.15, 0.64, -0.15);
      chair.add(backLeft);
      const backRight = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 6)), mats.castIron);
      backRight.position.set(0.15, 0.64, -0.15);
      chair.add(backRight);
      const backRest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.09, 0.03)), mats.warmWood);
      backRest.position.set(0, 0.78, -0.155);
      backRest.castShadow = true;
      chair.add(backRest);

      set.add(chair);
    }

    return set;
  }

  function buildBuilding(spec: BuildingSpec): THREE.Group {
    const b = new THREE.Group();
    const groundH = spec.groundHeight ?? 4.6;
    const upperH = Math.max(4, spec.height - groundH);
    const repeatZ = Math.max(1, Math.round(spec.length / 9));
    const repeatY = Math.max(1, Math.round(upperH / 9.5));

    // Anchor group at bottom center of frontage face (`x = street edge`, `y = 0`)
    b.position.set(spec.x, 0, spec.z);

    const depthSign = -spec.facing; // pushes mass back away from street
    const centerX = depthSign * (spec.width / 2);

    // 1. Ground-floor storefront base block (solid for background shops, hollow open room for hero Café Lumière)
    const baseColor = spec.baseColor ?? 0x26292e;
    const baseMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.68,
        metalness: 0.14,
      })
    );
    if (spec.isCafeHero) {
      // Hollow exterior shell wraps behind/around the Café Lumière interior room
      const shellThick = 0.55;
      const backShell = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(shellThick, groundH, spec.length)),
        baseMat
      );
      backShell.position.set(depthSign * (spec.width - shellThick / 2), groundH / 2, 0);
      backShell.castShadow = true;
      backShell.receiveShadow = true;
      b.add(backShell);

      for (const side of [-1, 1]) {
        const sideShell = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(spec.width, groundH, 0.12)),
          baseMat
        );
        sideShell.position.set(centerX, groundH / 2, side * (spec.length / 2 - 0.06));
        sideShell.castShadow = true;
        sideShell.receiveShadow = true;
        b.add(sideShell);
      }

      // Upper header spandrel above storefront windows & doorway transom
      const headerH = groundH - 3.35;
      const headerBeam = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.45, headerH, spec.length)),
        baseMat
      );
      headerBeam.position.set(-0.18, 3.35 + headerH / 2, 0);
      headerBeam.castShadow = true;
      headerBeam.receiveShadow = true;
      b.add(headerBeam);
    } else {
      const groundBody = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(spec.width, groundH, spec.length)),
        baseMat
      );
      groundBody.position.set(centerX, groundH / 2, 0);
      groundBody.castShadow = true;
      groundBody.receiveShadow = true;
      b.add(groundBody);
    }

    // 2. Upper facade volume with procedural emissive windows
    const upperMat = makeFacadeMaterial(spec.facadeKey, repeatZ, repeatY);
    const upperBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.width + 0.1, upperH, spec.length + 0.08)),
      upperMat
    );
    upperBody.position.set(centerX, groundH + upperH / 2, 0);
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    b.add(upperBody);

    // 3. Stone cornice band between ground & upper floors
    const corniceMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.facadeKey === 'curtain' ? 0x252b34 : 0xd5ccc0,
        roughness: 0.72,
        metalness: spec.facadeKey === 'curtain' ? 0.55 : 0.05,
      })
    );
    const midCornice = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.width + 0.6, 0.42, spec.length + 0.3)),
      corniceMat
    );
    midCornice.position.set(centerX + spec.facing * 0.12, groundH + 0.12, 0);
    midCornice.castShadow = true;
    midCornice.receiveShadow = true;
    b.add(midCornice);

    // 4. Rooftop parapet & cornice overhang
    const topCornice = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.width + 0.9, 0.65, spec.length + 0.6)),
      corniceMat
    );
    topCornice.position.set(centerX + spec.facing * 0.18, spec.height + 0.1, 0);
    topCornice.castShadow = true;
    topCornice.receiveShadow = true;
    b.add(topCornice);

    const parapet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spec.width + 0.25, 0.95, spec.length + 0.25)),
      baseMat
    );
    parapet.position.set(centerX, spec.height + 0.75, 0);
    parapet.castShadow = true;
    b.add(parapet);

    addRoofSnowCap(b, spec.width, spec.length, spec.height + 1.24);

    // Optional rooftop mechanical penthouse / water tower silhouette
    if (spec.hasRooftopTower) {
      const pent = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(spec.width * 0.45, 2.8, spec.length * 0.38)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x3f434a, roughness: 0.78 }))
      );
      pent.position.set(centerX - spec.facing * 1.1, spec.height + 1.8, -spec.length * 0.14);
      pent.castShadow = true;
      b.add(pent);

      const hvac = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.2, 1.3, 1.9)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x71767d, roughness: 0.55, metalness: 0.45 }))
      );
      hvac.position.set(centerX, spec.height + 1.2, spec.length * 0.22);
      hvac.castShadow = true;
      b.add(hvac);
    }

    // 5. Recessed storefront display windows & warm interior glow
    const faceX = spec.facing * 0.08;
    const interiorMat =
      spec.interiorMat === 'cafe'
        ? mats.cafeInteriorGlow
        : spec.interiorMat === 'cool'
        ? mats.shopInteriorCool
        : mats.shopInteriorWarm;

    if (spec.isCafeHero) {
      // Crystal-clear transparent front display windows flanking the central doorway opening (z in [-0.72, +0.72])
      const winConfigs = [
        { z: -5.68, w: 3.1 },
        { z: -2.42, w: 3.05 },
        { z: 2.42, w: 3.05 },
        { z: 5.68, w: 3.1 },
      ];
      const glassBottom = 0.72;
      const glassTop = 3.36;
      const glassH = glassTop - glassBottom;

      for (const wc of winConfigs) {
        // Transparent see-through glass pane
        const glassPane = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(wc.w, glassH)),
          mats.cafeClearGlass
        );
        glassPane.position.set(0.02, glassBottom + glassH / 2, wc.z);
        glassPane.rotation.y = Math.PI / 2;
        glassPane.renderOrder = 3;
        b.add(glassPane);

        // Low solid knee-wall / sill kickplate
        const sill = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32, glassBottom, wc.w + 0.14)),
          baseMat
        );
        sill.position.set(0, glassBottom / 2, wc.z);
        sill.castShadow = true;
        sill.receiveShadow = true;
        b.add(sill);

        const sillCap = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.38, 0.06, wc.w + 0.18)),
          mats.darkBronze
        );
        sillCap.position.set(0.02, glassBottom, wc.z);
        b.add(sillCap);

        // Subtle horizontal mid-window brass divider rail for authentic Parisian framing
        const thinBar = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.05, 0.04, wc.w)),
          mats.brushedBrass
        );
        thinBar.position.set(0.04, 2.66, wc.z);
        b.add(thinBar);
      }

      // Vertical dark bronze pilasters framing corners, window bays, and doorway opening
      const pilasterZs = [-7.42, -4.04, -0.82, 0.82, 4.04, 7.42];
      for (const pz of pilasterZs) {
        const pilaster = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.34, groundH - 0.1, 0.24)),
          mats.darkBronze
        );
        pilaster.position.set(0.04, groundH / 2, pz);
        pilaster.castShadow = true;
        b.add(pilaster);
      }
    } else {
      const bayCount = Math.max(2, Math.round(spec.length / 4.2));
      const baySpan = (spec.length - 1.4) / bayCount;
      for (let i = 0; i < bayCount; i++) {
        const bz = -spec.length / 2 + 0.7 + (i + 0.5) * baySpan;
        const bw = baySpan - 0.55;
        const bh = groundH - 1.55;

        // Glowing interior backdrop plane
        const backGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, bh, bw)), interiorMat);
        backGlow.position.set(faceX - spec.facing * 0.05, 0.72 + bh / 2, bz);
        b.add(backGlow);

        // Glass window pane in front
        const glassPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(bw, bh)), mats.windowGlass);
        glassPane.position.set(faceX + spec.facing * 0.12, 0.72 + bh / 2, bz);
        glassPane.rotation.y = spec.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
        b.add(glassPane);

        // Vertical bronze/iron mullions
        const pilaster = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32, groundH - 0.1, 0.28)),
          mats.darkBronze
        );
        pilaster.position.set(faceX + spec.facing * 0.06, groundH / 2, bz - baySpan / 2);
        pilaster.castShadow = true;
        b.add(pilaster);

        // Lower sill kickplate
        const sill = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.3, 0.62, bw + 0.1)),
          mats.darkBronze
        );
        sill.position.set(faceX + spec.facing * 0.08, 0.42, bz);
        b.add(sill);
      }

      // End pilaster
      const endPilaster = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, groundH - 0.1, 0.3)),
        mats.darkBronze
      );
      endPilaster.position.set(faceX + spec.facing * 0.06, groundH / 2, spec.length / 2 - 0.7);
      b.add(endPilaster);
    }

    // 6. Storefront signboard with crisp procedural typography
    if (spec.signKey && tex.signs[spec.signKey]) {
      const signW = Math.min(spec.length - 1.2, 8.2);
      const signH = signW * 0.24;
      const signBox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, signH + 0.18, signW + 0.22)),
        mats.darkBronze
      );
      signBox.position.set(faceX + spec.facing * 0.2, groundH - 0.72, 0);
      signBox.castShadow = true;
      b.add(signBox);

      const signMat = new THREE.MeshStandardMaterial({
        map: tex.signs[spec.signKey],
        emissive: 0xffffff,
        emissiveMap: tex.signs[spec.signKey],
        emissiveIntensity: 0.25,
        roughness: 0.35,
        metalness: 0.1,
      });
      mats.signEmissiveMats.push(signMat);

      const signFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(signW, signH)), signMat);
      signFace.position.set(faceX + spec.facing * 0.33, groundH - 0.72, 0);
      signFace.rotation.y = spec.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
      b.add(signFace);
    }

    // 7. Striped canvas awning + brass support brackets
    if (spec.awningMap) {
      const awningLen = spec.length - 0.9;
      const awningDepth = spec.isCafeHero ? 2.45 : 1.7;
      const awningMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: spec.awningMap,
          roughness: 0.85,
          metalness: 0.02,
          side: THREE.DoubleSide,
        })
      );

      const slopeGeo = trackGeo(new THREE.BoxGeometry(awningDepth, 0.07, awningLen));
      const slope = new THREE.Mesh(slopeGeo, awningMat);
      const slopeY = spec.isCafeHero ? groundH - 1.16 : groundH - 1.48;
      slope.position.set(faceX + spec.facing * (awningDepth * 0.46), slopeY, 0);
      slope.rotation.z = spec.facing * -0.28;
      slope.castShadow = true;
      slope.receiveShadow = true;
      b.add(slope);

      // Front valance flap
      const valance = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, 0.26, awningLen)),
        awningMat
      );
      valance.position.set(faceX + spec.facing * (awningDepth * 0.9), spec.isCafeHero ? groundH - 1.62 : groundH - 2.02, 0);
      b.add(valance);

      // Brass support arms
      for (const side of [-1, 0, 1]) {
        const arm = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.022, 0.022, awningDepth * 0.92, 6)),
          mats.brushedBrass
        );
        arm.rotation.z = Math.PI / 2;
        arm.position.set(faceX + spec.facing * (awningDepth * 0.45), spec.isCafeHero ? groundH - 1.42 : groundH - 1.74, side * (awningLen * 0.44));
        b.add(arm);
      }

      // Warm hanging string lights beneath the hero café awning
      if (spec.isCafeHero) {
        const bulbGeo = trackGeo(new THREE.SphereGeometry(0.055, 8, 8));
        const count = 14;
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          const lz = -awningLen / 2 + 0.5 + t * (awningLen - 1);
          const sag = Math.sin(t * Math.PI * 3) * 0.08;
          const bulb = new THREE.Mesh(bulbGeo, stringLights);
          bulb.position.set(faceX + spec.facing * (awningDepth * 0.85), groundH - 1.78 - Math.abs(sag), lz);
          b.add(bulb);
        }

        // Wall sconces beside doorway
        for (const sz of [-3.6, 3.6]) {
          const bracket = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.12)),
            mats.brushedBrass
          );
          bracket.position.set(faceX + spec.facing * 0.18, 2.8, sz);
          b.add(bracket);
          const sconce = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), stringLights);
          sconce.position.set(faceX + spec.facing * 0.28, 2.94, sz);
          b.add(sconce);
        }
      }
    }

    // 8. Wrought-iron Juliet balconies on upper floors
    if (spec.hasBalconies) {
      const floors = Math.floor(upperH / 3.8);
      for (let f = 0; f < Math.min(floors, 3); f++) {
        const by = groundH + 2.2 + f * 3.8;
        const bCount = Math.max(2, Math.floor(spec.length / 4.2));
        for (let i = 0; i < bCount; i++) {
          const bz = -spec.length / 2 + (i + 0.5) * (spec.length / bCount);
          const slab = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.68, 0.14, 1.9)),
            corniceMat
          );
          slab.position.set(faceX + spec.facing * 0.36, by, bz);
          slab.castShadow = true;
          b.add(slab);

          const rail = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.05, 0.05, 1.92)),
            mats.castIron
          );
          rail.position.set(faceX + spec.facing * 0.66, by + 0.85, bz);
          b.add(rail);

          for (let bar = -4; bar <= 4; bar++) {
            const p = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.03, 0.8, 0.03)),
              mats.castIron
            );
            p.position.set(faceX + spec.facing * 0.66, by + 0.45, bz + bar * 0.21);
            b.add(p);
          }
        }
      }
    }

    // 9. Florist colorful outdoor flower buckets
    if (spec.isFlorist) {
      const flowerColors = [0xd65f7a, 0xe8b94a, 0xe6e0f0, 0xd46a43];
      for (let i = 0; i < 4; i++) {
        const bucket = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.22, 0.16, 0.42, 10)),
          mats.castIron
        );
        bucket.position.set(faceX + spec.facing * 0.85, 0.37, -3 + i * 1.9);
        bucket.castShadow = true;
        b.add(bucket);
        const bouquet = new THREE.Mesh(
          trackGeo(new THREE.DodecahedronGeometry(0.26, 0)),
          trackMat(new THREE.MeshStandardMaterial({ color: flowerColors[i], roughness: 0.82 }))
        );
        bouquet.position.set(faceX + spec.facing * 0.85, 0.72, -3 + i * 1.9);
        b.add(bouquet);
      }
    }

    return b;
  }

  // --- West side of the avenue (hero side, facing +X toward the road) ---
  const westSpecs: BuildingSpec[] = [
    {
      x: -14.8,
      z: 1.0,
      width: 12,
      length: 15.5,
      height: 19.5,
      facing: 1,
      facadeKey: 'limestone',
      baseColor: 0x1d2b24,
      signKey: 'cafe',
      awningMap: tex.cafeAwningMap,
      interiorMat: 'cafe',
      hasBalconies: true,
      hasRooftopTower: true,
      isCafeHero: true,
    },
    {
      x: -14.8,
      z: 16.5,
      width: 12,
      length: 14.5,
      height: 22.0,
      facing: 1,
      facadeKey: 'brick',
      baseColor: 0x1c2533,
      signKey: 'books',
      awningMap: tex.bookAwningMap,
      interiorMat: 'warm',
      hasBalconies: true,
    },
    {
      x: -14.8,
      z: -14.5,
      width: 13,
      length: 14.5,
      height: 28.0,
      facing: 1,
      facadeKey: 'curtain',
      baseColor: 0x1e2228,
      signKey: 'atelier',
      interiorMat: 'cool',
      hasRooftopTower: true,
    },
    {
      x: -15.0,
      z: 31.5,
      width: 12,
      length: 14.5,
      height: 17.5,
      facing: 1,
      facadeKey: 'deco',
      baseColor: 0x3a2a21,
      signKey: 'bakery',
      awningMap: tex.gelatoAwningMap,
      interiorMat: 'warm',
    },
    {
      x: -15.0,
      z: -30.0,
      width: 13,
      length: 15.5,
      height: 25.0,
      facing: 1,
      facadeKey: 'slate',
      baseColor: 0x263428,
      signKey: 'florist',
      interiorMat: 'warm',
      isFlorist: true,
    },
    {
      x: -15.2,
      z: 48.0,
      width: 14,
      length: 18.0,
      height: 31.0,
      facing: 1,
      facadeKey: 'curtain',
      baseColor: 0x1c2129,
      interiorMat: 'cool',
      hasRooftopTower: true,
    },
    {
      x: -15.2,
      z: -48.0,
      width: 14,
      length: 19.0,
      height: 34.0,
      facing: 1,
      facadeKey: 'deco',
      baseColor: 0x2b2d32,
      interiorMat: 'warm',
      hasRooftopTower: true,
    },
    {
      x: -15.5,
      z: 67.0,
      width: 14,
      length: 19.0,
      height: 26.0,
      facing: 1,
      facadeKey: 'limestone',
      baseColor: 0x282b30,
      interiorMat: 'warm',
    },
    {
      x: -15.5,
      z: -68.0,
      width: 14,
      length: 19.0,
      height: 38.0,
      facing: 1,
      facadeKey: 'slate',
      baseColor: 0x1e2228,
      interiorMat: 'cool',
    },
  ];

  // --- East side of the avenue (facing -X) ---
  const eastSpecs: BuildingSpec[] = [
    {
      x: 14.8,
      z: 3.5,
      width: 12,
      length: 15.0,
      height: 21.0,
      facing: -1,
      facadeKey: 'deco',
      baseColor: 0x451f26,
      signKey: 'gelato',
      awningMap: tex.gelatoAwningMap,
      interiorMat: 'warm',
      hasBalconies: true,
    },
    {
      x: 14.8,
      z: -12.0,
      width: 13,
      length: 15.0,
      height: 24.5,
      facing: -1,
      facadeKey: 'brick',
      baseColor: 0x1d1e22,
      signKey: 'groove',
      interiorMat: 'warm',
      hasRooftopTower: true,
    },
    {
      x: 14.8,
      z: 19.0,
      width: 13,
      length: 15.0,
      height: 29.0,
      facing: -1,
      facadeKey: 'curtain',
      baseColor: 0x1f302b,
      signKey: 'mercato',
      awningMap: tex.cafeAwningMap,
      interiorMat: 'cool',
      hasRooftopTower: true,
    },
    {
      x: 15.0,
      z: -28.0,
      width: 13,
      length: 16.0,
      height: 33.0,
      facing: -1,
      facadeKey: 'limestone',
      baseColor: 0x262930,
      interiorMat: 'warm',
      hasBalconies: true,
    },
    {
      x: 15.0,
      z: 36.0,
      width: 13,
      length: 18.0,
      height: 22.0,
      facing: -1,
      facadeKey: 'slate',
      baseColor: 0x22262d,
      interiorMat: 'cool',
    },
    {
      x: 15.2,
      z: -47.0,
      width: 14,
      length: 20.0,
      height: 39.0,
      facing: -1,
      facadeKey: 'curtain',
      baseColor: 0x19202a,
      interiorMat: 'cool',
      hasRooftopTower: true,
    },
    {
      x: 15.2,
      z: 55.0,
      width: 14,
      length: 19.0,
      height: 32.0,
      facing: -1,
      facadeKey: 'deco',
      baseColor: 0x2b2926,
      interiorMat: 'warm',
    },
    {
      x: 15.5,
      z: -68.0,
      width: 14,
      length: 20.0,
      height: 28.0,
      facing: -1,
      facadeKey: 'brick',
      baseColor: 0x262220,
      interiorMat: 'warm',
    },
  ];

  for (const s of [...westSpecs, ...eastSpecs]) {
    group.add(buildBuilding(s));
  }

  // --- Café Lumière Outdoor Sidewalk Terrace (leaves wide open walkway at z = 1.0 to café door) ---
  const bistroCoords = [
    [-12.2, -4.4],
    [-12.2, -1.7],
    [-12.2, 3.8],
    [-12.2, 6.6],
  ];
  for (const [bx, bz] of bistroCoords) {
    group.add(buildBistroSet(bx, bz, 1));
  }

  // Planter barrier boxes with boxwood shrubs along terrace edge
  const shrubMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2e4e34, roughness: 0.88 }));
  for (const pz of [-5.2, 8.6]) {
    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.56, 2.2)), mats.darkWood);
    box.position.set(-10.8, 0.44, pz);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    const brassTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.78, 0.05, 2.24)), mats.brushedBrass);
    brassTrim.position.set(-10.8, 0.72, pz);
    group.add(brassTrim);

    for (let s = -1; s <= 1; s++) {
      const shrub = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.36, 1)), shrubMat);
      shrub.scale.set(0.95, 0.88, 1.0);
      shrub.position.set(-10.8, 0.96, pz + s * 0.62);
      shrub.castShadow = true;
      group.add(shrub);
    }
  }

  // Chalk A-Frame menu board in front of Café Lumière
  const menuGroup = new THREE.Group();
  menuGroup.position.set(-10.2, 0.16, 4.9);
  menuGroup.rotation.y = 0.52;
  const frameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2e2118, roughness: 0.65 }));
  const boardFaceMat = trackMat(new THREE.MeshStandardMaterial({ map: tex.cafeMenuMap, roughness: 0.75 }));
  for (const side of [-1, 1]) {
    const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.96, 0.04)), frameMat);
    board.position.set(0, 0.48, side * 0.14);
    board.rotation.x = side * -0.22;
    board.castShadow = true;
    menuGroup.add(board);

    const face = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.54, 0.86)), boardFaceMat);
    face.position.set(0, 0.48, side * 0.165);
    face.rotation.x = side * -0.22;
    if (side === -1) face.rotation.y = Math.PI;
    menuGroup.add(face);
  }
  group.add(menuGroup);

  // --- Distant Horizon Skyline Silhouette (prevents void edges down the avenue) ---
  const skylinePositions: [number, number, number, number, number][] = [
    [-22, -108, 22, 52, 18],
    [-4, -122, 18, 66, 20],
    [16, -112, 22, 48, 18],
    [34, -102, 24, 58, 20],
    [-42, -96, 24, 44, 20],
    [-20, 108, 22, 46, 18],
    [2, 120, 20, 58, 18],
    [24, 110, 22, 42, 18],
    [-44, 92, 24, 40, 22],
    [44, 90, 24, 46, 22],
  ];
  const skylineMat = makeFacadeMaterial('curtain', 1, 2);
  for (const [sx, sz, sw, sh, sl] of skylinePositions) {
    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sw, sh, sl)), skylineMat);
    tower.position.set(sx, sh / 2, sz);
    group.add(tower);
  }

  return {
    group,
    stringLights,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}
