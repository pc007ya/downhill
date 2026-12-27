import * as THREE from 'three';
import {
  getTrailTextures,
  getBarkTextures,
  getFrondTexture,
  getCanopyLeafTexture,
  getMossRockTexture,
  getWoodPlankTexture,
} from './textures.js';

export const CHUNK_LEN = 32;
export const CHUNK_WIDTH = 78;
export const TRAIL_HALF_WIDTH = 2.85;

export const ZONE_INFO = {
  dirt: { id: 'dirt', name: '土坡飛躍段', icon: '⛰️', color: '#f59e0b' },
  wood: { id: 'wood', name: '叢林木棧道', icon: '🪵', color: '#d97706' },
  rock: { id: 'rock', name: '岩石花園段', icon: '🪨', color: '#94a3b8' },
};

const ZONE_CYCLE = ['dirt', 'wood', 'rock'];

// Current route preference: 'mix' | 'dirt' | 'wood' | 'rock'
let activeRouteMode = 'mix';
// Lock map so already-generated chunks keep consistent zone physics while riding over them
const chunkZoneMap = new Map();

export function setRouteMode(mode) {
  activeRouteMode = mode;
}

export function getRouteMode() {
  return activeRouteMode;
}

/**
 * Returns the zone ('dirt' | 'wood' | 'rock') for a given chunk index.
 * Chunk 0 (garage trailhead) is always 'dirt'.
 */
export function getZoneForChunk(chunkIdx) {
  if (chunkIdx <= 0) return 'dirt';
  if (chunkZoneMap.has(chunkIdx)) return chunkZoneMap.get(chunkIdx);

  let zone;
  if (activeRouteMode !== 'mix') {
    zone = activeRouteMode;
  } else {
    // 2 chunks (64m) per zone in infinite cycle: dirt -> wood -> rock -> dirt...
    const cycleIdx = Math.floor((chunkIdx - 1) / 2) % ZONE_CYCLE.length;
    zone = ZONE_CYCLE[cycleIdx];
  }
  chunkZoneMap.set(chunkIdx, zone);
  return zone;
}

export function getZoneAtZ(z) {
  const chunkIdx = Math.floor(-z / CHUNK_LEN);
  return getZoneForChunk(chunkIdx);
}

/**
 * Clear future chunk zone locks when the user manually switches route mode mid-ride
 * so the new route appears immediately ahead!
 */
export function clearFutureChunkZones(currentZ) {
  const curIdx = Math.floor(-currentZ / CHUNK_LEN);
  for (const idx of Array.from(chunkZoneMap.keys())) {
    if (idx > curIdx + 1) {
      chunkZoneMap.delete(idx);
    }
  }
}

