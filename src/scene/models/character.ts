import * as THREE from 'three';
import { CharacterConfig, WeatherMode } from '../../types/scene';
import { SceneMaterials } from '../materials';

export interface ArticulatedRig {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  materials: {
    top: THREE.MeshStandardMaterial;
    inner: THREE.MeshStandardMaterial;
    pants: THREE.MeshStandardMaterial;
    shoe: THREE.MeshStandardMaterial;
    skin: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
    accent: THREE.MeshStandardMaterial;
  };
  outfits: {
    trenchSkirt: THREE.Group;
    blazerLapels: THREE.Group;
    hoodieHood: THREE.Group;
    bomberRibbing: THREE.Group;
  };
  hairs: {
    short: THREE.Group;
    swept: THREE.Group;
    bob: THREE.Group;
    cap: THREE.Group;
  };
  accessories: {
    sunglasses: THREE.Group;
    coffee: THREE.Group;
    phone: THREE.Group;
    umbrella: THREE.Group;
  };
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  dispose: () => void;
}

export function buildArticulatedHuman(
  mats: SceneMaterials,
  config: {
    topColor: string;
    innerColor: string;
    pantsColor: string;
    shoeColor: string;
    skinTone: string;
    hairColor: string;
    isHero?: boolean;
  }
): ArticulatedRig {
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

  const humanMats = {
    top: trackMat(new THREE.MeshStandardMaterial({ color: config.topColor, roughness: 0.78, metalness: 0.04 })),
    inner: trackMat(new THREE.MeshStandardMaterial({ color: config.innerColor, roughness: 0.85, metalness: 0.02 })),
    pants: trackMat(new THREE.MeshStandardMaterial({ color: config.pantsColor, roughness: 0.82, metalness: 0.04 })),
    shoe: trackMat(new THREE.MeshStandardMaterial({ color: config.shoeColor, roughness: 0.52, metalness: 0.08 })),
    skin: trackMat(new THREE.MeshStandardMaterial({ color: config.skinTone, roughness: 0.62, metalness: 0.02 })),
    hair: trackMat(new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.75, metalness: 0.08 })),
    accent: trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.25, metalness: 0.65 })),
  };

  const root = new THREE.Group();

  // Contact shadow disc grounded at y = 0.015
  const cShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, 0.95)), mats.contactShadowMat);
  cShadow.rotation.x = -Math.PI / 2;
  cShadow.position.y = 0.015;
  root.add(cShadow);

  // Hips pivot at 0.90m (exact bottom-center foot grounding at y = 0)
  const hips = new THREE.Group();
  hips.position.y = 0.9;
  root.add(hips);

  const pelvis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.14, 0.19)), humanMats.pants);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Spine & Chest
  const spine = new THREE.Group();
  spine.position.y = 0.07;
  hips.add(spine);

  const abdomen = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.125, 0.22, 12)), humanMats.inner);
  abdomen.position.y = 0.11;
  abdomen.scale.set(1.06, 1, 0.76);
  abdomen.castShadow = true;
  spine.add(abdomen);

  const chest = new THREE.Group();
  chest.position.y = 0.21;
  spine.add(chest);

  const torsoOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 0.34, 0.21)), humanMats.top);
  torsoOuter.position.y = 0.14;
  torsoOuter.castShadow = true;
  torsoOuter.receiveShadow = true;
  chest.add(torsoOuter);

  // Inner shirt V-front stripe visible inside jackets/coats
  const shirtFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.31, 0.222)), humanMats.inner);
  shirtFront.position.y = 0.14;
  chest.add(shirtFront);

  // Collar ring
  const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095, 0.028, 8, 16)), humanMats.top);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.31, 0.01);
  chest.add(collar);

  // --- Outfit-specific layered geometry groups ---
  // 1. Trench Coat lower flared skirt + belt
  const trenchSkirt = new THREE.Group();
  const skirtMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.23, 0.48, 12)), humanMats.top);
  skirtMesh.position.y = -0.14;
  skirtMesh.scale.set(1.06, 1, 0.78);
  skirtMesh.castShadow = true;
  trenchSkirt.add(skirtMesh);
  const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.045, 0.235)), humanMats.top);
  belt.position.y = -0.02;
  trenchSkirt.add(belt);
  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.05, 0.03)), mats.brushedBrass);
  buckle.position.set(0, -0.02, 0.125);
  trenchSkirt.add(buckle);
  chest.add(trenchSkirt);

  // 2. Blazer lapels
  const blazerLapels = new THREE.Group();
  for (const s of [-1, 1]) {
    const lapel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.26, 0.03)), humanMats.top);
    lapel.position.set(s * 0.075, 0.18, 0.112);
    lapel.rotation.z = s * 0.18;
    blazerLapels.add(lapel);
  }
  const blazerHem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.22, 0.2)), humanMats.top);
  blazerHem.position.y = -0.09;
  blazerHem.castShadow = true;
  blazerLapels.add(blazerHem);
  chest.add(blazerLapels);

  // 3. Hoodie hood & kangaroo pouch
  const hoodieHood = new THREE.Group();
  const hoodBack = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.135, 10, 8)), humanMats.top);
  hoodBack.position.set(0, 0.3, -0.09);
  hoodBack.scale.set(1.1, 0.85, 0.9);
  hoodieHood.add(hoodBack);
  const pouch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.13, 0.05)), humanMats.top);
  pouch.position.set(0, 0.02, 0.115);
  hoodieHood.add(pouch);
  chest.add(hoodieHood);

  // 4. Bomber jacket ribbing hem & zip
  const bomberRibbing = new THREE.Group();
  const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.33, 0.065, 0.205)), humanMats.accent);
  rib.position.y = -0.03;
  bomberRibbing.add(rib);
  const zip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.32, 0.226)), mats.chrome);
  zip.position.y = 0.13;
  bomberRibbing.add(zip);
  chest.add(bomberRibbing);

  // --- Neck & Head ---
  const neck = new THREE.Group();
  neck.position.y = 0.31;
  chest.add(neck);

  const neckCyl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.054, 0.062, 0.1, 10)), humanMats.skin);
  neckCyl.position.y = 0.04;
  neck.add(neckCyl);

  const head = new THREE.Group();
  head.position.y = 0.14;
  neck.add(head);

  const cranium = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.125, 16, 14)), humanMats.skin);
  cranium.scale.set(0.92, 1.06, 0.96);
  cranium.position.y = 0.04;
  cranium.castShadow = true;
  head.add(cranium);

  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.025, 8, 8)), humanMats.skin);
    ear.position.set(s * 0.112, 0.035, -0.01);
    head.add(ear);
  }

  // Subtle nose bridge
  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.048, 6)), humanMats.skin);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.025, 0.12);
  head.add(nose);

  // Eyes (animated blink scale Y)
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.2 }));
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.015, 8, 8));
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(0.04, 0.055, 0.108);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(-0.04, 0.055, 0.108);
  head.add(leftEye, rightEye);

  // Subtle smile lip line
  const mouth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.048, 0.01, 0.01)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x8f5547, roughness: 0.7 }))
  );
  mouth.position.set(0, -0.025, 0.109);
  head.add(mouth);

  // --- Hair Styles ---
  const hairShort = new THREE.Group();
  const hCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)), humanMats.hair);
  hCap.scale.set(0.95, 1.05, 1.0);
  hCap.position.y = 0.05;
  hairShort.add(hCap);
  head.add(hairShort);

  const hairSwept = new THREE.Group();
  const swCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.132, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)), humanMats.hair);
  swCap.scale.set(0.96, 1.06, 1.02);
  swCap.position.y = 0.05;
  hairSwept.add(swCap);
  const quiff = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.065, 0.14)), humanMats.hair);
  quiff.position.set(0, 0.155, 0.045);
  quiff.rotation.x = -0.25;
  hairSwept.add(quiff);
  head.add(hairSwept);

  const hairBob = new THREE.Group();
  const bobCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.136, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65)), humanMats.hair);
  bobCap.scale.set(1.02, 1.08, 1.04);
  bobCap.position.y = 0.052;
  hairBob.add(bobCap);
  for (const s of [-1, 1]) {
    const lock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.22, 0.14)), humanMats.hair);
    lock.position.set(s * 0.115, -0.02, -0.015);
    hairBob.add(lock);
  }
  const backLock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.22, 0.09)), humanMats.hair);
  backLock.position.set(0, -0.02, -0.1);
  hairBob.add(backLock);
  head.add(hairBob);

  const hairCap = new THREE.Group();
  const capCrown = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.136, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)), humanMats.accent);
  capCrown.position.y = 0.055;
  hairCap.add(capCrown);
  const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.018, 0.13)), humanMats.accent);
  brim.position.set(0, 0.095, 0.12);
  brim.rotation.x = 0.1;
  hairCap.add(brim);
  head.add(hairCap);

  // Sunglasses accessory
  const sunglasses = new THREE.Group();
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.04, 0.018)), humanMats.accent);
    lens.position.set(s * 0.044, 0.055, 0.122);
    sunglasses.add(lens);
  }
  const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.012, 0.014)), mats.brushedBrass);
  bridge.position.set(0, 0.062, 0.122);
  sunglasses.add(bridge);
  head.add(sunglasses);

  // --- Arms ---
  function makeArm(side: 1 | -1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.22, 0.26, 0);
    chest.add(shoulder);

    const upper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.048, 0.28, 10)), humanMats.top);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.046, 0.04, 0.26, 10)), humanMats.top);
    fore.position.y = -0.13;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.043, 10, 10)), humanMats.skin);
    hand.position.y = -0.27;
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow };
  }

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);

  // --- Hand Props / Accessories ---
  // Coffee Cup (in right hand)
  const coffee = new THREE.Group();
  coffee.position.set(0, -0.3, 0.055);
  const cupBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.032, 0.12, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.7 }))
  );
  coffee.add(cupBody);
  const cupSleeve = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.039, 0.035, 0.052, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x8c5a32, roughness: 0.9 }))
  );
  coffee.add(cupSleeve);
  const cupLid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.018, 10)), humanMats.accent);
  cupLid.position.y = 0.065;
  coffee.add(cupLid);
  rightArm.elbow.add(coffee);

  // Smartphone (in right hand)
  const phone = new THREE.Group();
  phone.position.set(0, -0.29, 0.045);
  phone.rotation.x = -0.4;
  const phoneBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.14, 0.012)), humanMats.accent);
  phone.add(phoneBody);
  const phoneScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.065, 0.122)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x99ccff, emissive: 0x60a5fa, emissiveIntensity: 0.8 }))
  );
  phoneScreen.position.z = 0.007;
  phone.add(phoneScreen);
  rightArm.elbow.add(phone);

  // Classic Metro Umbrella (in right hand)
  const umbrella = new THREE.Group();
  umbrella.position.set(0, -0.26, 0.04);
  umbrella.rotation.x = 0.12;
  const uShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 1.05, 8)), mats.darkWood);
  uShaft.position.y = 0.52;
  umbrella.add(uShaft);
  const uCanopy = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.68, 0.24, 12)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide }))
  );
  uCanopy.position.y = 0.98;
  uCanopy.castShadow = true;
  umbrella.add(uCanopy);
  const uTip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.018, 0.09, 6)), mats.brushedBrass);
  uTip.position.y = 1.13;
  umbrella.add(uTip);
  rightArm.elbow.add(umbrella);

  // --- Legs ---
  function makeLeg(side: 1 | -1) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.05, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.06, 0.42, 10)), humanMats.pants);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const shin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.058, 0.048, 0.38, 10)), humanMats.pants);
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);

    // Shoe resting flush at y = -0.43 from knee (0.9 - 0.05 - 0.42 - 0.43 = 0)
    const shoeUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.075, 0.24)), humanMats.shoe);
    shoeUpper.position.set(0, -0.39, 0.045);
    shoeUpper.castShadow = true;
    knee.add(shoeUpper);
    const sole = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.116, 0.025, 0.25)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 }))
    );
    sole.position.set(0, -0.42, 0.045);
    knee.add(sole);

    return { hip, knee };
  }

  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);

  if (config.isHero) {
    // subtle metallic wrist watch on left arm
    const watch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.047, 0.047, 0.026, 10)), mats.brushedBrass);
    watch.position.y = -0.22;
    leftArm.elbow.add(watch);
  }

  return {
    root,
    hips,
    spine,
    chest,
    neck,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    materials: humanMats,
    outfits: { trenchSkirt, blazerLapels, hoodieHood, bomberRibbing },
    hairs: { short: hairShort, swept: hairSwept, bob: hairBob, cap: hairCap },
    accessories: { sunglasses, coffee, phone, umbrella },
    leftEye,
    rightEye,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}

