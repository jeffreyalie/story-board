import * as THREE from 'three';
import { WeatherMode } from '../types/scene';
import { ProceduralTextureSet } from './textures';

export interface LightingSnapshot {
  horizonColor: THREE.Color;
  zenithColor: THREE.Color;
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fogDensity: number;
  nightFactor: number; // 0 = bright day, 1 = deep night
  exposure: number;
  starOpacity: number;
}

export interface SkyWeatherSystem {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    timeOfDay: number,
    weather: WeatherMode
  ) => LightingSnapshot;
  dispose: () => void;
}

// Color helpers pre-allocated at module scope (zero GC inside frame loop)
const _dawnZenith = new THREE.Color('#283c63');
const _dawnHorizon = new THREE.Color('#e8a27a');
const _dayZenith = new THREE.Color('#3b73b5');
const _dayHorizon = new THREE.Color('#bdd8ee');
const _goldZenith = new THREE.Color('#3b517a');
const _goldHorizon = new THREE.Color('#f0a86e');
const _nightZenith = new THREE.Color('#090d16');
const _nightHorizon = new THREE.Color('#1a2335');

const _cloudZenith = new THREE.Color('#5a6470');
const _cloudHorizon = new THREE.Color('#9ca5b0');
const _rainZenith = new THREE.Color('#333c48');
const _rainHorizon = new THREE.Color('#646f7d');
const _fogTint = new THREE.Color('#b6bec7');
const _snowHorizon = new THREE.Color('#c8d2de');

const _sunDay = new THREE.Color('#fff5e0');
const _sunGold = new THREE.Color('#ffad66');
const _sunNight = new THREE.Color('#7ca3e0');

const _hemiDaySky = new THREE.Color('#a8d0f5');
const _hemiDayGnd = new THREE.Color('#5e554a');
const _hemiNightSky = new THREE.Color('#243452');
const _hemiNightGnd = new THREE.Color('#1a1d24');