function seededRandom(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function getTrailCenterX(z) {
  const d = -z;
  const startEase = THREE.MathUtils.smoothstep(d, 4, 28);
  const curve =
    Math.sin(d * 0.024) * 11.5 +
    Math.sin(d * 0.058 + 1.4) * 4.8 +
    Math.cos(d * 0.011 - 0.6) * 8.0;
  return curve * startEase;
}

export function getTrailSlopeX(z) {
  const eps = 0.5;
  return (getTrailCenterX(z - eps) - getTrailCenterX(z + eps)) / (2 * eps);
}

export function getTrailCurvature(z) {
  const eps = 1.2;
  const x0 = getTrailCenterX(z + eps);
  const x1 = getTrailCenterX(z);
  const x2 = getTrailCenterX(z - eps);
  return (x2 - 2 * x1 + x0) / (eps * eps);
}

export function getTrailCenterY(z) {
  const d = -z;
  const downhill = -d * 0.19;
  const rollers =
    Math.sin(d * 0.085) * 1.15 +
    Math.sin(d * 0.21 + 0.7) * 0.32 +
    Math.cos(d * 0.032) * 2.1;
  return downhill + rollers;
}

/**
 * Base natural ground height (before wooden boardwalk deck overlay).
 */
export function getGroundHeight(x, z) {
  const cx = getTrailCenterX(z);
  const cy = getTrailCenterY(z);
  const dx = x - cx;
  const absDx = Math.abs(dx);
  const curv = getTrailCurvature(z);

  const chunkIdx = Math.floor(-z / CHUNK_LEN);
  const zone = getZoneForChunk(chunkIdx);
  const localT = ((-z) - chunkIdx * CHUNK_LEN) / CHUNK_LEN; // 0..1 within chunk

  // Tall banked berm on curves (extra steep in 'dirt' zone!)
  const bermGain = zone === 'dirt' ? 14.5 : 9.0;
  const bermTilt = THREE.MathUtils.clamp(-curv * bermGain, -0.45, 0.45);
  const bermY = dx * bermTilt * THREE.MathUtils.smoothstep(absDx, 0.35, TRAIL_HALF_WIDTH + 1.4);

  if (absDx <= TRAIL_HALF_WIDTH) {
    let featureY = 0;

    if (zone === 'dirt' && chunkIdx > 0) {
      // Sculpted tabletop dirt jump / roller hump in the middle of each dirt chunk!
      const hump = Math.exp(-Math.pow((localT - 0.52) / 0.14, 2)) * 0.92;
      const smallRoller = Math.exp(-Math.pow((localT - 0.84) / 0.08, 2)) * 0.38;
      const widthFade = 1 - THREE.MathUtils.smoothstep(absDx, TRAIL_HALF_WIDTH * 0.7, TRAIL_HALF_WIDTH);
      featureY = (hump + smallRoller) * widthFade;
    } else if (zone === 'rock') {
      // Stepped chunky rock-garden ledges & stone ripples
      const ledges = Math.sin(z * 0.95) * 0.18 + Math.sin(z * 2.4 + x * 1.6) * 0.095;
      featureY = ledges;
    } else if (zone === 'wood') {
      // Natural ground dips slightly underneath the elevated wooden boardwalk
      const dip = Math.sin(THREE.MathUtils.clamp(localT, 0, 1) * Math.PI) * 0.55;
      featureY = -dip;
    }

    const microBump =
      Math.sin(z * 1.35 + x * 0.9) * 0.04 +
      Math.cos(z * 0.52) * 0.05;
    return cy + bermY + featureY + microBump;
  }

  const outside = absDx - TRAIL_HALF_WIDTH;
  const canyonScale = zone === 'rock' ? 1.95 : 1.55;
  const hillRise =
    Math.pow(outside * 0.26, 1.38) * canyonScale +
    Math.sin(x * 0.19 + z * 0.11) * Math.min(2.4, outside * 0.22) +
    Math.cos(z * 0.07 - x * 0.14) * Math.min(1.8, outside * 0.16);

  return cy + bermY + hillRise;
}

/**
 * Rideable surface height at (x, z) — includes the elevated North-Shore wooden boardwalk deck!
 */
export function getTerrainHeight(x, z) {
  const groundY = getGroundHeight(x, z);
  const chunkIdx = Math.floor(-z / CHUNK_LEN);
  const zone = getZoneForChunk(chunkIdx);

  if (zone === 'wood') {
    const cx = getTrailCenterX(z);
    const absDx = Math.abs(x - cx);
    if (absDx <= 1.72) {
      const cy = getTrailCenterY(z);
      const localT = ((-z) - chunkIdx * CHUNK_LEN) / CHUNK_LEN;
      const prevIsWood = getZoneForChunk(chunkIdx - 1) === 'wood';
      const nextIsWood = getZoneForChunk(chunkIdx + 1) === 'wood';

      // Smooth entry/exit wooden ramp at the ends of a boardwalk sequence
      let ramp = 1.0;
      if (!prevIsWood && localT < 0.14) {
        ramp = THREE.MathUtils.smoothstep(localT, 0.0, 0.14);
      } else if (!nextIsWood && localT > 0.86) {
        ramp = 1.0 - THREE.MathUtils.smoothstep(localT, 0.86, 1.0);
      }
      const deckY = cy + 0.72 * ramp;
      return Math.max(groundY, deckY);
    }
  }
  return groundY;
}

function createArchedFrondGeometry(width, length, droop = 0.42) {
  const geo = new THREE.PlaneGeometry(width, length, 2, 7);
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / length;
    const archZ = t * length * 0.72;
    const archY = Math.sin(t * Math.PI * 0.72) * length * 0.58 - t * t * length * droop;
    const x = pos.getX(i);
    const fold = -Math.abs(x) * 0.18;
    pos.setXYZ(i, x, archY + fold, archZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSharedAssets() {
  const trailTex = getTrailTextures();
  const barkTex = getBarkTextures();
  const rockTex = getMossRockTexture();
  const woodTex = getWoodPlankTexture();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: trailTex.map,
    bumpMap: trailTex.bumpMap,
    bumpScale: 0.12,
    roughnessMap: trailTex.roughnessMap,
    roughness: 0.9,
    metalness: 0.03,
    vertexColors: true,
  });

  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.92,
  });

  const palmTrunkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    color: 0x9c8266,
    roughness: 0.88,
  });

  const canopyLeafTex = getCanopyLeafTexture();
  const canopyCardMats = [
    new THREE.MeshStandardMaterial({ map: canopyLeafTex, color: 0x9ef0a8, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.76 }),
    new THREE.MeshStandardMaterial({ map: canopyLeafTex, color: 0xbef7a0, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.74 }),
    new THREE.MeshStandardMaterial({ map: canopyLeafTex, color: 0x76d68e, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.78 }),
  ];

  const canopyCoreMat = new THREE.MeshStandardMaterial({ color: 0x16532c, roughness: 0.88 });

  const fernMat1 = new THREE.MeshStandardMaterial({
    map: getFrondTexture('#2f8f3b', '#6cc849'),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.72,
  });
  const fernMat2 = new THREE.MeshStandardMaterial({
    map: getFrondTexture('#1f7333', '#52b444'),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.75,
  });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    map: getFrondTexture('#247a34', '#72c94c'),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.68,
  });

  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    roughness: 0.86,
    metalness: 0.05,
  });

  const slabRockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    color: 0xb2bab4,
    roughness: 0.82,
    metalness: 0.08,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.84,
  });

  const woodRailMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    color: 0xb58d63,
    roughness: 0.86,
  });

  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });

  const vineMat = new THREE.MeshStandardMaterial({ color: 0x265c29, roughness: 0.85 });

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff8d1,
    transparent: true,
    opacity: 0.068,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  return {
    terrainMat,
    trunkMat,
    palmTrunkMat,
    canopyCardMats,
    canopyCoreMat,
    fernMats: [fernMat1, fernMat2],
    palmFrondMat,
    rockMat,
    slabRockMat,
    woodMat,
    woodRailMat,
    flagMat,
    vineMat,
    beamMat,
    trunkGeo: new THREE.CylinderGeometry(0.24, 0.56, 1, 9),
    branchGeo: new THREE.CylinderGeometry(0.08, 0.22, 1, 6),
    buttressGeo: new THREE.ConeGeometry(0.45, 2.2, 5),
    canopyCardGeo: new THREE.PlaneGeometry(4.8, 4.8),
    canopyCoreGeo: new THREE.IcosahedronGeometry(1.6, 1),
    fernFrondGeo: createArchedFrondGeometry(1.25, 1.95, 0.36),
    palmFrondGeo: createArchedFrondGeometry(1.9, 4.2, 0.48),
    rockGeo: new THREE.IcosahedronGeometry(1, 1),
    rootGeo: new THREE.CylinderGeometry(0.065, 0.085, 1, 6),
    beamGeo: new THREE.ConeGeometry(3.4, 28, 8, 1, true),
    stiltGeo: new THREE.CylinderGeometry(0.11, 0.13, 1, 7),
    plankGeo: new THREE.BoxGeometry(3.35, 0.12, 1.05),
    curbGeo: new THREE.BoxGeometry(0.14, 0.16, 1.25),
    poleGeo: new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6),
    flagGeo: new THREE.PlaneGeometry(0.55, 0.32),
  };
}

