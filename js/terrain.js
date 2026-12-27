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

export function getTerrainHeight(x, z) {
  const cx = getTrailCenterX(z);
  const cy = getTrailCenterY(z);
  const dx = x - cx;
  const absDx = Math.abs(dx);
  const curv = getTrailCurvature(z);

  // Banked berm on outer edge of turns
  const bermTilt = THREE.MathUtils.clamp(-curv * 9.5, -0.35, 0.35);
  const bermY = dx * bermTilt * THREE.MathUtils.smoothstep(absDx, 0.4, TRAIL_HALF_WIDTH + 1.2);

  if (absDx <= TRAIL_HALF_WIDTH) {
    const microBump =
      Math.sin(z * 1.35 + x * 0.9) * 0.045 +
      Math.cos(z * 0.52) * 0.06;
    return cy + bermY + microBump;
  }

  const outside = absDx - TRAIL_HALF_WIDTH;
  const hillRise =
    Math.pow(outside * 0.26, 1.38) * 1.55 +
    Math.sin(x * 0.19 + z * 0.11) * Math.min(2.4, outside * 0.22) +
    Math.cos(z * 0.07 - x * 0.14) * Math.min(1.8, outside * 0.16);

  return cy + bermY + hillRise;
}

/**
 * Creates a gracefully arched botanical frond geometry (for realistic palms & ferns!).
 */