export function createSkyAndWeather(tex: ProceduralTextureSet): SkyWeatherSystem {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const skyGeo = new THREE.SphereGeometry(210, 32, 20);
  geos.push(skyGeo);

  const skyUniforms = {
    uZenith: { value: new THREE.Color('#3b73b5') },
    uHorizon: { value: new THREE.Color('#bdd8ee') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.5, -0.5).normalize() },
    uSunColor: { value: new THREE.Color('#fff2cc') },
    uNightFactor: { value: 0 },
    uOvercast: { value: 0 },
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uNightFactor;
      uniform float uOvercast;
      uniform float uTime;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        float grad = pow(h, 0.58);
        vec3 col = mix(uHorizon, uZenith, grad);

        // Soft Mie glow & sun/moon disc
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        float haze = pow(sunAmt, 6.0) * (0.45 * (1.0 - uOvercast * 0.85));
        float disc = smoothstep(0.9965, 0.999, sunAmt) * (1.0 - uOvercast * 0.95);
        col += uSunColor * (haze * 0.48 + disc * 1.15);

        // Subtle soft drifting cloud bands during day/overcast
        if (d.y > 0.02) {
          vec2 cuv = d.xz / (d.y + 0.18) * 1.4 + vec2(uTime * 0.008, uTime * 0.004);
          float c1 = sin(cuv.x * 2.1 + sin(cuv.y * 1.7)) * 0.5 + 0.5;
          float c2 = sin(cuv.y * 3.3 - cuv.x * 1.4) * 0.5 + 0.5;
          float cloudMask = smoothstep(0.55 - uOvercast * 0.35, 0.92, c1 * c2) * smoothstep(0.02, 0.25, d.y);
          vec3 cloudTint = mix(vec3(0.95, 0.95, 0.98), vec3(0.32, 0.36, 0.44), uNightFactor);
          cloudTint = mix(cloudTint, uHorizon * 1.15, 0.35);
          col = mix(col, cloudTint, cloudMask * (0.22 + uOvercast * 0.42));
        }

        // Subtle twinkling night stars
        if (uNightFactor > 0.2 && d.y > 0.08 && uOvercast < 0.7) {
          vec2 grid = floor(d.xz / (d.y + 0.2) * 58.0);
          float s = hash(grid);
          if (s > 0.993) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.2 + s * 90.0);
            float alpha = (uNightFactor - 0.2) * 1.25 * (1.0 - uOvercast) * smoothstep(0.08, 0.35, d.y);
            col += vec3(0.88, 0.92, 1.0) * twinkle * alpha * 0.9;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  mats.push(skyMat);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // --- Rain Streaks System (LineSegments, zero GC) ---
  const RAIN_COUNT = 1400;
  const rainPositions = new Float32Array(RAIN_COUNT * 6);
  const rainVelocities = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const rx = (Math.random() - 0.5) * 64;
    const ry = Math.random() * 28;
    const rz = (Math.random() - 0.5) * 86;
    rainVelocities[i] = 22 + Math.random() * 8;
    const idx = i * 6;
    rainPositions[idx] = rx;
    rainPositions[idx + 1] = ry;
    rainPositions[idx + 2] = rz;
    rainPositions[idx + 3] = rx + 0.14;
    rainPositions[idx + 4] = ry + 0.95;
    rainPositions[idx + 5] = rz + 0.12;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  geos.push(rainGeo);

  const rainMat = new THREE.LineBasicMaterial({
    color: 0xc2d5e8,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  mats.push(rainMat);
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  group.add(rainLines);

  // --- Rain Puddle Splash Rings (InstancedMesh) ---
  const SPLASH_COUNT = 42;
  const splashGeo = new THREE.RingGeometry(0.14, 0.19, 14);
  splashGeo.rotateX(-Math.PI / 2);
  geos.push(splashGeo);
  const splashMat = new THREE.MeshBasicMaterial({
    color: 0xd0e2f5,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  mats.push(splashMat);
  const splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, SPLASH_COUNT);
  splashMesh.frustumCulled = false;
  const splashData = Array.from({ length: SPLASH_COUNT }, () => ({
    x: (Math.random() - 0.5) * 20,
    z: (Math.random() - 0.5) * 52,
    phase: Math.random(),
  }));
  group.add(splashMesh);

  // --- Snow Particles (Points with soft procedural radial snowflake) ---
  const SNOW_COUNT = 1200;
  const snowPositions = new Float32Array(SNOW_COUNT * 3);
  const snowSpeeds = new Float32Array(SNOW_COUNT);
  const snowDrift = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 62;
    snowPositions[i * 3 + 1] = Math.random() * 26;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 86;
    snowSpeeds[i] = 1.4 + Math.random() * 1.4;
    snowDrift[i] = Math.random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  geos.push(snowGeo);

  const snowMat = new THREE.PointsMaterial({
    map: tex.snowFlake,
    color: 0xf4f8ff,
    size: 0.24,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  mats.push(snowMat);
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  // Scratch helpers (zero GC)
  const _zenith = new THREE.Color();
  const _horizon = new THREE.Color();
  const _sunDir = new THREE.Vector3();
  const _sunColor = new THREE.Color();
  const _hemiSky = new THREE.Color();
  const _hemiGround = new THREE.Color();
  const _dummyMat = new THREE.Matrix4();
  const _dummyPos = new THREE.Vector3();
  const _dummyScale = new THREE.Vector3();
  const _dummyQuat = new THREE.Quaternion();

  const smoothRain = { v: 0 };
  const smoothSnow = { v: 0 };
  const smoothOvercast = { v: 0 };

  const update = (
    dt: number,
    elapsed: number,
    timeOfDay: number,
    weather: WeatherMode
  ): LightingSnapshot => {
    const h = ((timeOfDay % 24) + 24) % 24;

    // Solar arc: 6:00 sunrise -> 12:00 zenith -> 18:00 sunset
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const sunElev = Math.sin(sunAngle); // -1 midnight .. +1 noon
    const sunCos = Math.cos(sunAngle);

    // Compute smooth time-of-day sky colors
    let nightFactor = 0;
    if (h >= 5.0 && h < 7.5) {
      // Dawn
      const t = (h - 5.0) / 2.5;
      _zenith.copy(_nightZenith).lerp(_dawnZenith, t);
      _horizon.copy(_nightHorizon).lerp(_dawnHorizon, t);
      nightFactor = 1.0 - t * 0.85;
    } else if (h >= 7.5 && h < 9.5) {
      const t = (h - 7.5) / 2.0;
      _zenith.copy(_dawnZenith).lerp(_dayZenith, t);
      _horizon.copy(_dawnHorizon).lerp(_dayHorizon, t);
      nightFactor = Math.max(0, 0.15 * (1 - t));
    } else if (h >= 9.5 && h < 16.0) {
      _zenith.copy(_dayZenith);
      _horizon.copy(_dayHorizon);
      nightFactor = 0;
    } else if (h >= 16.0 && h < 18.8) {
      // Golden hour
      const t = (h - 16.0) / 2.8;
      _zenith.copy(_dayZenith).lerp(_goldZenith, t);
      _horizon.copy(_dayHorizon).lerp(_goldHorizon, t);
      nightFactor = t * 0.35;
    } else if (h >= 18.8 && h < 21.0) {
      // Dusk -> Night
      const t = (h - 18.8) / 2.2;
      _zenith.copy(_goldZenith).lerp(_nightZenith, t);
      _horizon.copy(_goldHorizon).lerp(_nightHorizon, t);
      nightFactor = 0.35 + t * 0.65;
    } else {
      // Night
      _zenith.copy(_nightZenith);
      _horizon.copy(_nightHorizon);
      nightFactor = 1.0;
    }

    // Weather transitions
    const targetRain = weather === 'rain' ? 1 : 0;
    const targetSnow = weather === 'snow' ? 1 : 0;
    const targetOvercast =
      weather === 'rain' ? 0.92 : weather === 'cloudy' ? 0.72 : weather === 'fog' ? 0.85 : weather === 'snow' ? 0.78 : 0.0;

    smoothRain.v = THREE.MathUtils.damp(smoothRain.v, targetRain, 3.2, dt);
    smoothSnow.v = THREE.MathUtils.damp(smoothSnow.v, targetSnow, 3.2, dt);
    smoothOvercast.v = THREE.MathUtils.damp(smoothOvercast.v, targetOvercast, 3.2, dt);

    // Blend weather tint into sky dome & horizon fog
    const weatherLightKeep = 1.0 - nightFactor * 0.78;
    if (weather === 'cloudy') {
      _zenith.lerp(_cloudZenith.clone().multiplyScalar(weatherLightKeep), smoothOvercast.v * 0.85);
      _horizon.lerp(_cloudHorizon.clone().multiplyScalar(weatherLightKeep), smoothOvercast.v * 0.85);
    } else if (weather === 'rain') {
      _zenith.lerp(_rainZenith.clone().multiplyScalar(weatherLightKeep), smoothRain.v * 0.9);
      _horizon.lerp(_rainHorizon.clone().multiplyScalar(weatherLightKeep), smoothRain.v * 0.9);
    } else if (weather === 'fog') {
      _zenith.lerp(_fogTint.clone().multiplyScalar(weatherLightKeep), smoothOvercast.v * 0.88);
      _horizon.lerp(_fogTint.clone().multiplyScalar(weatherLightKeep), smoothOvercast.v * 0.92);
    } else if (weather === 'snow') {
      _zenith.lerp(_cloudZenith.clone().multiplyScalar(weatherLightKeep), smoothSnow.v * 0.78);
      _horizon.lerp(_snowHorizon.clone().multiplyScalar(weatherLightKeep), smoothSnow.v * 0.85);
    }

    // Light direction (sun by day, high cool moonlight by night)
    if (sunElev > -0.05) {
      _sunDir.set(sunCos * 0.78, Math.max(0.14, sunElev * 0.92), -0.45).normalize();
    } else {
      _sunDir.set(-0.42, 0.68, -0.48).normalize();
    }

    const warmFactor = Math.max(0, 1 - Math.abs(sunElev) * 1.9);
    _sunColor.copy(_sunDay).lerp(_sunGold, warmFactor * 0.85);
    _sunColor.lerp(_sunNight, nightFactor);

    let sunIntensity = THREE.MathUtils.lerp(2.4, 0.55, nightFactor);
    sunIntensity *= 1 - smoothOvercast.v * 0.52;

    _hemiSky.copy(_hemiDaySky).lerp(_hemiNightSky, nightFactor);
    _hemiGround.copy(_hemiDayGnd).lerp(_hemiNightGnd, nightFactor);
    const hemiIntensity = THREE.MathUtils.lerp(0.95, 0.58, nightFactor) + smoothOvercast.v * 0.15;

    let fogDensity = THREE.MathUtils.lerp(0.0046, 0.0068, nightFactor);
    if (weather === 'cloudy') fogDensity = 0.0072;
    if (weather === 'rain') fogDensity = 0.0115;
    if (weather === 'snow') fogDensity = 0.011;
    if (weather === 'fog') fogDensity = 0.028;

    const exposure = THREE.MathUtils.lerp(1.08, 1.18, nightFactor) - smoothOvercast.v * 0.06;

    // Update sky shader uniforms
    skyUniforms.uZenith.value.copy(_zenith);
    skyUniforms.uHorizon.value.copy(_horizon);
    skyUniforms.uSunDir.value.copy(_sunDir);
    skyUniforms.uSunColor.value.copy(_sunColor);
    skyUniforms.uNightFactor.value = nightFactor;
    skyUniforms.uOvercast.value = smoothOvercast.v;
    skyUniforms.uTime.value = elapsed;

    // --- Update Rain Streaks ---
    rainMat.opacity = smoothRain.v * 0.42;
    rainLines.visible = smoothRain.v > 0.02;
    if (rainLines.visible) {
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const idx = i * 6;
        let y = arr[idx + 1] - rainVelocities[i] * dt;
        let x = arr[idx] - 2.2 * dt;
        if (y < 0) {
          y = 24 + Math.random() * 6;
          x = (Math.random() - 0.5) * 64;
        }
        arr[idx] = x;
        arr[idx + 1] = y;
        arr[idx + 3] = x + 0.14;
        arr[idx + 4] = y + 0.98;
      }
      posAttr.needsUpdate = true;
    }

    // --- Update Rain Splash Rings ---
    splashMat.opacity = smoothRain.v * 0.36;
    splashMesh.visible = smoothRain.v > 0.02;
    if (splashMesh.visible) {
      for (let i = 0; i < SPLASH_COUNT; i++) {
        const sp = splashData[i];
        sp.phase += dt * 1.9;
        if (sp.phase > 1) {
          sp.phase -= 1;
          sp.x = (Math.random() - 0.5) * 20;
          sp.z = (Math.random() - 0.5) * 48;
        }
        const scale = 0.25 + sp.phase * 1.4;
        _dummyPos.set(sp.x, Math.abs(sp.x) > 7.5 ? 0.175 : 0.025, sp.z);
        _dummyScale.set(scale, 1, scale);
        _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
        splashMesh.setMatrixAt(i, _dummyMat);
      }
      splashMesh.instanceMatrix.needsUpdate = true;
    }

    // --- Update Snowflakes ---
    snowMat.opacity = smoothSnow.v * 0.85;
    snowPoints.visible = smoothSnow.v > 0.02;
    if (snowPoints.visible) {
      const sAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      const sArr = sAttr.array as Float32Array;
      for (let i = 0; i < SNOW_COUNT; i++) {
        const idx = i * 3;
        sArr[idx] += Math.sin(elapsed * 0.8 + snowDrift[i]) * 0.55 * dt;
        sArr[idx + 1] -= snowSpeeds[i] * dt;
        if (sArr[idx + 1] < 0.05) {
          sArr[idx + 1] = 24 + Math.random() * 4;
          sArr[idx] = (Math.random() - 0.5) * 62;
        }
      }
      sAttr.needsUpdate = true;
    }

    return {
      horizonColor: _horizon,
      zenithColor: _zenith,
      sunDir: _sunDir,
      sunColor: _sunColor,
      sunIntensity,
      hemiSky: _hemiSky,
      hemiGround: _hemiGround,
      hemiIntensity,
      fogDensity,
      nightFactor,
      exposure,
      starOpacity: nightFactor,
    };
  };

  return {
    group,
    update,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
