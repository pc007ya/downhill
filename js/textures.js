import * as THREE from 'three';

const jerseyTexCache = new Map();
const cache = {};

/**
 * Generates high-res 1024x1024 pro MTB jersey CanvasTexture with fabric weave,
 * collar, seams, vent panels, graphic patterns, and racing typography.
 */
export function getJerseyTexture(jersey) {
  if (jerseyTexCache.has(jersey.id)) {
    return jerseyTexCache.get(jersey.id);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Rich base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, jersey.primary);
  grad.addColorStop(0.55, jersey.secondary);
  grad.addColorStop(1, jersey.primary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Pattern graphics per jersey
  ctx.save();
  if (jersey.pattern === 'chevron') {
    // Botanical emerald racing chevrons + leaf silhouettes
    for (let y = 120; y < 860; y += 140) {
      ctx.fillStyle = jersey.accent;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y + 115);
      ctx.lineTo(1024, y);
      ctx.lineTo(1024, y + 36);
      ctx.lineTo(512, y + 151);
      ctx.lineTo(0, y + 36);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#022c22';
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.moveTo(0, y + 48);
      ctx.lineTo(512, y + 163);
      ctx.lineTo(1024, y + 48);
      ctx.lineTo(1024, y + 66);
      ctx.lineTo(512, y + 181);
      ctx.lineTo(0, y + 66);
      ctx.closePath();
      ctx.fill();
    }
  } else if (jersey.pattern === 'racing') {
    // Volcanic sharp speed slashes & twin racing stripes
    ctx.fillStyle = '#180505';
    ctx.globalAlpha = 0.35;
    for (let i = -300; i < 1200; i += 110) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 48, 0);
      ctx.lineTo(i + 320, 1024);
      ctx.lineTo(i + 272, 1024);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = jersey.accent;
    ctx.fillRect(458, 0, 34, 1024);
    ctx.fillRect(532, 0, 34, 1024);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(504, 0, 16, 1024);
  } else if (jersey.pattern === 'geo') {
    // Electric Cyan faceted alpine camo
    for (let x = 0; x < 1024; x += 96) {
      for (let y = 0; y < 1024; y += 96) {
        const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const v = hash - Math.floor(hash);
        ctx.fillStyle = v > 0.5 ? jersey.accent : '#020617';
        ctx.globalAlpha = 0.2 + v * 0.28;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 96, y + (v > 0.5 ? 48 : 0));
        ctx.lineTo(x + 48, y + 96);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = jersey.accent;
    ctx.fillRect(0, 340, 1024, 34);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 386, 1024, 12);
  } else if (jersey.pattern === 'pinstripe') {
    // Stealth Carbon fiber diagonal weave + gold foil trim
    ctx.fillStyle = '#27272a';
    for (let y = 0; y < 1024; y += 16) {
      for (let x = (y % 32 === 0 ? 0 : 16); x < 1024; x += 32) {
        ctx.fillRect(x, y, 16, 8);
      }
    }
    ctx.strokeStyle = jersey.accent;
    for (let x = 64; x < 1024; x += 96) {
      ctx.lineWidth = (x === 448 || x === 544) ? 10 : 3;
      ctx.globalAlpha = (x === 448 || x === 544) ? 0.95 : 0.35;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1024);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = jersey.accent;
    ctx.fillRect(0, 310, 1024, 16);
    ctx.fillRect(0, 690, 1024, 10);
  } else if (jersey.pattern === 'wave') {
    // Sunset synthwave mountain bands
    for (let band = 0; band < 7; band++) {
      ctx.fillStyle = band % 2 === 0 ? jersey.accent : jersey.secondary;
      ctx.globalAlpha = 0.58;
      ctx.beginPath();
      const baseY = 160 + band * 110;
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= 1024; x += 32) {
        ctx.lineTo(x, baseY + Math.sin((x / 1024) * Math.PI * 4 + band * 0.9) * 34);
      }
      ctx.lineTo(1024, baseY + 56);
      ctx.lineTo(0, baseY + 56);
      ctx.closePath();
      ctx.fill();
    }
  } else if (jersey.pattern === 'topo') {
    // Desert Ochre topographic elevation contours
    ctx.strokeStyle = jersey.accent;
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.65;
    for (let r = 60; r < 620; r += 52) {
      ctx.beginPath();
      ctx.ellipse(512, 460, r * 1.18, r * 0.64, 0.18, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    for (let r = 40; r < 420; r += 48) {
      ctx.beginPath();
      ctx.ellipse(220, 780, r, r * 0.55, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Side breathable vent panels (left & right seams of cylinder UV)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(0, 0, 74, 1024);
  ctx.fillRect(950, 0, 74, 1024);
  ctx.fillRect(470, 0, 84, 1024);

  // Subtle fabric micro-mesh dots
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 1024; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < 1024; x += 8) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Collar band at top & waist gripper band at bottom
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 1024, 58);
  ctx.fillStyle = jersey.accent;
  ctx.fillRect(0, 58, 1024, 14);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 966, 1024, 58);

  // Back & Front pro racing emblem panels
  const drawBadge = (cx, cy, label, num) => {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.roundRect(cx - 125, cy - 72, 250, 144, 18);
    ctx.fill();
    ctx.strokeStyle = jersey.accent;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy - 18);

    ctx.fillStyle = jersey.accent;
    ctx.font = '800 32px Outfit, sans-serif';
    ctx.fillText(num, cx, cy + 36);
    ctx.restore();
  };
  drawBadge(256, 440, 'DOWNHILL', 'PRO // 01');
  drawBadge(768, 440, 'JUNGLE', 'MTB // 26');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  jerseyTexCache.set(jersey.id, texture);
  return texture;
}

