import * as THREE from 'three';
import { SceneMaterials } from '../materials';
import { buildArticulatedHuman } from '../models/character';

export interface BaristaController {
  group: THREE.Group;
  update: (dt: number, elapsed: number, lookTargetWorld: THREE.Vector3) => void;
  dispose: () => void;
}

/**
 * Articulated Café Lumière barista standing behind the order counter,
 * wearing a dark forest-green apron with brass nameplate and cream shirt.
 */
export function buildBarista(mats: SceneMaterials): BaristaController {
  const rig = buildArticulatedHuman(mats, {
    topColor: '#e8e0d1', // crisp warm cream shirt
    innerColor: '#1e3a30', // forest green vest/underlay
    pantsColor: '#1f2328', // dark tailored trousers
    shoeColor: '#2d2219', // espresso leather shoes
    skinTone: '#d4a079',
    hairColor: '#2b1e16',
  });

  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    localGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  // Show neat blazer-less / sleek shirt silhouette
  rig.outfits.trenchSkirt.visible = false;
  rig.outfits.blazerLapels.visible = false;
  rig.outfits.hoodieHood.visible = false;
  rig.outfits.bomberRibbing.visible = false;

  // Classic swept barista hair
  rig.hairs.short.visible = false;
  rig.hairs.swept.visible = true;
  rig.hairs.bob.visible = false;
  rig.hairs.cap.visible = false;

  rig.accessories.sunglasses.visible = false;
  rig.accessories.coffee.visible = false;
  rig.accessories.phone.visible = false;
  rig.accessories.umbrella.visible = false;

  // --- Classic Canvas Barista Apron ---
  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c3a2f, roughness: 0.86, metalness: 0.04 })
  );
  const strapMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.6, metalness: 0.08 })
  );

  // Chest bib
  const bib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.03)), apronMat);
  bib.position.set(0, 0.14, 0.115);
  bib.castShadow = true;
  rig.chest.add(bib);

  // Neck leather strap
  const neckStrap = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095, 0.012, 6, 16)), strapMat);
  neckStrap.rotation.x = Math.PI / 2;
  neckStrap.position.set(0, 0.3, 0.02);
  rig.chest.add(neckStrap);

  // Brass nameplate on apron bib
  const tag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.024, 0.01)), mats.brushedBrass);
  tag.position.set(0.07, 0.22, 0.132);
  rig.chest.add(tag);

  // Lower apron skirt hanging from hips
  const apronSkirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.44, 0.045)), apronMat);
  apronSkirt.position.set(0, -0.1, 0.108);
  apronSkirt.castShadow = true;
  rig.hips.add(apronSkirt);

  // Apron waist tie
  const waistTie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.035, 0.22)), strapMat);
  waistTie.position.set(0, 0.07, 0);
  rig.hips.add(waistTie);

  // Ceramic espresso cup held occasionally in right hand
  const cupGroup = new THREE.Group();
  cupGroup.position.set(0, -0.29, 0.055);
  const ceramicMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.22 }));
  const espressoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2212, roughness: 0.18 }));
  const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.032, 0.078, 12)), ceramicMat);
  cupGroup.add(cup);
  const crema = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.008, 12)), espressoMat);
  crema.position.y = 0.037;
  cupGroup.add(crema);
  rig.rightElbow.add(cupGroup);

  const _baristaWorldPos = new THREE.Vector3();

  const update = (dt: number, elapsed: number, lookTargetWorld: THREE.Vector3) => {
    const damp = THREE.MathUtils.damp;
    const t = elapsed;

    // Gentle breathing & slight side-to-side barista rhythm behind the counter
    rig.hips.position.y = 0.9 + Math.sin(t * 1.8) * 0.008;
    rig.spine.rotation.x = 0.03 + Math.sin(t * 1.8) * 0.012;
    rig.spine.rotation.z = Math.sin(t * 0.65) * 0.018;

    // Softly turn head toward the customer if within view inside the café
    rig.root.getWorldPosition(_baristaWorldPos);
    const dx = lookTargetWorld.x - _baristaWorldPos.x;
    const dz = lookTargetWorld.z - _baristaWorldPos.z;
    const dist = Math.hypot(dx, dz);
    let targetHeadY = Math.sin(t * 0.7) * 0.2;
    if (dist < 7.5 && dx > 0.3) {
      const worldAngle = Math.atan2(dx, dz);
      const localAngle = worldAngle - Math.PI / 2; // barista faces +X (rotY = PI/2)
      targetHeadY = THREE.MathUtils.clamp(localAngle, -0.65, 0.65);
    }
    rig.head.rotation.y = damp(rig.head.rotation.y, targetHeadY, 4.5, dt);
    rig.head.rotation.x = damp(rig.head.rotation.x, Math.sin(t * 0.9) * 0.03, 5, dt);

    // Friendly welcoming hand posture holding espresso cup over counter
    const waveCycle = Math.sin(t * 0.85);
    rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, -0.58 + waveCycle * 0.08, 6, dt);
    rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, -0.14, 6, dt);
    rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, -0.88 + waveCycle * 0.1, 6, dt);

    rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, -0.35 + Math.cos(t * 0.9) * 0.1, 6, dt);
    rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, 0.18, 6, dt);
    rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, -0.58, 6, dt);

    // Natural eye blink
    const blinkCycle = t % 3.9;
    const eyeScale = blinkCycle > 3.76 && blinkCycle < 3.86 ? 0.12 : 1.0;
    rig.leftEye.scale.y = eyeScale;
    rig.rightEye.scale.y = eyeScale;
  };

  return {
    group: rig.root,
    update,
    dispose: () => {
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
      rig.dispose();
    },
  };
}
