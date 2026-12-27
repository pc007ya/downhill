import * as THREE from 'three';

const jerseyTextureCache = new Map();

/**
 * Generates a crisp procedural CanvasTexture for each of the 6 cycling jerseys.
 */
export function getJerseyTexture(jersey) {
  if (jerseyTextureCache.has(jersey.id)) {
    return jerseyTextureCache.get(jersey.id);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, jersey.primary);
  grad.addColorStop(1, jersey.secondary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Pattern overlay
  ctx.save();
  if (jersey.pattern === 'chevron') {
    ctx.fillStyle = jersey.accent;
    ctx.globalAlpha = 0.85;
    for (let y = 70; y < 440; y += 90) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + 65);
      ctx.lineTo(512, y);
      ctx.lineTo(512, y + 26);
      ctx.lineTo(256, y + 91);
      ctx.lineTo(0, y + 26);
      ctx.closePath();
      ctx.fill();
    }
  } else if (jersey.pattern === 'racing') {
    ctx.fillStyle = jersey.accent;
    ctx.fillRect(216, 0, 28, 512);
    ctx.fillRect(268, 0, 28, 512);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.25;
    for (let i = -200; i < 600; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 30, 0);
      ctx.lineTo(i + 150, 512);
      ctx.lineTo(i + 120, 512);
      ctx.closePath();
      ctx.fill();
    }
  } else if (jersey.pattern === 'geo') {
    ctx.fillStyle = jersey.accent;
    ctx.globalAlpha = 0.35;
    for (let x = 0; x < 512; x += 64) {
      for (let y = 0; y < 512; y += 64) {
        if ((x + y) % 128 === 0) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 64, y + 32);
          ctx.lineTo(x, y + 64);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = jersey.accent;
    ctx.fillRect(0, 175, 512, 22);
    ctx.fillRect(0, 210, 512, 8);
  } else if (jersey.pattern === 'pinstripe') {
    ctx.strokeStyle = jersey.accent;
    ctx.lineWidth = 5;
    for (let x = 32; x < 512; x += 48) {
      ctx.globalAlpha = x === 224 || x === 272 ? 0.95 : 0.28;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = jersey.accent;
    ctx.fillRect(0, 160, 512, 10);
    ctx.fillRect(0, 340, 512, 6);
  } else if (jersey.pattern === 'wave') {
    for (let band = 0; band < 6; band++) {
      ctx.fillStyle = band % 2 === 0 ? jersey.accent : jersey.secondary;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      const baseY = 90 + band * 68;
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= 512; x += 32) {
        ctx.lineTo(x, baseY + Math.sin((x / 512) * Math.PI * 4 + band) * 20);
      }
      ctx.lineTo(512, baseY + 34);
      ctx.lineTo(0, baseY + 34);
      ctx.closePath();
      ctx.fill();
    }
  } else if (jersey.pattern === 'topo') {
    ctx.strokeStyle = jersey.accent;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.65;
    for (let r = 40; r < 340; r += 34) {
      ctx.beginPath();
      ctx.ellipse(256, 230, r * 1.15, r * 0.68, 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Back number / racing badge on jersey
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(196, 195, 120, 74);
  ctx.strokeStyle = jersey.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(196, 195, 120, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MTB', 256, 234);

  // Subtle fabric weave noise
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  jerseyTextureCache.set(jersey.id, texture);
  return texture;
}

let dirtTexture = null;
/**
 * Procedural rich jungle dirt & moss trail texture.
 */
export function getTrailTexture() {
  if (dirtTexture) return dirtTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Rich forest brown base
  ctx.fillStyle = '#4e3622';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tire rut tracks down the middle
  const rutGrad = ctx.createLinearGradient(0, 0, 512, 0);
  rutGrad.addColorStop(0.0, 'rgba(38, 72, 34, 0.7)');
  rutGrad.addColorStop(0.18, 'rgba(72, 48, 28, 0.1)');
  rutGrad.addColorStop(0.45, 'rgba(115, 78, 46, 0.35)');
  rutGrad.addColorStop(0.55, 'rgba(115, 78, 46, 0.35)');
  rutGrad.addColorStop(0.82, 'rgba(72, 48, 28, 0.1)');
  rutGrad.addColorStop(1.0, 'rgba(38, 72, 34, 0.7)');
  ctx.fillStyle = rutGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Organic pebbles & soil grain
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.5;
    const tone = Math.random();
    if (tone < 0.45) ctx.fillStyle = 'rgba(36, 22, 12, 0.35)';
    else if (tone < 0.8) ctx.fillStyle = 'rgba(130, 92, 56, 0.28)';
    else ctx.fillStyle = 'rgba(65, 98, 42, 0.3)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  dirtTexture = new THREE.CanvasTexture(canvas);
  dirtTexture.colorSpace = THREE.SRGBColorSpace;
  dirtTexture.wrapS = THREE.RepeatWrapping;
  dirtTexture.wrapT = THREE.RepeatWrapping;
  return dirtTexture;
}