export interface HeroCharacterController {
  group: THREE.Group;
  applyConfig: (cfg: CharacterConfig, weather: WeatherMode) => void;
  update: (
    dt: number,
    elapsed: number,
    weather: WeatherMode,
    options?: {
      walkSpeed?: number; // signed m/s while player walks
      seated?: boolean;
      steerInput?: number; // -1..1
    }
  ) => void;
  dispose: () => void;
}

export function buildHeroCharacter(
  mats: SceneMaterials,
  initial: CharacterConfig
): HeroCharacterController {
  const rig = buildArticulatedHuman(mats, {
    topColor: initial.topColor,
    innerColor: initial.innerColor,
    pantsColor: initial.pantsColor,
    shoeColor: initial.shoeColor,
    skinTone: initial.skinTone,
    hairColor: initial.hairColor,
    isHero: true,
  });

  // Reference contact shadow child (first child of root) so we can hide it while seated inside the car
  const shadowDisc = rig.root.children[0] ?? null;

  let currentAnim = initial.animation;
  let currentAccessory = initial.accessory;
  let walkPhase = 0;

  const applyConfig = (cfg: CharacterConfig, weather: WeatherMode) => {
    currentAnim = cfg.animation;
    currentAccessory = cfg.accessory;
    rig.materials.top.color.set(cfg.topColor);
    rig.materials.inner.color.set(cfg.innerColor);
    rig.materials.pants.color.set(cfg.pantsColor);
    rig.materials.shoe.color.set(cfg.shoeColor);
    rig.materials.skin.color.set(cfg.skinTone);
    rig.materials.hair.color.set(cfg.hairColor);

    rig.outfits.trenchSkirt.visible = cfg.outfitStyle === 'trench';
    rig.outfits.blazerLapels.visible = cfg.outfitStyle === 'blazer';
    rig.outfits.hoodieHood.visible = cfg.outfitStyle === 'hoodie';
    rig.outfits.bomberRibbing.visible = cfg.outfitStyle === 'bomber';

    rig.hairs.short.visible = cfg.hairStyle === 'short';
    rig.hairs.swept.visible = cfg.hairStyle === 'swept';
    rig.hairs.bob.visible = cfg.hairStyle === 'bob';
    rig.hairs.cap.visible = cfg.hairStyle === 'cap';

    rig.accessories.sunglasses.visible = cfg.accessory === 'sunglasses';
    const wantCoffee = cfg.accessory === 'coffee' || cfg.animation === 'coffee';
    const wantPhone = cfg.accessory === 'phone' || cfg.animation === 'phone';
    const wantUmbrella = cfg.accessory === 'umbrella' || (weather === 'rain' && cfg.accessory !== 'none');

    rig.accessories.umbrella.visible = wantUmbrella;
    rig.accessories.coffee.visible = !wantUmbrella && wantCoffee;
    rig.accessories.phone.visible = !wantUmbrella && !wantCoffee && wantPhone;
  };

  applyConfig(initial, 'clear');

  // Target pose struct for smooth exponential pose blending
  const damp = THREE.MathUtils.damp;

  const update = (
    dt: number,
    elapsed: number,
    weather: WeatherMode,
    options?: {
      walkSpeed?: number;
      seated?: boolean;
      steerInput?: number;
    }
  ) => {
    const k = 9.0; // smooth responsive blend rate
    const t = elapsed;
    const walkSpeed = options?.walkSpeed ?? 0;
    const isMoving = Math.abs(walkSpeed) > 0.15;
    const seated = options?.seated ?? false;
    const steerInput = options?.steerInput ?? 0;

    if (shadowDisc) {
      shadowDisc.visible = !seated;
    }

    // Hide hand-held umbrella/coffee/phone while driving so hands grip the wheel cleanly
    const umbrellaActive =
      !seated && (currentAccessory === 'umbrella' || (weather === 'rain' && currentAccessory !== 'none'));
    if (seated) {
      rig.accessories.umbrella.visible = false;
      rig.accessories.coffee.visible = false;
      rig.accessories.phone.visible = false;
    } else {
      const wantCoffee = currentAccessory === 'coffee' || currentAnim === 'coffee';
      const wantPhone = currentAccessory === 'phone' || currentAnim === 'phone';
      rig.accessories.umbrella.visible = umbrellaActive;
      rig.accessories.coffee.visible = !umbrellaActive && wantCoffee;
      rig.accessories.phone.visible = !umbrellaActive && !wantCoffee && wantPhone;
    }

    // Default relaxed standing targets
    let hipsY = 0.9 + Math.sin(t * 1.9) * 0.008;
    let hipsRotY = 0;
    let spineRotX = 0.02 + Math.sin(t * 1.9) * 0.012;
    let spineRotZ = Math.sin(t * 0.7) * 0.015;
    let headRotY = Math.sin(t * 0.65) * 0.14;
    let headRotX = Math.sin(t * 0.9) * 0.03;
    let headRotZ = Math.sin(t * 0.5) * 0.025;

    let lsX = 0.04;
    let lsZ = 0.12;
    let leX = -0.18;

    let rsX = 0.04;
    let rsZ = -0.12;
    let reX = -0.2;

    let lhX = -0.03;
    let lkX = 0.05;
    let rhX = 0.04;
    let rkX = 0.03;

    if (seated) {
      // Seated driving posture inside the cabin gripping the steering wheel
      hipsY = 0.48;
      spineRotX = -0.06;
      spineRotZ = steerInput * -0.06;
      headRotY = steerInput * 0.18;
      headRotX = 0.04;
      headRotZ = 0;

      // Legs bent forward toward pedals
      lhX = -1.42;
      lkX = 1.25;
      rhX = -1.42;
      rkX = 1.2;

      // Hands forward on steering wheel with realistic turn shift
      lsX = -0.92 - steerInput * 0.18;
      lsZ = -0.14;
      leX = -0.52;
      rsX = -0.92 + steerInput * 0.18;
      rsZ = 0.14;
      reX = -0.52;
    } else if (isMoving) {
      // Dynamic player-driven walking gait synced directly to ground velocity
      walkPhase += dt * walkSpeed * 3.1;
      const swing = Math.sin(walkPhase);
      const bob = Math.abs(Math.sin(walkPhase)) * 0.038;
      hipsY = 0.9 + bob;
      spineRotX = 0.06 * Math.sign(walkSpeed);
      headRotY = Math.sin(walkPhase * 0.5) * 0.06;

      lhX = swing * 0.62;
      rhX = -swing * 0.62;
      lkX = Math.max(0, -swing) * 0.65;
      rkX = Math.max(0, swing) * 0.65;

      lsX = -swing * 0.48;
      leX = -0.28;
      if (umbrellaActive) {
        rsX = -0.62;
        rsZ = -0.14;
        reX = -0.95;
      } else {
        rsX = swing * 0.48;
        reX = -0.28;
      }
    } else {
      switch (currentAnim) {
        case 'idle':
          if (umbrellaActive) {
            rsX = -0.58;
            rsZ = -0.14;
            reX = -0.95;
          } else if (currentAccessory === 'coffee') {
            rsX = -0.36;
            reX = -0.82;
          }
          break;

        case 'wave':
          lsX = -2.45;
          lsZ = 0.45 + Math.sin(t * 6.5) * 0.22;
          leX = -0.45 + Math.sin(t * 6.5) * 0.18;
          headRotZ = 0.08;
          headRotY = Math.sin(t * 1.6) * 0.08;
          spineRotZ = -0.05;
          break;

        case 'coffee':
          rsX = -0.92 + Math.sin(t * 1.5) * 0.26;
          rsZ = -0.16;
          reX = -1.25 + Math.sin(t * 1.5) * 0.22;
          headRotX = -0.06 + Math.max(0, Math.sin(t * 1.5)) * 0.18;
          headRotY = Math.sin(t * 0.7) * 0.12;
          break;

        case 'phone':
          rsX = -0.78;
          rsZ = -0.18;
          reX = -1.12;
          lsX = -0.22;
          leX = -0.48;
          headRotX = 0.34 + Math.sin(t * 2.1) * 0.04;
          headRotY = -0.1 + Math.sin(t * 0.9) * 0.06;
          spineRotX = 0.08;
          break;

        case 'lookaround':
          headRotY = Math.sin(t * 1.1) * 0.62;
          headRotX = -0.08 + Math.sin(t * 0.6) * 0.09;
          spineRotZ = Math.sin(t * 1.1) * 0.05;
          hipsRotY = Math.sin(t * 0.55) * 0.16;
          lsZ = 0.18;
          rsZ = -0.18;
          break;

        case 'stretch':
          lsX = -2.75 + Math.sin(t * 2.0) * 0.08;
          lsZ = 0.22;
          leX = -0.22;
          rsX = -2.75 + Math.sin(t * 2.0) * 0.08;
          rsZ = -0.22;
          reX = -0.22;
          spineRotX = -0.12 + Math.sin(t * 2.0) * 0.04;
          headRotX = -0.18;
          hipsY = 0.91 + Math.sin(t * 2.0) * 0.015;
          break;

        case 'celebrate': {
          const bounce = Math.abs(Math.sin(t * 5.2));
          hipsY = 0.9 + bounce * 0.1;
          lsX = -2.6 + Math.sin(t * 5.2) * 0.3;
          lsZ = 0.38;
          leX = -0.35;
          rsX = -2.6 - Math.sin(t * 5.2) * 0.3;
          rsZ = -0.38;
          reX = -0.35;
          lkX = bounce * 0.2;
          rkX = bounce * 0.2;
          lhX = -bounce * 0.1;
          rhX = -bounce * 0.1;
          headRotX = -0.12;
          break;
        }
      }
    }

    rig.hips.position.y = damp(rig.hips.position.y, hipsY, k, dt);
    rig.hips.rotation.y = damp(rig.hips.rotation.y, hipsRotY, k, dt);
    rig.spine.rotation.x = damp(rig.spine.rotation.x, spineRotX, k, dt);
    rig.spine.rotation.z = damp(rig.spine.rotation.z, spineRotZ, k, dt);
    rig.head.rotation.y = damp(rig.head.rotation.y, headRotY, k, dt);
    rig.head.rotation.x = damp(rig.head.rotation.x, headRotX, k, dt);
    rig.head.rotation.z = damp(rig.head.rotation.z, headRotZ, k, dt);

    rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, lsX, k, dt);
    rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, lsZ, k, dt);
    rig.leftElbow.rotation.x = damp(rig.leftElbow.rotation.x, leX, k, dt);

    rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, rsX, k, dt);
    rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, rsZ, k, dt);
    rig.rightElbow.rotation.x = damp(rig.rightElbow.rotation.x, reX, k, dt);

    rig.leftHip.rotation.x = damp(rig.leftHip.rotation.x, lhX, k, dt);
    rig.leftKnee.rotation.x = damp(rig.leftKnee.rotation.x, lkX, k, dt);
    rig.rightHip.rotation.x = damp(rig.rightHip.rotation.x, rhX, k, dt);
    rig.rightKnee.rotation.x = damp(rig.rightKnee.rotation.x, rkX, k, dt);

    // Subtle natural blinking every ~4 seconds
    const blinkCycle = t % 4.2;
    const eyeScale = blinkCycle > 4.05 && blinkCycle < 4.16 ? 0.12 : 1.0;
    rig.leftEye.scale.y = eyeScale;
    rig.rightEye.scale.y = eyeScale;
  };

  return {
    group: rig.root,
    applyConfig,
    update,
    dispose: rig.dispose,
  };
}

