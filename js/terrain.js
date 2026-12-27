import * as THREE from 'three';
import { getTrailTexture } from './textures.js';

export const CHUNK_LEN = 32;
export const CHUNK_WIDTH = 76;
export const TRAIL_HALF_WIDTH = 2.75;

/**
 * Deterministic pseudo-random generator for consistent chunk decoration.
 */
function seededRandom(seed) {
  let s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Continuous analytical trail centerline X as a function of Z (forward is -Z).
 */
export function getTrailCenterX(z) {
  const d = -z;
  // Keep the starting trailhead (d < 15) relatively straight for the garage showcase
  const startEase = THREE.MathUtils.smoothstep(d, 4, 28);
  const curve =
    Math.sin(d * 0.024) * 11.5 +
    Math.sin(d * 0.058 + 1.4) * 4.8 +
    Math.cos(d * 0.011 - 0.6) * 8.0;
  return curve * startEase;
}

/**
 * First derivative dX/d(-Z) to know trail heading angle.
 */
export function getTrailSlopeX(z) {
  const eps = 0.5;
  return (getTrailCenterX(z - eps) - getTrailCenterX(z + eps)) / (2 * eps);
}

/**
 * Second derivative for banking berms on corners.
 */
export function getTrailCurvature(z) {
  const eps = 1.2;
  const x0 = getTrailCenterX(z + eps);
  const x1 = getTrailCenterX(z);
  const x2 = getTrailCenterX(z - eps);
  return (x2 - 2 * x1 + x0) / (eps * eps);
}

/**
 * Continuous downhill elevation along the trail centerline.
 */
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
 * Exact terrain height at any world (x, z) including trail bed, banked berms,
 * root ripples, and surrounding jungle canyon hillsides.
 */
export function getTerrainHeight(x, z) {
  const cx = getTrailCenterX(z);
  const cy = getTrailCenterY(z);
  const dx = x - cx;
  const absDx = Math.abs(dx);
  const curv = getTrailCurvature(z);

  // Subtle banked berm on outer edge of turns
  const bermTilt = THREE.MathUtils.clamp(-curv * 9.5, -0.35, 0.35);
  const bermY = dx * bermTilt * THREE.MathUtils.smoothstep(absDx, 0.4, TRAIL_HALF_WIDTH + 1.2);

  if (absDx <= TRAIL_HALF_WIDTH) {
    // Packed dirt singletrack with tiny organic root ripples
    const microBump =
      Math.sin(z * 1.35 + x * 0.9) * 0.045 +
      Math.cos(z * 0.52) * 0.06;
    return cy + bermY + microBump;
  }

  // Smooth rise into lush jungle canyon walls outside the trail
  const outside = absDx - TRAIL_HALF_WIDTH;
  const hillRise =
    Math.pow(outside * 0.26, 1.38) * 1.55 +
    Math.sin(x * 0.19 + z * 0.11) * Math.min(2.4, outside * 0.22) +
    Math.cos(z * 0.07 - x * 0.14) * Math.min(1.8, outside * 0.16);

  return cy + bermY + hillRise;
}

/**
 * Shared reusable geometries & materials for blazing-fast 60fps chunk generation.
 */
function createSharedAssets() {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x624a34, roughness: 0.9 });
  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: 0x165b33, roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ color: 0x1e743f, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x2b8a44, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0x3da34d, roughness: 0.76 }),
  ];
  const fernMat = new THREE.MeshStandardMaterial({
    color: 0x3b9c3e,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x576359,
    roughness: 0.9,
    flatShading: true,
  });
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x245c2a, roughness: 0.85 });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff7cc,
    transparent: true,
    opacity: 0.075,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const terrainMat = new THREE.MeshStandardMaterial({
    map: getTrailTexture(),
    vertexColors: true,
    roughness: 0.93,
    metalness: 0.02,
  });

  return {
    trunkMat,
    palmTrunkMat,
    foliageMats,
    fernMat,
    rockMat,
    vineMat,
    beamMat,
    terrainMat,
    canopyGeo: new THREE.DodecahedronGeometry(1, 1),
    rockGeo: new THREE.DodecahedronGeometry(1, 0),
    trunkGeo: new THREE.CylinderGeometry(0.28, 0.55, 1, 7),
    fernLeafGeo: new THREE.ConeGeometry(0.32, 1.7, 4),
    beamGeo: new THREE.ConeGeometry(3.2, 28, 8, 1, true),
  };
}

