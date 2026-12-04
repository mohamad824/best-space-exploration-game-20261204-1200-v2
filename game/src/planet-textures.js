// Procedural canvas textures: planet skins, glow sprites, ring bands.
import * as THREE from 'three';
import { makeRng, makeNoise2D, fbm } from './rng.js';

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function glowSpriteTexture(inner, outer) {
  return canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.35, outer);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

export function starPointTexture() {
  return canvasTexture(64, 64, (g) => {
    const grad = g.createRadialGradient(32, 32, 1, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  });
}

const PALETTES = {
  rust: ['#7a3b22', '#a5562e', '#c97b43', '#5c2c18', '#e09a5f'],
  teal: ['#0d4f5c', '#177e8c', '#2ea8a0', '#7fd8c8', '#0a3842'],
  ice: ['#b8d4e8', '#dceef8', '#8fb6d4', '#ffffff', '#6f9cc0'],
  crystal: ['#3a2a6e', '#5c44a8', '#8a6fe0', '#c8b8ff', '#241a4a'],
  ruin: ['#6e5a3a', '#8f7748', '#b39a5e', '#4a3c24', '#d8c088'],
  gas: ['#c8a878', '#e0c498', '#a8845c', '#f0dcb8', '#8a6a44'],
  ember: ['#3a1c12', '#6e2c16', '#a8481e', '#e06828', '#1c0e08'],
};

export function planetTexture(typeId, seed) {
  const palette = PALETTES[typeId] || PALETTES.rust;
  const rng = makeRng(seed);
  const noise = makeNoise2D(seed);
  return canvasTexture(256, 128, (g, w, h) => {
    if (typeId === 'gas') {
      const rgb = palette.map((hex) => [
        parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16),
      ]);
      const img = g.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        const band = Math.sin(y * 0.42 + fbm(noise, 3, y * 0.055, 3) * 7);
        const t = (band + 1) / 2;
        const lo = rgb[4], mid = rgb[2], hi = rgb[3];
        const base = t < 0.5
          ? [lo[0] + (mid[0] - lo[0]) * t * 2, lo[1] + (mid[1] - lo[1]) * t * 2, lo[2] + (mid[2] - lo[2]) * t * 2]
          : [mid[0] + (hi[0] - mid[0]) * (t - 0.5) * 2, mid[1] + (hi[1] - mid[1]) * (t - 0.5) * 2, mid[2] + (hi[2] - mid[2]) * (t - 0.5) * 2];
        for (let x = 0; x < w; x++) {
          const streak = 0.82 + fbm(noise, x * 0.03, y * 0.22, 3) * 0.36;
          const o = (y * w + x) * 4;
          img.data[o] = Math.min(255, base[0] * streak);
          img.data[o + 1] = Math.min(255, base[1] * streak);
          img.data[o + 2] = Math.min(255, base[2] * streak);
          img.data[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      g.fillStyle = 'rgba(216,110,60,0.9)';
      g.beginPath(); g.ellipse(80 + rng() * 90, 60 + rng() * 30, 26, 11, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,220,190,0.5)';
      g.beginPath(); g.ellipse(84 + rng() * 90, 57 + rng() * 30, 15, 6, 0, 0, Math.PI * 2); g.fill();
      return;
    }
    const img = g.createImageData(w, h);
    const rgb = palette.map((hex) => [
      parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16),
    ]);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = fbm(noise, x * 0.045, y * 0.09, 4);
        const idx = Math.min(rgb.length - 1, Math.floor(n * rgb.length * 1.15));
        const o = (y * w + x) * 4;
        img.data[o] = rgb[idx][0]; img.data[o + 1] = rgb[idx][1];
        img.data[o + 2] = rgb[idx][2]; img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    if (typeId === 'rust' || typeId === 'ember' || typeId === 'ruin') {
      for (let i = 0; i < 46; i++) {
        const x = rng() * w, y = rng() * h, r = 2 + rng() * 9;
        g.strokeStyle = 'rgba(30,16,8,0.5)';
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(255,220,180,0.18)';
        g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2); g.fill();
      }
    }
    if (typeId === 'ice') {
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14);
    }
  });
}

export function ringTexture(seed) {
  const rng = makeRng(seed);
  return canvasTexture(256, 16, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const a = 0.15 + 0.75 * Math.abs(Math.sin(x * 0.11 + rng() * 0.4));
      g.fillStyle = 'rgba(232,214,178,' + a.toFixed(2) + ')';
      g.fillRect(x, 0, 1, h);
    }
  });
}