function createArchedFrondGeometry(width, length, droop = 0.42) {
  const geo = new THREE.PlaneGeometry(width, length, 2, 7);
  // Shift pivot to base of stem (y = 0 -> y = length)
  geo.translate(0, length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / length;
    // Graceful outward arch & downward droop along Z
    const archZ = t * length * 0.72;
    const archY = Math.sin(t * Math.PI * 0.72) * length * 0.58 - t * t * length * droop;
    // Slight V-fold across leaf width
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
    new THREE.MeshStandardMaterial({
      map: canopyLeafTex,
      color: 0x9ef0a8,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.76,
    }),
    new THREE.MeshStandardMaterial({
      map: canopyLeafTex,
      color: 0xbef7a0,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.74,
    }),
    new THREE.MeshStandardMaterial({
      map: canopyLeafTex,
      color: 0x76d68e,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.78,
    }),
  ];

  const canopyCoreMat = new THREE.MeshStandardMaterial({
    color: 0x16532c,
    roughness: 0.88,
  });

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
    roughness: 0.88,
    metalness: 0.04,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.86,
  });

  const vineMat = new THREE.MeshStandardMaterial({
    color: 0x265c29,
    roughness: 0.85,
  });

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
    woodMat,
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

    // 1. High-Resolution Smooth Trail & Canyon Terrain Mesh
    const segX = 44;
    const segZ = 28;
    const positions = [];
    const colors = [];
    const uvs = [];
    const indices = [];

    const cRut = new THREE.Color(0xdcb88b);
    const cTrail = new THREE.Color(0xbc8f61);
    const cEdge = new THREE.Color(0x6b7c42);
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
        const y = getTerrainHeight(x, z);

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

    // 2. Towering Tropical Canopy Trees & Arched Palms
    const treeCount = 24;
    for (let i = 0; i < treeCount; i++) {
      const s = chunkIdx * 1000 + i * 17;
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - seededRandom(s + 1) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const distFromTrail = TRAIL_HALF_WIDTH + 1.9 + Math.pow(seededRandom(s + 2), 1.35) * 26;
      const x = cx + side * distFromTrail;
      const y = getTerrainHeight(x, z);

      const isPalm = seededRandom(s + 3) < 0.36;
      const tree = isPalm ? this.createPalmTree(s) : this.createRainforestTree(s);
      tree.position.set(x, y - 0.35, z);
      tree.rotation.y = seededRandom(s + 4) * Math.PI * 2;
      group.add(tree);
    }

    // 3. Lush Alpha-Cutout Giant Tropical Ferns lining both trail edges
    const fernCount = 34;
    for (let i = 0; i < fernCount; i++) {
      const s = chunkIdx * 2000 + i * 13;
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - seededRandom(s + 1) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const distFromTrail = TRAIL_HALF_WIDTH + 0.25 + seededRandom(s + 2) * 11.5;
      const x = cx + side * distFromTrail;
      const y = getTerrainHeight(x, z);

      const fern = this.createFernCluster(s);
      fern.position.set(x, y - 0.08, z);
      group.add(fern);
    }

    // 4. Mossy Textured Boulders along the singletrack banks
    const rockCount = 9;
    for (let i = 0; i < rockCount; i++) {
      const s = chunkIdx * 3000 + i * 29;
      const side = seededRandom(s) > 0.5 ? 1 : -1;
      const z = zStart - seededRandom(s + 1) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const distFromTrail = TRAIL_HALF_WIDTH + 0.3 + seededRandom(s + 2) * 6.5;
      const x = cx + side * distFromTrail;
      const y = getTerrainHeight(x, z);

      const rock = new THREE.Mesh(this.assets.rockGeo, this.assets.rockMat);
      const scale = 0.45 + seededRandom(s + 3) * 1.15;
      rock.scale.set(scale * 1.25, scale * 0.68, scale * 1.05);
      rock.position.set(x, y + scale * 0.16, z);
      rock.rotation.set(seededRandom(s + 4) * 3, seededRandom(s + 5) * 3, seededRandom(s + 6) * 3);
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    }

    // 5. 3D Exposed Tree Roots crossing the dirt trail!
    const rootCount = 3;
    for (let i = 0; i < rootCount; i++) {
      const s = chunkIdx * 5000 + i * 31;
      const z = zStart - (0.18 + i * 0.28 + seededRandom(s) * 0.12) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const side = i % 2 === 0 ? -1 : 1;
      const rx = cx + side * (0.4 + seededRandom(s + 1) * 1.1);
      const ry = getTerrainHeight(rx, z);
      const rootLen = 2.4 + seededRandom(s + 2) * 1.8;

      const rootMesh = new THREE.Mesh(this.assets.rootGeo, this.assets.trunkMat);
      rootMesh.scale.set(1, rootLen, 1);
      rootMesh.position.set(rx, ry + 0.015, z);
      rootMesh.rotation.z = Math.PI / 2;
      rootMesh.rotation.y = (seededRandom(s + 3) - 0.5) * 0.55;
      rootMesh.receiveShadow = true;
      group.add(rootMesh);
    }

    // 6. Occasional North-Shore Wooden Plank Bridge Section (every 3rd chunk after start)
    if (chunkIdx > 0 && chunkIdx % 3 === 1) {
      const bz = zStart - CHUNK_LEN * 0.5;
      const bx = getTrailCenterX(bz);
      const by = getTerrainHeight(bx, bz);
      const slopeX = getTrailSlopeX(bz);
      const yAhead = getTerrainHeight(getTrailCenterX(bz - 3), bz - 3);
      const yBehind = getTerrainHeight(getTrailCenterX(bz + 3), bz + 3);
      const pitch = Math.atan2(yAhead - yBehind, 6);

      const bridge = new THREE.Group();
      bridge.position.set(bx, by + 0.05, bz);
      bridge.rotation.order = 'YXZ';
      bridge.rotation.set(pitch, -Math.atan(slopeX), 0);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 6.2), this.assets.woodMat);
      deck.receiveShadow = true;
      bridge.add(deck);
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 6.2), this.assets.woodMat);
        rail.position.set(side * 1.24, 0.07, 0);
        rail.castShadow = true;
        bridge.add(rail);
      }
      group.add(bridge);
    }

    // 7. Overhead Hanging Jungle Vines & Dappled Sunbeams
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

      // Draped jungle vine arching high over the trail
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

  /**
   * Lush rainforest canopy tree with textured bark, buttress roots, forked branches,
   * and layered alpha-cutout leafy crown clusters.
   */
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

    // Flared buttress roots gripping the hillside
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

    // Forked upper limbs + Alpha-cutout leafy foliage clusters
    const clusterCount = 3;
    for (let c = 0; c < clusterCount; c++) {
      const ang = (c / clusterCount) * Math.PI * 2 + seededRandom(seed + 20 + c);
      const spread = 1.6 + seededRandom(seed + 25 + c) * 2.0;
      const cx = topX + Math.cos(ang) * spread;
      const cy = topY - 1.2 + c * 1.15;
      const cz = Math.sin(ang) * spread;

      // Branch limb
      const branch = new THREE.Mesh(this.assets.branchGeo, this.assets.trunkMat);
      branch.scale.set(thickness * 0.7, spread * 1.25, thickness * 0.7);
      branch.position.set((topX + cx) * 0.5, (topY - 2.0 + cy) * 0.5, cz * 0.5);
      branch.rotation.z = -Math.cos(ang) * 0.75;
      branch.rotation.x = Math.sin(ang) * 0.75;
      tree.add(branch);

      // Shaded foliage core + 3 crossed high-detail leafy cards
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

  /**
   * Tropical palm tree with curved trunk and 8 gracefully arched alpha-cutout palm fronds.
   */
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

  /**
   * Giant feathery tropical fern bush using arched alpha-cutout fern fronds.
   */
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
