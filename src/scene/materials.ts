import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface SceneMaterials {
  asphalt: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  curbStone: THREE.MeshStandardMaterial;
  roadStripeYellow: THREE.MeshStandardMaterial;
  roadStripeWhite: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  brushedBrass: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  darkBronze: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  warmWood: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  cafeInteriorGlow: THREE.MeshStandardMaterial;
  shopInteriorWarm: THREE.MeshStandardMaterial;
  shopInteriorCool: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  buildingWindowMats: THREE.MeshStandardMaterial[];
  signEmissiveMats: THREE.MeshStandardMaterial[];
  windowGlass: THREE.MeshPhysicalMaterial;
  cafeClearGlass: THREE.MeshPhysicalMaterial;
  carGlass: THREE.MeshPhysicalMaterial;
  snowCapMats: THREE.MeshStandardMaterial[];
  contactShadowMat: THREE.MeshBasicMaterial;
  lampHaloMat: THREE.SpriteMaterial;
  dispose: () => void;
}

export function createSceneMaterials(
  tex: ProceduralTextureSet,
  isSoftwareGl: boolean
): SceneMaterials {
  const disposable: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    disposable.push(m);
    return m;
  };

  const asphalt = reg(
    new THREE.MeshStandardMaterial({
      map: tex.asphaltMap,
      bumpMap: tex.asphaltBump,
      bumpScale: 0.035,
      roughnessMap: tex.asphaltRoughness,
      roughness: 0.88,
      metalness: 0.08,
    })
  );

  const sidewalk = reg(
    new THREE.MeshStandardMaterial({
      map: tex.sidewalkMap,
      bumpMap: tex.sidewalkBump,
      bumpScale: 0.03,
      roughness: 0.82,
      metalness: 0.04,
    })
  );

  const curbStone = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9b9790,
      roughness: 0.86,
      metalness: 0.04,
    })
  );

  const roadStripeYellow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd9a12b,
      roughness: 0.72,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const roadStripeWhite = reg(
    new THREE.MeshStandardMaterial({
      color: 0xdcded8,
      roughness: 0.75,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const castIron = reg(
    new THREE.MeshStandardMaterial({
      color: 0x1d2228,
      roughness: 0.42,
      metalness: 0.78,
    })
  );

  const brushedBrass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc59f5c,
      roughness: 0.28,
      metalness: 0.9,
    })
  );

  const chrome = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe6e9ed,
      roughness: 0.14,
      metalness: 0.96,
    })
  );

  const darkBronze = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2c241d,
      roughness: 0.38,
      metalness: 0.76,
    })
  );

  const rubber = reg(
    new THREE.MeshStandardMaterial({
      color: 0x1a1c1f,
      roughness: 0.9,
      metalness: 0.04,
    })
  );

  const warmWood = reg(
    new THREE.MeshStandardMaterial({
      color: 0x7c5333,
      roughness: 0.65,
      metalness: 0.04,
    })
  );

  const darkWood = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3b2619,
      roughness: 0.62,
      metalness: 0.06,
    })
  );

  const marble = reg(
    new THREE.MeshStandardMaterial({
      map: tex.marbleMap,
      roughness: 0.24,
      metalness: 0.05,
    })
  );

  const lampBulb = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfff5dc,
      emissive: 0xffc978,
      emissiveIntensity: 0.4,
      roughness: 0.2,
      metalness: 0.0,
    })
  );

  const cafeInteriorGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0x6e4e32,
      emissive: 0xffb85c,
      emissiveIntensity: 0.9,
      roughness: 0.7,
    })
  );

  const shopInteriorWarm = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5c4c3c,
      emissive: 0xffcc88,
      emissiveIntensity: 0.65,
      roughness: 0.65,
    })
  );

  const shopInteriorCool = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3a4856,
      emissive: 0xd4e8ff,
      emissiveIntensity: 0.55,
      roughness: 0.55,
    })
  );

  const headlightMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff3d6,
      emissiveIntensity: 1.0,
      roughness: 0.15,
    })
  );

  const taillightMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xff2a2a,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    })
  );

  const windowGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x99b8cf,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    })
  );

  const cafeClearGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xdff1ff,
      roughness: 0.05,
      metalness: 0.06,
      transparent: true,
      opacity: isSoftwareGl ? 0.16 : 0.13,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const carGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x162230,
      roughness: 0.07,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
    })
  );

  const contactShadowMat = reg(
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const lampHaloMat = reg(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      color: 0xffcf88,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const buildingWindowMats: THREE.MeshStandardMaterial[] = [];
  const signEmissiveMats: THREE.MeshStandardMaterial[] = [];
  const snowCapMats: THREE.MeshStandardMaterial[] = [];

  return {
    asphalt,
    sidewalk,
    curbStone,
    roadStripeYellow,
    roadStripeWhite,
    castIron,
    brushedBrass,
    chrome,
    darkBronze,
    rubber,
    warmWood,
    darkWood,
    marble,
    lampBulb,
    cafeInteriorGlow,
    shopInteriorWarm,
    shopInteriorCool,
    headlightMat,
    taillightMat,
    buildingWindowMats,
    signEmissiveMats,
    windowGlass,
    cafeClearGlass,
    carGlass,
    snowCapMats,
    contactShadowMat,
    lampHaloMat,
    dispose: () => {
      for (const m of disposable) {
        m.dispose();
      }
      for (const m of buildingWindowMats) {
        m.dispose();
      }
      for (const m of signEmissiveMats) {
        m.dispose();
      }
      for (const m of snowCapMats) {
        m.dispose();
      }
    },
  };
}