export class JungleTerrainManager {
  constructor(scene) {
    this.scene = scene;
    this.assets = createSharedAssets();
    this.chunks = new Map();
    this.chunkGroup = new THREE.Group();
    this.scene.add(this.chunkGroup);
    this.update(0);
  }

  /**
   * Rebuilds upcoming chunks ahead of the rider when switching routes live.
   */
  rebuildAhead(riderZ) {
    clearFutureChunkZones(riderZ);
    const currentChunkIdx = Math.floor(-riderZ / CHUNK_LEN);
    for (const [idx, group] of this.chunks.entries()) {
      if (idx > currentChunkIdx + 1) {
        this.disposeChunk(group);
        this.chunkGroup.remove(group);
        this.chunks.delete(idx);
      }
    }
    this.update(riderZ);
  }

  update(riderZ) {
    const currentChunkIdx = Math.floor(-riderZ / CHUNK_LEN);
    const minIdx = currentChunkIdx - 2;
    const maxIdx = currentChunkIdx + 6;

    for (const [idx, group] of this.chunks.entries()) {
      if (idx < minIdx || idx > maxIdx) {
        this.disposeChunk(group);
        this.chunkGroup.remove(group);
        this.chunks.delete(idx);
      }
    }

    for (let idx = minIdx; idx <= maxIdx; idx++) {
      if (!this.chunks.has(idx)) {
        const chunk = this.buildChunk(idx);
        this.chunks.set(idx, chunk);
        this.chunkGroup.add(chunk);
      }
    }
  }