/**
 * Manages the infinite scrolling jungle chunks, trees, ferns, boulders, and sunbeams.
 */
export class JungleTerrainManager {
  constructor(scene) {
    this.scene = scene;
    this.assets = createSharedAssets();
    this.chunks = new Map();
    this.chunkGroup = new THREE.Group();
    this.scene.add(this.chunkGroup);

    // Pre-generate initial chunks around z = 0
    this.update(0);
  }

  /**
   * Keeps chunks populated around the rider's current Z position.
   */
  update(riderZ) {
    const currentChunkIdx = Math.floor(-riderZ / CHUNK_LEN);
    const minIdx = currentChunkIdx - 2;
    const maxIdx = currentChunkIdx + 6;

    // Remove old chunks far behind
    for (const [idx, group] of this.chunks.entries()) {
      if (idx < minIdx || idx > maxIdx) {
        this.disposeChunk(group);
        this.chunkGroup.remove(group);
        this.chunks.delete(idx);
      }
    }

    // Create new chunks ahead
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

    // 1. Terrain Mesh
    const segX = 28;
    const segZ = 18;
    const positions = [];
    const colors = [];
    const uvs = [];
    const indices = [];

    const cTrail = new THREE.Color(0xb88b5e);
    const cRut = new THREE.Color(0xd4a978);
    const cMoss = new THREE.Color(0x3f7a38);
    const cJungle = new THREE.Color(0x285c2d);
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
        uvs.push(localX * 0.16, -z * 0.16);

        const absDx = Math.abs(localX);
        if (absDx < 0.85) {
          tmpColor.copy(cRut);
        } else if (absDx < TRAIL_HALF_WIDTH) {
          const f = (absDx - 0.85) / (TRAIL_HALF_WIDTH - 0.85);
          tmpColor.copy(cRut).lerp(cTrail, f);
        } else if (absDx < TRAIL_HALF_WIDTH + 3.2) {
          const f = (absDx - TRAIL_HALF_WIDTH) / 3.2;
          tmpColor.copy(cTrail).lerp(cMoss, f);
        } else {
          const f = Math.min(1, (absDx - TRAIL_HALF_WIDTH - 3.2) / 14);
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

    // 2. Jungle Trees (dense canopy corridor on both sides of trail)
    const treeCount = 26;
    for (let i = 0; i < treeCount; i++) {
      const s = chunkIdx * 1000 + i * 17;
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - seededRandom(s + 1) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const distFromTrail = TRAIL_HALF_WIDTH + 1.8 + Math.pow(seededRandom(s + 2), 1.35) * 26;
      const x = cx + side * distFromTrail;
      const y = getTerrainHeight(x, z);

      const isPalm = seededRandom(s + 3) < 0.34;
      const tree = isPalm ? this.createPalmTree(s) : this.createCanopyTree(s);
      tree.position.set(x, y - 0.35, z);
      tree.rotation.y = seededRandom(s + 4) * Math.PI * 2;
      group.add(tree);
    }

    // 3. Giant Trailside Ferns & Tropical Bushes
    const fernCount = 34;
    for (let i = 0; i < fernCount; i++) {
      const s = chunkIdx * 2000 + i * 13;
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - seededRandom(s + 1) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const distFromTrail = TRAIL_HALF_WIDTH + 0.4 + seededRandom(s + 2) * 10.5;
      const x = cx + side * distFromTrail;
      const y = getTerrainHeight(x, z);

      const fern = this.createFernCluster(s);
      fern.position.set(x, y - 0.05, z);
      group.add(fern);
    }

    // 4. Mossy Boulders along the trail edges
    const rockCount = 8;
    for (let i = 0; i < rockCount; i++) {
      const s = chunkIdx * 3000 + i * 29;
      const side = seededRandom(s) > 0.5 ? 1 : -1;
      const z = zStart - seededRandom(s + 1) * CHUNK_LEN;
      const cx = getTrailCenterX(z);
      const distFromTrail = TRAIL_HALF_WIDTH + 0.35 + seededRandom(s + 2) * 6.5;
      const x = cx + side * distFromTrail;
      const y = getTerrainHeight(x, z);

      const rock = new THREE.Mesh(this.assets.rockGeo, this.assets.rockMat);
      const scale = 0.45 + seededRandom(s + 3) * 1.15;
      rock.scale.set(scale * 1.2, scale * 0.72, scale);
      rock.position.set(x, y + scale * 0.18, z);
      rock.rotation.set(seededRandom(s + 4), seededRandom(s + 5), seededRandom(s + 6));
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    }

    // 5. Dappled Sunlight Shafts (God Rays) piercing through the canopy
    if (chunkIdx % 2 === 0) {
      const s = chunkIdx * 4000 + 7;
      const z = zStart - CHUNK_LEN * (0.3 + seededRandom(s) * 0.4);
      const cx = getTrailCenterX(z);
      const cy = getTrailCenterY(z);
      const beam = new THREE.Mesh(this.assets.beamGeo, this.assets.beamMat);
      beam.position.set(cx + (seededRandom(s + 1) - 0.5) * 6, cy + 12, z);
      beam.rotation.z = 0.28;
      beam.rotation.x = 0.14;
      group.add(beam);
    }

    return group;
  }

  createCanopyTree(seed) {
    const tree = new THREE.Group();
    const h = 9.5 + seededRandom(seed + 10) * 11.5;
    const thickness = 0.65 + seededRandom(seed + 11) * 0.75;

    const trunk = new THREE.Mesh(this.assets.trunkGeo, this.assets.trunkMat);
    trunk.scale.set(thickness, h, thickness);
    trunk.position.y = h * 0.5;
    trunk.rotation.z = (seededRandom(seed + 12) - 0.5) * 0.12;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // 2 to 3 layered foliage crowns
    const crownCount = 2 + Math.floor(seededRandom(seed + 13) * 2);
    for (let c = 0; c < crownCount; c++) {
      const mat = this.assets.foliageMats[Math.floor(seededRandom(seed + 20 + c) * this.assets.foliageMats.length)];
      const crown = new THREE.Mesh(this.assets.canopyGeo, mat);
      const rad = (2.4 + seededRandom(seed + 30 + c) * 2.6) * (1 - c * 0.12);
      crown.scale.set(rad * 1.15, rad * 0.68, rad * 1.15);
      crown.position.set(
        (seededRandom(seed + 40 + c) - 0.5) * 2.2,
        h * (0.76 + c * 0.14),
        (seededRandom(seed + 50 + c) - 0.5) * 2.2
      );
      crown.castShadow = true;
      tree.add(crown);
    }

    return tree;
  }

  createPalmTree(seed) {
    const palm = new THREE.Group();
    const h = 6.5 + seededRandom(seed + 60) * 6.0;
    const lean = (seededRandom(seed + 61) - 0.5) * 0.24;

    const trunk = new THREE.Mesh(this.assets.trunkGeo, this.assets.palmTrunkMat);
    trunk.scale.set(0.42, h, 0.42);
    trunk.position.y = h * 0.5;
    trunk.rotation.z = lean;
    trunk.castShadow = true;
    palm.add(trunk);

    const topX = -Math.sin(lean) * h * 0.85;
    const topY = Math.cos(lean) * h * 0.96;
    const frondCount = 6;
    const mat = this.assets.foliageMats[2 + (Math.floor(seededRandom(seed + 62) * 2))];

    for (let f = 0; f < frondCount; f++) {
      const angle = (f / frondCount) * Math.PI * 2 + seededRandom(seed + 63);
      const frond = new THREE.Mesh(this.assets.fernLeafGeo, mat);
      frond.scale.set(1.6, 2.2, 0.28);
      frond.position.set(
        topX + Math.cos(angle) * 1.5,
        topY - 0.15,
        Math.sin(angle) * 1.5
      );
      frond.rotation.y = -angle;
      frond.rotation.z = -1.25;
      palm.add(frond);
    }

    return palm;
  }

  createFernCluster(seed) {
    const cluster = new THREE.Group();
    const scale = 0.65 + seededRandom(seed + 70) * 0.9;
    const leaves = 5;
    for (let i = 0; i < leaves; i++) {
      const angle = (i / leaves) * Math.PI * 2 + seededRandom(seed + 71 + i) * 0.4;
      const leaf = new THREE.Mesh(this.assets.fernLeafGeo, this.assets.fernMat);
      leaf.scale.set(0.95 * scale, 1.0 * scale, 0.18 * scale);
      leaf.position.set(Math.cos(angle) * 0.45 * scale, 0.42 * scale, Math.sin(angle) * 0.45 * scale);
      leaf.rotation.y = -angle;
      leaf.rotation.z = -0.95;
      cluster.add(leaf);
    }
    return cluster;
  }
}
