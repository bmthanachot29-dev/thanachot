import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#5f8f53';
  ctx.fillRect(0, 0, 512, 512);

  // Soft lawn mowing stripe bands
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(116, 162, 92, 0.25)' : 'rgba(67, 108, 56, 0.22)';
    ctx.fillRect(0, i * 64, 512, 64);
  }

  // Organic blade speckle
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 5500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const shade = rand();
    ctx.fillStyle =
      shade > 0.65
        ? 'rgba(134, 181, 102, 0.4)'
        : shade > 0.3
          ? 'rgba(72, 114, 60, 0.35)'
          : 'rgba(105, 148, 79, 0.35)';
    ctx.fillRect(x, y, 2, 4 + rand() * 4);
  }

  return finalizeTexture(canvas, 8, 8, true);
}

export function createSoilTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#8b684d';
  ctx.fillRect(0, 0, 256, 256);

  // Furrow lines
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(64, 42, 28, 0.22)';
    ctx.fillRect(0, y, 256, 6);
    ctx.fillStyle = 'rgba(163, 128, 96, 0.16)';
    ctx.fillRect(0, y + 6, 256, 4);
  }

  let seed = 101;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 1 + rand() * 2.4;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(58, 38, 24, 0.35)' : 'rgba(182, 148, 115, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, 2, 2, true);
}

export function createWoodTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#9c6e44';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    const delta = Math.sin(y * 0.19) * 14 + Math.cos(y * 0.07) * 8;
    ctx.fillStyle = `rgba(${115 + delta}, ${74 + delta * 0.6}, ${42 + delta * 0.35}, 0.55)`;
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.strokeStyle = 'rgba(60, 35, 18, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 85);
  ctx.lineTo(256, 85);
  ctx.moveTo(0, 170);
  ctx.lineTo(256, 170);
  ctx.stroke();

  return finalizeTexture(canvas, 2, 1, true);
}

export function createStoneTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#d3d9d4';
  ctx.fillRect(0, 0, 256, 256);

  let seed = 77;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const c = 185 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgba(${c}, ${c + 3}, ${c}, 0.35)`;
    ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  return finalizeTexture(canvas, 1, 1, true);
}

export function createWaterFlowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 64);
  ctx.clearRect(0, 0, 256, 64);

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(14, 165, 233, 0.1)');
  grad.addColorStop(0.25, 'rgba(56, 189, 248, 0.92)');
  grad.addColorStop(0.5, 'rgba(224, 242, 254, 0.98)');
  grad.addColorStop(0.75, 'rgba(14, 165, 233, 0.9)');
  grad.addColorStop(1, 'rgba(14, 165, 233, 0.1)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 8, 256, 48);

  return finalizeTexture(canvas, 3, 1, true);
}

export function createTankGaugeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);
  ctx.clearRect(0, 0, 256, 512);

  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.fillRect(72, 24, 112, 464);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(72, 24, 112, 464);

  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (let pct = 0; pct <= 100; pct += 10) {
    const y = 472 - (pct / 100) * 432;
    const major = pct % 20 === 0;
    ctx.strokeStyle = pct <= 20 ? '#DC2626' : '#0F172A';
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(78, y);
    ctx.lineTo(major ? 116 : 100, y);
    ctx.stroke();

    if (major) {
      ctx.fillStyle = pct <= 20 ? '#DC2626' : '#0F172A';
      ctx.fillText(`${pct}%`, 124, y);
    }
  }

  return finalizeTexture(canvas, 1, 1, true);
}