  disposeChunk(group) {
    group.traverse((obj) => {
      if (obj.isMesh && obj.userData.disposeGeo) {
        obj.geometry.dispose();
      }
    });
  }

  buildChunk(chunkIdx) {
    const group = new THREE.Group();
    const zStart = -chunkIdx * CHUNK_LEN;
    const zEnd = zStart - CHUNK_LEN;
    const zone = getZoneForChunk(chunkIdx);

    // 1. High-Resolution Smooth Trail & Canyon Terrain Mesh
    const segX = 44;
    const segZ = 28;
    const positions = [];
    const colors = [];
    const uvs = [];
    const indices = [];

    // Distinct trail palettes per zone!
    const cRut = zone === 'rock' ? new THREE.Color(0x9ca5a0) : zone === 'dirt' ? new THREE.Color(0xe2b27c) : new THREE.Color(0x9a7550);
    const cTrail = zone === 'rock' ? new THREE.Color(0x6e7872) : zone === 'dirt' ? new THREE.Color(0xc2874e) : new THREE.Color(0x695439);
    const cEdge = zone === 'rock' ? new THREE.Color(0x526157) : new THREE.Color(0x6b7c42);
    const cMoss = new THREE.Color(0x3a6f33);
    const cJungle = new THREE.Color(0x234c26);
    const tmpColor = new THREE.Color();

    for (let iz = 0; iz <= segZ; iz++) {
      const tz = iz / segZ;
      const z = THREE.MathUtils.lerp(zStart, zEnd, tz);
      const cx = getTrailCenterX(z);

      for (let ix = 0; ix <= segX; ix++) {
        const tx = ix / segX;
        const localX = (tx - 0.5) * CHUNK_WIDTH;
        const x = cx + localX;
        const y = getGroundHeight(x, z);

        positions.push(x, y, z);
        uvs.push(localX * 0.22, -z * 0.22);

        const absDx = Math.abs(localX);
        if (absDx < 0.85) {
          tmpColor.copy(cRut);
        } else if (absDx < TRAIL_HALF_WIDTH * 0.88) {
          const f = (absDx - 0.85) / (TRAIL_HALF_WIDTH * 0.88 - 0.85);
          tmpColor.copy(cRut).lerp(cTrail, f);
        } else if (absDx < TRAIL_HALF_WIDTH + 1.4) {
          const f = (absDx - TRAIL_HALF_WIDTH * 0.88) / (TRAIL_HALF_WIDTH * 0.12 + 1.4);
          tmpColor.copy(cTrail).lerp(cEdge, f);
        } else if (absDx < TRAIL_HALF_WIDTH + 5.5) {
          const f = (absDx - TRAIL_HALF_WIDTH - 1.4) / 4.1;
          tmpColor.copy(cEdge).lerp(cMoss, f);
        } else {
          const f = Math.min(1, (absDx - TRAIL_HALF_WIDTH - 5.5) / 14);
          tmpColor.copy(cMoss).lerp(cJungle, f);
        }
        colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }

    const rowStride = segX + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * rowStride + ix;
        const b = a + 1;
        const c = a + rowStride;
        const d = c + 1;
        indices.push(a, b, d);
        indices.push(a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(geo, this.assets.terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.userData.disposeGeo = true;
    group.add(terrainMesh);

    // ================= ZONE-SPECIFIC TRAIL ARCHITECTURE =================

    // A) WOODEN BOARDWALK (木棧道): Full continuous elevated North-Shore timber deck + support stilts + guard rails!
    if (zone === 'wood') {
      const plankSteps = 26;
      const stepLen = CHUNK_LEN / plankSteps;
      for (let p = 0; p < plankSteps; p++) {
        const z = zStart - (p + 0.5) * stepLen;
        const cx = getTrailCenterX(z);
        const deckY = getTerrainHeight(cx, z);
        const groundY = getGroundHeight(cx, z);
        const slopeX = getTrailSlopeX(z);
        const yAhead = getTerrainHeight(getTrailCenterX(z - 0.8), z - 0.8);
        const yBehind = getTerrainHeight(getTrailCenterX(z + 0.8), z + 0.8);
        const pitch = Math.atan2(yAhead - yBehind, 1.6);
        const yaw = -Math.atan(slopeX);

        const seg = new THREE.Group();
        seg.position.set(cx, deckY - 0.06, z);
        seg.rotation.order = 'YXZ';
        seg.rotation.set(pitch, yaw, 0);

        const plank = new THREE.Mesh(this.assets.plankGeo, this.assets.woodMat);
        plank.receiveShadow = true;
        plank.castShadow = true;
        seg.add(plank);

        // Wooden side curbs
        for (const side of [-1, 1]) {
          const curb = new THREE.Mesh(this.assets.curbGeo, this.assets.woodRailMat);
          curb.position.set(side * 1.62, 0.08, 0);
          curb.castShadow = true;
          seg.add(curb);
        }
        group.add(seg);

        // Timber support stilts every 4 planks anchored into the hillside below
        if (p % 4 === 1) {
          const stiltH = Math.max(1.2, deckY - groundY + 1.2);
          for (const side of [-1, 1]) {
            const sx = cx + Math.cos(yaw) * side * 1.4;
            const sz = z - Math.sin(yaw) * side * 1.4;
            const stilt = new THREE.Mesh(this.assets.stiltGeo, this.assets.trunkMat);
            stilt.scale.set(1, stiltH, 1);
            stilt.position.set(sx, deckY - stiltH * 0.5 - 0.06, sz);
            stilt.castShadow = true;
            group.add(stilt);
          }
        }
      }
    }

    // B) DIRT BERM & JUMP ZONE (土坡): Flow-trail jump flags + exposed roots + trailside markers!
    if (zone === 'dirt' && chunkIdx > 0) {
      // Twin orange jump flags flanking the tabletop jump lip (localT ~ 0.48)
      const jz = zStart - CHUNK_LEN * 0.46;
      const jx = getTrailCenterX(jz);
      for (const side of [-1, 1]) {
        const fx = jx + side * (TRAIL_HALF_WIDTH + 0.15);
        const fy = getGroundHeight(fx, jz);
        const pole = new THREE.Mesh(this.assets.poleGeo, this.assets.trunkMat);
        pole.position.set(fx, fy + 0.72, jz);
        pole.castShadow = true;
        group.add(pole);

        const flag = new THREE.Mesh(this.assets.flagGeo, this.assets.flagMat);
        flag.position.set(fx - side * 0.28, fy + 1.28, jz);
        group.add(flag);
      }

      // Exposed roots across dirt trail
      for (let i = 0; i < 3; i++) {
        const s = chunkIdx * 5000 + i * 31;
        const z = zStart - (0.16 + i * 0.3 + seededRandom(s) * 0.1) * CHUNK_LEN;
        const cx = getTrailCenterX(z);
        const side = i % 2 === 0 ? -1 : 1;
        const rx = cx + side * (0.4 + seededRandom(s + 1) * 1.0);
        const ry = getGroundHeight(rx, z);
        const rootMesh = new THREE.Mesh(this.assets.rootGeo, this.assets.trunkMat);
        rootMesh.scale.set(1, 2.2 + seededRandom(s + 2) * 1.6, 1);
        rootMesh.position.set(rx, ry + 0.015, z);
        rootMesh.rotation.z = Math.PI / 2;
        rootMesh.rotation.y = (seededRandom(s + 3) - 0.5) * 0.55;
        group.add(rootMesh);
      }
    }

    // C) ROCK GARDEN ZONE (岩石): Embedded rideable trail slabs + towering canyon cliff boulders!
    if (zone === 'rock') {
      // Embedded flat-topped granite rock slabs right on the singletrack!
      for (let i = 0; i < 16; i++) {
        const s = chunkIdx * 6000 + i * 23;
        const z = zStart - seededRandom(s) * CHUNK_LEN;
        const cx = getTrailCenterX(z);
        const offsetX = (seededRandom(s + 1) - 0.5) * (TRAIL_HALF_WIDTH * 1.9);
        const rx = cx + offsetX;
        const ry = getGroundHeight(rx, z);

        const slab = new THREE.Mesh(this.assets.rockGeo, this.assets.slabRockMat);
        const sx = 0.55 + seededRandom(s + 2) * 0.95;
        const sz = 0.65 + seededRandom(s + 3) * 1.1;
        slab.scale.set(sx, 0.22 + seededRandom(s + 4) * 0.14, sz);
        slab.position.set(rx, ry - 0.06, z);
        slab.rotation.y = seededRandom(s + 5) * Math.PI;
        slab.receiveShadow = true;
        group.add(slab);
      }

      // Massive dramatic canyon cliff boulders framing both sides of the rock garden!
      for (let i = 0; i < 14; i++) {
        const s = chunkIdx * 7000 + i * 19;
        const side = i % 2 === 0 ? -1 : 1;
        const z = zStart - seededRandom(s) * CHUNK_LEN;
        const cx = getTrailCenterX(z);
        const dist = TRAIL_HALF_WIDTH + 0.9 + seededRandom(s + 1) * 5.2;
        const rx = cx + side * dist;
        const ry = getGroundHeight(rx, z);

        const boulder = new THREE.Mesh(this.assets.rockGeo, this.assets.rockMat);
        const sc = 1.4 + seededRandom(s + 2) * 2.4;
        boulder.scale.set(sc * 1.25, sc * 0.95, sc * 1.1);
        boulder.position.set(rx, ry + sc * 0.35, z);
        boulder.rotation.set(seededRandom(s + 3) * 3, seededRandom(s + 4) * 3, seededRandom(s + 5) * 3);
        boulder.castShadow = true;
        boulder.receiveShadow = true;
        group.add(boulder);
      }
    }

    // 2. Towering Tropical Canopy Trees & Arched Palms
    const treeCount = zone === 'rock' ? 18 : 24;
    for (let i = 0; i < treeCount; i++) {
      const s = chunkIdx * 1000 + i * 17;
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - seededRandom(s + 1) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const distFromTrail = TRAIL_HALF_WIDTH + 2.1 + Math.pow(seededRandom(s + 2), 1.35) * 26;
      const x = cx + side * distFromTrail;
      const y = getGroundHeight(x, z);

      const isPalm = seededRandom(s + 3) < 0.36;
      const tree = isPalm ? this.createPalmTree(s) : this.createRainforestTree(s);
      tree.position.set(x, y - 0.35, z);
      tree.rotation.y = seededRandom(s + 4) * Math.PI * 2;
      group.add(tree);
    }

    // 3. Lush Alpha-Cutout Giant Tropical Ferns
    const fernCount = zone === 'rock' ? 22 : 34;
    for (let i = 0; i < fernCount; i++) {
      const s = chunkIdx * 2000 + i * 13;
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - seededRandom(s + 1) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const distFromTrail = TRAIL_HALF_WIDTH + 0.3 + seededRandom(s + 2) * 11.5;
      const x = cx + side * distFromTrail;
      const y = getGroundHeight(x, z);

      const fern = this.createFernCluster(s);
      fern.position.set(x, y - 0.08, z);
      group.add(fern);
    }

    // 4. Mossy Trailside Boulders
    const rockCount = zone === 'rock' ? 12 : 8;
    for (let i = 0; i < rockCount; i++) {
      const s = chunkIdx * 3000 + i * 29;
      const side = seededRandom(s) > 0.5 ? 1 : -1;
      const z = zStart - seededRandom(s + 1) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const distFromTrail = TRAIL_HALF_WIDTH + 0.35 + seededRandom(s + 2) * 6.5;
      const x = cx + side * distFromTrail;
      const y = getGroundHeight(x, z);

      const rock = new THREE.Mesh(this.assets.rockGeo, this.assets.rockMat);
      const scale = 0.45 + seededRandom(s + 3) * 1.15;
      rock.scale.set(scale * 1.25, scale * 0.68, scale * 1.05);
      rock.position.set(x, y + scale * 0.16, z);
      rock.rotation.set(seededRandom(s + 4) * 3, seededRandom(s + 5) * 3, seededRandom(s + 6) * 3);
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    }

    // 5. Overhead Hanging Jungle Vines & Dappled Sunbeams
    if (chunkIdx % 2 === 0) {
      const s = chunkIdx * 4000 + 7;
      const z = zStart - CHUNK_LEN * (0.3 + seededRandom(s) * 0.4);
      const cx = getTrailCenterX(z);
      const cy = getTrailCenterY(z);

      const beam = new THREE.Mesh(this.assets.beamGeo, this.assets.beamMat);
      beam.position.set(cx + (seededRandom(s + 1) - 0.5) * 5, cy + 12, z);
      beam.rotation.z = 0.28;
      beam.rotation.x = 0.14;
      group.add(beam);

      const vinePts = [
        new THREE.Vector3(cx - 6.5, cy + 9.5, z),
        new THREE.Vector3(cx - 2.0, cy + 5.8, z - 0.5),
        new THREE.Vector3(cx + 2.2, cy + 5.6, z + 0.4),
        new THREE.Vector3(cx + 6.5, cy + 9.8, z),
      ];
      const vineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vinePts), 14, 0.055, 5, false);
      const vine = new THREE.Mesh(vineGeo, this.assets.vineMat);
      vine.userData.disposeGeo = true;
      group.add(vine);
    }

    return group;
  }

  createRainforestTree(seed) {
    const tree = new THREE.Group();
    const h = 10.5 + seededRandom(seed + 10) * 11.5;
    const thickness = 0.7 + seededRandom(seed + 11) * 0.72;
    const lean = (seededRandom(seed + 12) - 0.5) * 0.12;

    const trunk = new THREE.Mesh(this.assets.trunkGeo, this.assets.trunkMat);
    trunk.scale.set(thickness, h, thickness);
    trunk.position.y = h * 0.5;
    trunk.rotation.z = lean;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    for (let b = 0; b < 3; b++) {
      const ang = (b / 3) * Math.PI * 2 + seededRandom(seed + 15 + b);
      const buttress = new THREE.Mesh(this.assets.buttressGeo, this.assets.trunkMat);
      buttress.scale.set(thickness * 0.7, 1.0, thickness * 0.7);
      buttress.position.set(Math.cos(ang) * 0.35 * thickness, 0.9, Math.sin(ang) * 0.35 * thickness);
      buttress.rotation.z = -Math.cos(ang) * 0.35;
      buttress.rotation.x = Math.sin(ang) * 0.35;
      tree.add(buttress);
    }

    const topX = -Math.sin(lean) * h * 0.9;
    const topY = Math.cos(lean) * h * 0.92;

    const clusterCount = 3;
    for (let c = 0; c < clusterCount; c++) {
      const ang = (c / clusterCount) * Math.PI * 2 + seededRandom(seed + 20 + c);
      const spread = 1.6 + seededRandom(seed + 25 + c) * 2.0;
      const cx = topX + Math.cos(ang) * spread;
      const cy = topY - 1.2 + c * 1.15;
      const cz = Math.sin(ang) * spread;

      const branch = new THREE.Mesh(this.assets.branchGeo, this.assets.trunkMat);
      branch.scale.set(thickness * 0.7, spread * 1.25, thickness * 0.7);
      branch.position.set((topX + cx) * 0.5, (topY - 2.0 + cy) * 0.5, cz * 0.5);
      branch.rotation.z = -Math.cos(ang) * 0.75;
      branch.rotation.x = Math.sin(ang) * 0.75;
      tree.add(branch);

      const scale = 0.85 + seededRandom(seed + 30 + c) * 0.65;
      const core = new THREE.Mesh(this.assets.canopyCoreGeo, this.assets.canopyCoreMat);
      core.scale.set(scale * 1.2, scale * 0.65, scale * 1.2);
      core.position.set(cx, cy, cz);
      core.castShadow = true;
      tree.add(core);

      const cardMat = this.assets.canopyCardMats[Math.floor(seededRandom(seed + 35 + c) * this.assets.canopyCardMats.length)];
      for (let k = 0; k < 3; k++) {
        const card = new THREE.Mesh(this.assets.canopyCardGeo, cardMat);
        card.scale.setScalar(scale * 1.15);
        card.position.set(cx, cy + 0.2, cz);
        card.rotation.y = (k / 3) * Math.PI + seededRandom(seed + 40 + k);
        card.rotation.x = (k === 2 ? Math.PI * 0.42 : 0.22);
        tree.add(card);
      }
    }

    return tree;
  }

  createPalmTree(seed) {
    const palm = new THREE.Group();
    const h = 6.5 + seededRandom(seed + 60) * 5.8;
    const lean = (seededRandom(seed + 61) - 0.5) * 0.26;

    const trunk = new THREE.Mesh(this.assets.trunkGeo, this.assets.palmTrunkMat);
    trunk.scale.set(0.38, h, 0.38);
    trunk.position.y = h * 0.5;
    trunk.rotation.z = lean;
    trunk.castShadow = true;
    palm.add(trunk);

    const topX = -Math.sin(lean) * h * 0.88;
    const topY = Math.cos(lean) * h * 0.96;
    const frondCount = 8;

    for (let f = 0; f < frondCount; f++) {
      const angle = (f / frondCount) * Math.PI * 2 + seededRandom(seed + 63 + f) * 0.3;
      const frond = new THREE.Mesh(this.assets.palmFrondGeo, this.assets.palmFrondMat);
      const s = 0.85 + seededRandom(seed + 68 + f) * 0.35;
      frond.scale.setScalar(s);
      frond.position.set(topX, topY, 0);
      frond.rotation.y = angle;
      frond.rotation.x = (f % 2 === 0 ? -0.18 : 0.08);
      palm.add(frond);
    }

    return palm;
  }

  createFernCluster(seed) {
    const cluster = new THREE.Group();
    const scale = 0.65 + seededRandom(seed + 70) * 0.85;
    const mat = this.assets.fernMats[Math.floor(seededRandom(seed + 71) * this.assets.fernMats.length)];
    const fronds = 6;

    for (let i = 0; i < fronds; i++) {
      const angle = (i / fronds) * Math.PI * 2 + seededRandom(seed + 72 + i) * 0.45;
      const frond = new THREE.Mesh(this.assets.fernFrondGeo, mat);
      frond.scale.setScalar(scale * (0.85 + seededRandom(seed + 78 + i) * 0.3));
      frond.rotation.y = angle;
      frond.rotation.x = 0.12 + seededRandom(seed + 82 + i) * 0.22;
      cluster.add(frond);
    }
    return cluster;
  }
}
