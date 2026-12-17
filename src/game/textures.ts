import * as THREE from 'three';

export function createWetRoadTextures(theme: 'alley' | 'metro' | 'heliport'): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d')!;

  // Base dark wet asphalt or metallic deck
  ctx.fillStyle = theme === 'metro' ? '#101926' : theme === 'heliport' ? '#141522' : '#0f101a';
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt grain
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = 16 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 8})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Lane markings / deck panels
  if (theme === 'alley') {
    ctx.fillStyle = 'rgba(255, 210, 60, 0.55)';
    ctx.fillRect(40, h * 0.5 - 5, 160, 10);
    ctx.fillRect(280, h * 0.5 - 5, 160, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(0, 26, w, 6);
    ctx.fillRect(0, h - 32, w, 6);
    // Crosswalk accents
    ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 18, w, 18);
  } else if (theme === 'metro') {
    ctx.strokeStyle = 'rgba(56, 249, 215, 0.25)';
    ctx.lineWidth = 3;
    for (let x = 0; x < w; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Yellow platform hazard stripes
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 20, w, 12);
    ctx.fillRect(0, h - 32, w, 12);
    ctx.fillStyle = '#111827';
    for (let x = 0; x < w; x += 32) {
      ctx.fillRect(x, 20, 14, 12);
      ctx.fillRect(x, h - 32, 14, 12);
    }
  } else {
    // Heliport steel deck grid & warning edge
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.fillRect(0, 14, w, 10);
    ctx.fillRect(0, h - 24, w, 10);
  }

  // Roughness map: darker = shinier wet puddles for neon reflection!
  rctx.fillStyle = '#999999';
  rctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 28; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    const rx = 28 + Math.random() * 80;
    const ry = 18 + Math.random() * 55;
    const grad = rctx.createRadialGradient(px, py, 4, px, py, rx);
    grad.addColorStop(0, 'rgba(18,18,18,0.95)');
    grad.addColorStop(0.7, 'rgba(40,40,40,0.7)');
    grad.addColorStop(1, 'rgba(150,150,150,0)');
    rctx.fillStyle = grad;
    rctx.save();
    rctx.translate(px, py);
    rctx.scale(1, ry / rx);
    rctx.beginPath();
    rctx.arc(0, 0, rx, 0, Math.PI * 2);
    rctx.fill();
    rctx.restore();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(16, 2);

  return { map, roughnessMap };
}

export function createNeonSignTexture(
  text: string,
  colorHex: string,
  vertical = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = vertical ? 160 : 384;
  canvas.height = vertical ? 384 : 144;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070711';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer glowing neon border
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 6;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 18;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  // Inner accent line
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 22;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (vertical) {
    const chars = [...text];
    const fontSize = Math.min(58, Math.floor((canvas.height - 64) / Math.max(1, chars.length)));
    ctx.font = `900 ${fontSize}px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif`;
    const step = (canvas.height - 64) / Math.max(1, chars.length);
    chars.forEach((ch, i) => {
      ctx.fillText(ch, canvas.width / 2, 36 + step * (i + 0.5));
    });
  } else {
    ctx.font = `900 46px "Impact", "Hiragino Kaku Gothic ProN", sans-serif`;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBuildingWindowTexture(accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0a0b16';
  ctx.fillRect(0, 0, 256, 512);

  for (let row = 0; row < 20; row++) {
    for (let col = 0; col < 8; col++) {
      const lit = Math.random();
      if (lit > 0.56) {
        ctx.fillStyle =
          lit > 0.9 ? accentHex : lit > 0.78 ? '#fde68a' : 'rgba(147, 197, 253, 0.75)';
        ctx.fillRect(14 + col * 29, 14 + row * 24, 18, 12);
      } else {
        ctx.fillStyle = '#121526';
        ctx.fillRect(14 + col * 29, 14 + row * 24, 18, 12);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createHelipadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 18;
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(256, 256, 210, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = '900 220px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H', 256, 268);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