// --- Sidewalk Pedestrians System ---
export interface PedestriansController {
  group: THREE.Group;
  setCount: (count: number) => void;
  update: (dt: number, elapsed: number, weather: WeatherMode) => void;
  dispose: () => void;
}

interface PedestrianAgent {
  rig: ArticulatedRig;
  x: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  carryUmbrella: boolean;
}

export function buildPedestrians(mats: SceneMaterials): PedestriansController {
  const group = new THREE.Group();
  const agents: PedestrianAgent[] = [];

  const jacketPalette = ['#2c3e50', '#6e3438', '#3c5442', '#7a634b', '#3a3f4a', '#9c6e46', '#424869', '#a89f91'];
  const pantsPalette = ['#1f2329', '#2b405a', '#4b4946', '#333b35', '#786b59'];
  const skinPalette = ['#f0cdb3', '#d6a47c', '#b8825a', '#8c5a3c', '#e4b898'];
  const hairPalette = ['#1f1a17', '#3b261b', '#6d4b2b', '#8d8f92', '#261f1d'];
  const shoePalette = ['#e5e7eb', '#1e2024', '#503425'];

  // 14 pedestrians strolling both sidewalks cleanly around Café Lumière terrace & hero
  const slots: { x: number; z: number; dir: 1 | -1; speed: number; umb: boolean }[] = [
    { x: -10.0, z: -22, dir: 1, speed: 1.45, umb: true },
    { x: -9.8, z: -8, dir: -1, speed: 1.25, umb: false },
    { x: -10.3, z: 13, dir: 1, speed: 1.5, umb: true },
    { x: -9.9, z: 26, dir: -1, speed: 1.35, umb: false },
    { x: -10.5, z: -40, dir: 1, speed: 1.3, umb: true },
    { x: -9.8, z: 42, dir: -1, speed: 1.55, umb: false },
    { x: 9.7, z: -30, dir: 1, speed: 1.4, umb: true },
    { x: 11.4, z: -12, dir: -1, speed: 1.28, umb: true },
    { x: 9.8, z: 6, dir: 1, speed: 1.6, umb: false },
    { x: 11.6, z: 18, dir: -1, speed: 1.35, umb: true },
    { x: 10.2, z: 32, dir: 1, speed: 1.42, umb: false },
    { x: 11.2, z: -46, dir: 1, speed: 1.32, umb: true },
    { x: 10.1, z: 48, dir: -1, speed: 1.48, umb: false },
    { x: -10.4, z: 54, dir: -1, speed: 1.38, umb: true },
  ];

  slots.forEach((slot, i) => {
    const rig = buildArticulatedHuman(mats, {
      topColor: jacketPalette[i % jacketPalette.length],
      innerColor: '#e5e2dc',
      pantsColor: pantsPalette[(i * 2) % pantsPalette.length],
      shoeColor: shoePalette[i % shoePalette.length],
      skinTone: skinPalette[i % skinPalette.length],
      hairColor: hairPalette[(i * 3) % hairPalette.length],
    });

    const scaleVar = 0.92 + (i % 4) * 0.045;
    rig.root.scale.setScalar(scaleVar);

    const outfitPick = i % 4;
    rig.outfits.trenchSkirt.visible = outfitPick === 0;
    rig.outfits.blazerLapels.visible = outfitPick === 1;
    rig.outfits.bomberRibbing.visible = outfitPick === 2;
    rig.outfits.hoodieHood.visible = outfitPick === 3;

    const hairPick = i % 3;
    rig.hairs.short.visible = hairPick === 0;
    rig.hairs.swept.visible = hairPick === 1;
    rig.hairs.bob.visible = hairPick === 2;
    rig.hairs.cap.visible = false;

    rig.accessories.sunglasses.visible = false;
    rig.accessories.coffee.visible = false;
    rig.accessories.phone.visible = false;
    rig.accessories.umbrella.visible = false;

    rig.root.position.set(slot.x, 0.16, slot.z);
    rig.root.rotation.y = slot.dir === 1 ? 0 : Math.PI;
    group.add(rig.root);

    agents.push({
      rig,
      x: slot.x,
      z: slot.z,
      dir: slot.dir,
      speed: slot.speed,
      phase: i * 1.3,
      carryUmbrella: slot.umb,
    });
  });

  let activeCount = Math.min(10, agents.length);
  const setCount = (count: number) => {
    activeCount = Math.max(0, Math.min(agents.length, Math.round(count)));
    for (let i = 0; i < agents.length; i++) {
      agents[i].rig.root.visible = i < activeCount;
    }
  };
  setCount(activeCount);

  const update = (dt: number, elapsed: number, weather: WeatherMode) => {
    const isRaining = weather === 'rain';
    for (let i = 0; i < activeCount; i++) {
      const a = agents[i];
      a.z += a.dir * a.speed * dt;
      if (a.z > 68) a.z = -68;
      if (a.z < -68) a.z = 68;

      // Gently step out slightly around the hero & parked car zone on west sidewalk
      let targetX = a.x;
      if (a.x < -9 && a.z > -3.5 && a.z < 5.5) {
        targetX = -10.35;
      }
      a.rig.root.position.x = THREE.MathUtils.damp(a.rig.root.position.x, targetX, 4, dt);
      a.rig.root.position.z = a.z;

      const stride = elapsed * (a.speed * 4.4) + a.phase;
      const swing = Math.sin(stride);
      const bob = Math.abs(Math.sin(stride)) * 0.032;

      a.rig.hips.position.y = 0.9 + bob;
      a.rig.leftHip.rotation.x = swing * 0.52;
      a.rig.rightHip.rotation.x = -swing * 0.52;
      a.rig.leftKnee.rotation.x = Math.max(0, -swing) * 0.55;
      a.rig.rightKnee.rotation.x = Math.max(0, swing) * 0.55;

      a.rig.leftShoulder.rotation.x = -swing * 0.42;
      a.rig.leftElbow.rotation.x = -0.22;

      const showUmb = isRaining && a.carryUmbrella;
      a.rig.accessories.umbrella.visible = showUmb;
      if (showUmb) {
        a.rig.rightShoulder.rotation.x = -0.62;
        a.rig.rightElbow.rotation.x = -0.9;
      } else {
        a.rig.rightShoulder.rotation.x = swing * 0.42;
        a.rig.rightElbow.rotation.x = -0.22;
      }
    }
  };

  return {
    group,
    setCount,
    update,
    dispose: () => {
      for (const a of agents) a.rig.dispose();
    },
  };
}