/**
 * Shared fabric bump texture for jerseys & shorts.
 */
export function getFabricBumpTexture() {
  if (cache.fabricBump) return cache.fabricBump;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const bright = ((x + y) % 8 === 0) ? 155 : 105;
      ctx.fillStyle = `rgb(${bright},${bright},${bright})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  cache.fabricBump = tex;
  return tex;
}

/**
 * High-res 1024x1024 PBR jungle trail textures: diffuse + bump + roughness.
 */
export function getTrailTextures() {
  if (cache.trail) return cache.trail;

  const size = 1024;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const dCtx = diffCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  // Rich tropical clay soil base
  dCtx.fillStyle = '#6a4b30';
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  // Damp organic soil patches & tire tracks
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 18 + Math.random() * 64;
    const damp = Math.random() < 0.35;
    const g = dCtx.createRadialGradient(x, y, 2, x, y, rad);
    if (damp) {
      g.addColorStop(0, 'rgba(66, 44, 26, 0.36)');
      g.addColorStop(1, 'rgba(66, 44, 26, 0)');
    } else {
      g.addColorStop(0, 'rgba(138, 102, 68, 0.25)');
      g.addColorStop(1, 'rgba(138, 102, 68, 0)');
    }
    dCtx.fillStyle = g;
    dCtx.beginPath();
    dCtx.arc(x, y, rad, 0, Math.PI * 2);
    dCtx.fill();

    if (damp) {
      // Damp soil is shinier (lower roughness)
      rCtx.fillStyle = 'rgba(110, 110, 110, 0.35)';
      rCtx.beginPath();
      rCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  // Subtle longitudinal MTB tire ruts
  for (let x = 220; x <= 800; x += 290) {
    dCtx.fillStyle = 'rgba(54, 36, 20, 0.22)';
    dCtx.fillRect(x, 0, 72, size);
    bCtx.fillStyle = 'rgba(60, 60, 60, 0.4)';
    bCtx.fillRect(x, 0, 72, size);
  }

  // Crisp gravel pebbles, roots & soil micro-grain
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 4.2;
    const t = Math.random();
    if (t < 0.35) {
      dCtx.fillStyle = 'rgba(42, 26, 14, 0.42)';
      bCtx.fillStyle = 'rgba(50, 50, 50, 0.5)';
    } else if (t < 0.72) {
      dCtx.fillStyle = 'rgba(155, 118, 82, 0.38)';
      bCtx.fillStyle = 'rgba(215, 215, 215, 0.55)';
    } else if (t < 0.9) {
      // Small forest stones
      dCtx.fillStyle = 'rgba(128, 124, 116, 0.55)';
      bCtx.fillStyle = 'rgba(240, 240, 240, 0.75)';
    } else {
      // Moss specks & fallen leaves
      dCtx.fillStyle = Math.random() > 0.5 ? 'rgba(72, 118, 48, 0.5)' : 'rgba(136, 92, 36, 0.45)';
      bCtx.fillStyle = 'rgba(175, 175, 175, 0.4)';
    }
    dCtx.beginPath();
    dCtx.arc(x, y, r, 0, Math.PI * 2);
    dCtx.fill();
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  cache.trail = { map, bumpMap, roughnessMap };
  return cache.trail;
}

/**
 * Procedural tropical tree bark diffuse + bump texture with mossy streaks.
 */
export function getBarkTextures() {
  if (cache.bark) return cache.bark;

  const w = 512, h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bCtx = bc.getContext('2d');

  ctx.fillStyle = '#4e3927';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Vertical bark furrows
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * w;
    const width = 2 + Math.random() * 10;
    const dark = Math.random() < 0.55;
    ctx.fillStyle = dark ? 'rgba(32, 20, 12, 0.45)' : 'rgba(112, 86, 62, 0.32)';
    ctx.fillRect(x, 0, width, h);
    bCtx.fillStyle = dark ? 'rgba(35, 35, 35, 0.6)' : 'rgba(215, 215, 215, 0.5)';
    bCtx.fillRect(x, 0, width, h);
  }

  // Tropical green moss patches on lower bark
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const rx = 12 + Math.random() * 28;
    const ry = 22 + Math.random() * 56;
    ctx.fillStyle = 'rgba(58, 108, 46, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 4);

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 4);

  cache.bark = { map, bumpMap };
  return cache.bark;
}

/**
 * Alpha-cutout tropical fern / palm frond texture (crisp serrated leaflets!).
 */
export function getFrondTexture(tint = '#3ca646', tipTint = '#74c64f') {
  const key = `frond_${tint}_${tipTint}`;
  if (cache[key]) return cache[key];

  const w = 512, h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Central stem (rachis)
  const stemGrad = ctx.createLinearGradient(256, 500, 256, 18);
  stemGrad.addColorStop(0, '#2a5a24');
  stemGrad.addColorStop(1, tipTint);
  ctx.strokeStyle = stemGrad;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 504);
  ctx.lineTo(256, 20);
  ctx.stroke();

  // Pairs of feathery leaflets (pinnae)
  const pairs = 15;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = 472 - t * 428;
    const span = Math.sin(t * Math.PI * 0.88 + 0.18) * 215;
    const leafW = 14 + (1 - t * 0.55) * 14;

    for (const side of [-1, 1]) {
      const grad = ctx.createLinearGradient(256, y, 256 + side * span, y - 42);
      grad.addColorStop(0, tint);
      grad.addColorStop(0.75, tipTint);
      grad.addColorStop(1, '#a3e635');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(256, y + leafW * 0.35);
      ctx.quadraticCurveTo(
        256 + side * span * 0.55,
        y - leafW * 1.1,
        256 + side * span,
        y - 38
      );
      ctx.quadraticCurveTo(
        256 + side * span * 0.52,
        y + leafW * 0.5,
        256,
        y - leafW * 0.35
      );
      ctx.closePath();
      ctx.fill();

      // Subtle central leaflet vein
      ctx.strokeStyle = 'rgba(215, 255, 160, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(256, y);
      ctx.lineTo(256 + side * span * 0.85, y - 32);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache[key] = tex;
  return tex;
}

/**
 * Alpha-cutout lush leafy tree-canopy cluster texture for realistic rainforest crowns!
 */
export function getCanopyLeafTexture() {
  if (cache.canopyLeaf) return cache.canopyLeaf;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const greens = ['#14532d', '#166534', '#15803d', '#228b3b', '#36a244', '#52b848'];
  for (let i = 0; i < 165; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * 195;
    const cx = 256 + Math.cos(angle) * dist;
    const cy = 256 + Math.sin(angle) * dist;
    const rot = Math.random() * Math.PI * 2;
    const rx = 24 + Math.random() * 28;
    const ry = 10 + Math.random() * 14;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = greens[Math.floor(Math.random() * greens.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(187, 247, 208, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.7, 0);
    ctx.lineTo(rx * 0.7, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.canopyLeaf = tex;
  return tex;
}

/**
 * Weathered mossy rock texture for boulders.
 */
export function getMossRockTexture() {
  if (cache.rock) return cache.rock;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#5c645e';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 3 + Math.random() * 16;
    const v = Math.random();
    if (v < 0.4) ctx.fillStyle = 'rgba(55, 62, 58, 0.45)';
    else if (v < 0.72) ctx.fillStyle = 'rgba(130, 138, 132, 0.35)';
    else ctx.fillStyle = 'rgba(64, 118, 48, 0.45)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cache.rock = tex;
  return tex;
}

/**
 * Weathered wooden plank texture for North-Shore trail bridges / kickers.
 */
export function getWoodPlankTexture() {
  if (cache.wood) return cache.wood;

  const w = 512, h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#7c5a3a';
  ctx.fillRect(0, 0, w, h);

  // Horizontal plank seams
  const planks = 8;
  const ph = h / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    ctx.fillStyle = `rgb(${112 + (p % 3) * 12}, ${82 + (p % 2) * 10}, ${52 + (p % 3) * 6})`;
    ctx.fillRect(0, y + 2, w, ph - 4);
    ctx.fillStyle = '#2d1e12';
    ctx.fillRect(0, y, w, 3);
    // Grain lines
    for (let g = 0; g < 18; g++) {
      ctx.fillStyle = 'rgba(40, 24, 12, 0.18)';
      ctx.fillRect(0, y + 4 + Math.random() * (ph - 8), w, 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cache.wood = tex;
  return tex;
}
