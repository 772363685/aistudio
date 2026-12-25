import * as THREE from 'three';
import { BoardTheme, SpecialTileType } from '../types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createWoodTextures(
  theme: BoardTheme,
  anisotropy: number,
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const [cColor, ctxC] = makeCanvas(512, 512);
  const [cRough, ctxR] = makeCanvas(512, 512);

  const base = theme === 'daylight' ? '#e7cda5' : '#6c4835';
  const darkGrain = theme === 'daylight' ? '#d4b282' : '#4e3123';
  const lightGrain = theme === 'daylight' ? '#f2dec0' : '#855c44';

  ctxC.fillStyle = base;
  ctxC.fillRect(0, 0, 512, 512);

  ctxR.fillStyle = '#c8c8c8'; // ~0.78 roughness
  ctxR.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * 512;
    const h = 2 + Math.sin(i * 1.7) * 1.5;
    ctxC.fillStyle = i % 3 === 0 ? lightGrain : darkGrain;
    ctxC.globalAlpha = 0.16 + ((i * 37) % 10) * 0.015;
    ctxC.beginPath();
    ctxC.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      const wave = Math.sin((x / 512) * Math.PI * 2 + i * 0.45) * 3.5;
      ctxC.lineTo(x, y + wave);
    }
    ctxC.lineTo(512, y + h);
    ctxC.lineTo(0, y + h);
    ctxC.closePath();
    ctxC.fill();

    ctxR.fillStyle = i % 2 === 0 ? '#b2b2b2' : '#dbdbdb';
    ctxR.globalAlpha = 0.28;
    ctxR.fillRect(0, y, 512, h);
  }
  ctxC.globalAlpha = 1;
  ctxR.globalAlpha = 1;

  // Subtle plank seams
  for (let p = 1; p < 4; p++) {
    const py = p * 128;
    ctxC.fillStyle = theme === 'daylight' ? 'rgba(130,90,45,0.16)' : 'rgba(20,10,5,0.28)';
    ctxC.fillRect(0, py - 1, 512, 2);
    ctxR.fillStyle = '#e8e8e8';
    ctxR.fillRect(0, py - 1, 512, 2);
  }

  return {
    map: configureTexture(cColor, true, anisotropy, 2, 1),
    roughnessMap: configureTexture(cRough, false, anisotropy, 2, 1),
  };
}

export function createTableClothTexture(
  theme: BoardTheme,
  anisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = theme === 'daylight' ? '#eef3f7' : '#2a2d43';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven geometric dots
  ctx.fillStyle = theme === 'daylight' ? 'rgba(79,109,155,0.08)' : 'rgba(255,214,170,0.07)';
  for (let y = 16; y < 512; y += 32) {
    for (let x = 16; x < 512; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return configureTexture(canvas, true, anisotropy, 6, 6);
}

export function createTileTexture(options: {
  index: number;
  isStart: boolean;
  isGoal: boolean;
  lit: boolean;
  laneColor: string;
  special?: SpecialTileType;
  theme: BoardTheme;
  anisotropy: number;
}): THREE.CanvasTexture {
  const { index, isStart, isGoal, lit, laneColor, special, theme, anisotropy } = options;
  const [canvas, ctx] = makeCanvas(256, 256);

  // Base fill
  if (isGoal) {
    // Classic crisp checkered goal pad
    const cells = 4;
    const step = 256 / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#fff6dc' : '#f0b429';
        ctx.fillRect(c * step, r * step, step, step);
      }
    }
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, 238, 238);

    // Center badge plate
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(44, 86, 168, 84, 22);
    ctx.fill();
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    ctx.font = '800 46px "Outfit", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('终点', 128, 129);
    return configureTexture(canvas, true, anisotropy);
  }

  const bgUnlit = theme === 'daylight' ? '#fbfaf7' : '#3a3f5c';
  ctx.fillStyle = lit ? '#ffffff' : bgUnlit;
  ctx.fillRect(0, 0, 256, 256);

  if (lit) {
    ctx.fillStyle = laneColor;
    ctx.globalAlpha = 0.16;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalAlpha = 1;
  }

  // Border frame
  ctx.strokeStyle = lit ? laneColor : theme === 'daylight' ? '#d8d2c7' : '#535b82';
  ctx.lineWidth = lit ? 14 : 8;
  ctx.beginPath();
  ctx.roundRect(14, 14, 228, 228, 30);
  ctx.stroke();

  if (isStart) {
    ctx.strokeStyle = laneColor;
    ctx.lineWidth = 8;
    ctx.setLineDash([16, 12]);
    ctx.beginPath();
    ctx.arc(128, 128, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = laneColor;
    ctx.font = '800 48px "Outfit", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('起点', 128, 128);
    return configureTexture(canvas, true, anisotropy);
  }

  if (special) {
    const badgeColor =
      special === 'boost' ? '#ea580c' : special === 'shield' ? '#0284c7' : '#ca8a04';
    const softColor =
      special === 'boost'
        ? 'rgba(234,88,12,0.14)'
        : special === 'shield'
          ? 'rgba(2,132,199,0.14)'
          : 'rgba(202,138,4,0.16)';

    ctx.fillStyle = softColor;
    ctx.beginPath();
    ctx.roundRect(22, 22, 212, 212, 24);
    ctx.fill();

    ctx.strokeStyle = badgeColor;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(24, 24, 208, 208, 24);
    ctx.stroke();

    // Index in top-left corner
    ctx.fillStyle = badgeColor;
    ctx.font = '800 42px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(String(index), 40, 34);

    // Label in bottom
    const label = special === 'boost' ? '加速+1' : special === 'shield' ? '护盾' : '星奖励';
    ctx.fillStyle = badgeColor;
    ctx.font = '800 42px "Outfit", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, 128, 220);

    // Subtle geometric emblem center-top
    ctx.save();
    ctx.translate(128, 118);
    ctx.fillStyle = badgeColor;
    if (special === 'boost') {
      // Double chevron forward
      for (const ox of [-22, 18]) {
        ctx.beginPath();
        ctx.moveTo(ox - 18, -28);
        ctx.lineTo(ox + 16, 0);
        ctx.lineTo(ox - 18, 28);
        ctx.lineTo(ox - 4, 28);
        ctx.lineTo(ox + 30, 0);
        ctx.lineTo(ox - 4, -28);
        ctx.closePath();
        ctx.fill();
      }
    } else if (special === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 40 : 17;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      // Shield icon
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(32, -24);
      ctx.lineTo(28, 10);
      ctx.quadraticCurveTo(18, 32, 0, 42);
      ctx.quadraticCurveTo(-18, 32, -28, 10);
      ctx.lineTo(-32, -24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    return configureTexture(canvas, true, anisotropy);
  }

  // Standard numbered tile
  ctx.fillStyle = lit ? laneColor : theme === 'daylight' ? '#334155' : '#e2e8f0';
  ctx.font = '800 108px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(index), 128, 134);

  return configureTexture(canvas, true, anisotropy);
}

export function createEmojiMedallionTexture(
  emoji: string,
  borderColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '144px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 128, 138);

  return configureTexture(canvas, true, anisotropy);
}

export function createDieFaceTexture(value: 1 | 2 | 3, anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#d6c3a5';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 236, 36);
  ctx.stroke();

  const drawPip = (x: number, y: number, color: string, r = 26) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  if (value === 1) {
    drawPip(128, 128, '#e5484d', 36);
  } else if (value === 2) {
    drawPip(78, 78, '#2b6cb0');
    drawPip(178, 178, '#2b6cb0');
  } else {
    drawPip(72, 72, '#d97706');
    drawPip(128, 128, '#d97706');
    drawPip(184, 184, '#d97706');
  }

  return configureTexture(canvas, true, anisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSkyGradientTexture(theme: BoardTheme): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(32, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (theme === 'daylight') {
    grad.addColorStop(0, '#7ab8f5');
    grad.addColorStop(0.45, '#cfe7fb');
    grad.addColorStop(0.76, '#f6efe4');
    grad.addColorStop(1, '#ebe2d3');
  } else {
    grad.addColorStop(0, '#1e2246');
    grad.addColorStop(0.36, '#483b6e');
    grad.addColorStop(0.68, '#b86c6d');
    grad.addColorStop(0.9, '#e7a97c');
    grad.addColorStop(1, '#312b45');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
