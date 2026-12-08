import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface CityTexturePack {
  asphalt: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  concreteDeck: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  glassTower: THREE.CanvasTexture;
  glassTowerRoughness: THREE.CanvasTexture;
  commercialFacade: THREE.CanvasTexture;
  commercialBump: THREE.CanvasTexture;
  apartmentFacade: THREE.CanvasTexture;
  darkTowerFacade: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  leafCluster: THREE.CanvasTexture;
  palmFrond: THREE.CanvasTexture;
  manholeCover: THREE.CanvasTexture;
  drainGrate: THREE.CanvasTexture;
}

let cachedPack: CityTexturePack | null = null;

/**
 * 程序化生成次世代 Photorealistic PBR 写实都市材质贴图包
 * 包含高分沥青三通道（Albedo + Roughness + Bump）、草地法线微凹凸、玻璃幕墙粗糙度遮罩、
 * 石材外立面凹凸、树干裂纹皮层、Alpha 遮罩繁茂树叶簇/棕榈羽叶、井盖与雨水篦子。
 */
export function getCityTextures(): CityTexturePack {
  if (cachedPack) return cachedPack;

  // ==================== 1. Photorealistic PBR Asphalt (Albedo + Roughness + Bump) ====================
  const [asphC, asphCtx] = createCanvas(512, 512);
  const [asphRoughC, asphRoughCtx] = createCanvas(512, 512);
  const [bumpC, bumpCtx] = createCanvas(512, 512);

  asphCtx.fillStyle = '#2d3136';
  asphCtx.fillRect(0, 0, 512, 512);
  asphRoughCtx.fillStyle = '#d4d4d4'; // default matte road roughness ~0.83
  asphRoughCtx.fillRect(0, 0, 512, 512);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 512, 512);

  // Subtle worn wheel-track bands (slightly darker albedo + smoother polished roughness!)
  const trackGrad = asphCtx.createLinearGradient(0, 0, 512, 0);
  trackGrad.addColorStop(0, 'rgba(0,0,0,0.14)');
  trackGrad.addColorStop(0.18, 'rgba(0,0,0,0.24)');
  trackGrad.addColorStop(0.32, 'rgba(255,255,255,0.03)');
  trackGrad.addColorStop(0.5, 'rgba(0,0,0,0.06)');
  trackGrad.addColorStop(0.68, 'rgba(255,255,255,0.03)');
  trackGrad.addColorStop(0.82, 'rgba(0,0,0,0.24)');
  trackGrad.addColorStop(1, 'rgba(0,0,0,0.14)');
  asphCtx.fillStyle = trackGrad;
  asphCtx.fillRect(0, 0, 512, 512);

  const roughGrad = asphRoughCtx.createLinearGradient(0, 0, 512, 0);
  roughGrad.addColorStop(0, 'rgba(235,235,235,0.9)');
  roughGrad.addColorStop(0.18, 'rgba(150,150,150,0.85)');
  roughGrad.addColorStop(0.36, 'rgba(220,220,220,0.85)');
  roughGrad.addColorStop(0.64, 'rgba(220,220,220,0.85)');
  roughGrad.addColorStop(0.82, 'rgba(150,150,150,0.85)');
  roughGrad.addColorStop(1, 'rgba(235,235,235,0.9)');
  asphRoughCtx.fillStyle = roughGrad;
  asphRoughCtx.fillRect(0, 0, 512, 512);

  // Fine mineral aggregate stones synced across Albedo, Roughness, and Bump
  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const sz = Math.random() > 0.85 ? 2.5 : 1.5;
    const v = 30 + Math.floor(Math.random() * 48);
    const warm = Math.random() > 0.7 ? 4 : 0;
    asphCtx.fillStyle = `rgb(${v + warm},${v + 2},${v + 5})`;
    asphCtx.fillRect(x, y, sz, sz);

    const bVal = 70 + Math.floor(Math.random() * 115);
    bumpCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bumpCtx.fillRect(x, y, sz, sz);

    if (i % 3 === 0) {
      const rVal = 155 + Math.floor(Math.random() * 85);
      asphRoughCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      asphRoughCtx.fillRect(x, y, sz + 1, sz + 1);
    }
  }

  // Subtle tar-sealed hairline cracks (glossy dark tar in roughness map!)
  asphCtx.strokeStyle = 'rgba(15, 17, 20, 0.72)';
  asphCtx.lineWidth = 1.6;
  asphRoughCtx.strokeStyle = 'rgba(80, 80, 80, 0.85)';
  asphRoughCtx.lineWidth = 2.4;
  bumpCtx.strokeStyle = 'rgba(40, 40, 40, 0.8)';
  bumpCtx.lineWidth = 1.8;
  for (let i = 0; i < 7; i++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    const pts: [number, number][] = [[cx, cy]];
    for (let s = 0; s < 6; s++) {
      cx += (Math.random() - 0.5) * 52;
      cy += (Math.random() - 0.5) * 52;
      pts.push([cx, cy]);
    }
    for (const ctx of [asphCtx, asphRoughCtx, bumpCtx]) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.stroke();
    }
  }

  // ==================== 2. Concrete Sidewalk Paving Slabs & Curb Joints ====================
  const [sideC, sideCtx] = createCanvas(512, 512);
  const [sideBumpC, sideBumpCtx] = createCanvas(512, 512);
  sideCtx.fillStyle = '#aeb4bc';
  sideCtx.fillRect(0, 0, 512, 512);
  sideBumpCtx.fillStyle = '#909090';
  sideBumpCtx.fillRect(0, 0, 512, 512);

  // Per-slab subtle tonal variation
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const delta = Math.floor((Math.random() - 0.5) * 14);
      sideCtx.fillStyle = `rgb(${172 + delta},${176 + delta},${182 + delta})`;
      sideCtx.fillRect(gx * 128, gy * 128, 128, 128);
    }
  }
  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 135 + Math.floor(Math.random() * 50);
    sideCtx.fillStyle = `rgba(${v},${v},${v - 3},0.65)`;
    sideCtx.fillRect(x, y, 2, 2);
    const bv = 110 + Math.floor(Math.random() * 60);
    sideBumpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    sideBumpCtx.fillRect(x, y, 2, 2);
  }
  // Expansion joint grooves
  sideCtx.strokeStyle = 'rgba(55, 62, 70, 0.55)';
  sideCtx.lineWidth = 3;
  sideBumpCtx.strokeStyle = '#262626';
  sideBumpCtx.lineWidth = 4;
  for (let g = 0; g <= 512; g += 128) {
    for (const ctx of [sideCtx, sideBumpCtx]) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(512, g);
      ctx.stroke();
    }
  }

  // ==================== 3. Parking Garage Brushed Concrete Deck ====================
  const [deckC, deckCtx] = createCanvas(512, 512);
  deckCtx.fillStyle = '#5c646d';
  deckCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 11000; i++) {
    const v = 74 + Math.floor(Math.random() * 36);
    deckCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    deckCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  deckCtx.strokeStyle = 'rgba(30, 35, 42, 0.45)';
  deckCtx.lineWidth = 2;
  for (let g = 0; g <= 512; g += 256) {
    deckCtx.beginPath();
    deckCtx.moveTo(g, 0);
    deckCtx.lineTo(g, 512);
    deckCtx.stroke();
    deckCtx.beginPath();
    deckCtx.moveTo(0, g);
    deckCtx.lineTo(512, g);
    deckCtx.stroke();
  }

  // ==================== 4. Natural Photorealistic Urban Grass (Albedo + Blade Bump) ====================
  const [grassC, grassCtx] = createCanvas(512, 512);
  const [grassBumpC, grassBumpCtx] = createCanvas(512, 512);
  grassCtx.fillStyle = '#3f6a34';
  grassCtx.fillRect(0, 0, 512, 512);
  grassBumpCtx.fillStyle = '#707070';
  grassBumpCtx.fillRect(0, 0, 512, 512);

  // Soft organic lawn tonal patches (sunlit clover & rich shaded turf)
  for (let i = 0; i < 45; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 35 + Math.random() * 85;
    const grad = grassCtx.createRadialGradient(px, py, 4, px, py, rad);
    if (i % 3 === 0) {
      grad.addColorStop(0, 'rgba(98, 134, 58, 0.35)');
      grad.addColorStop(1, 'rgba(98, 134, 58, 0)');
    } else if (i % 3 === 1) {
      grad.addColorStop(0, 'rgba(38, 72, 30, 0.38)');
      grad.addColorStop(1, 'rgba(38, 72, 30, 0)');
    } else {
      grad.addColorStop(0, 'rgba(78, 86, 48, 0.25)');
      grad.addColorStop(1, 'rgba(78, 86, 48, 0)');
    }
    grassCtx.fillStyle = grad;
    grassCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  // Thousands of fine directional grass blades for genuine tactile texture
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const dx = (Math.random() - 0.5) * 4;
    const dy = -3 - Math.random() * 5;
    const r = 48 + Math.floor(Math.random() * 54);
    const g = 88 + Math.floor(Math.random() * 68);
    const b = 34 + Math.floor(Math.random() * 30);
    grassCtx.strokeStyle = `rgb(${r},${g},${b})`;
    grassCtx.lineWidth = 1.2;
    grassCtx.beginPath();
    grassCtx.moveTo(x, y);
    grassCtx.lineTo(x + dx, y + dy);
    grassCtx.stroke();

    const bv = 95 + Math.floor(Math.random() * 115);
    grassBumpCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    grassBumpCtx.lineWidth = 1.2;
    grassBumpCtx.beginPath();
    grassBumpCtx.moveTo(x, y);
    grassBumpCtx.lineTo(x + dx, y + dy);
    grassBumpCtx.stroke();
  }

  // ==================== 5. Modern Glass Curtain Wall Skyscraper (Albedo + Roughness Mask) ====================
  const [glassC, glassCtx] = createCanvas(512, 512);
  const [glassRoughC, glassRoughCtx] = createCanvas(512, 512);
  glassCtx.fillStyle = '#1e293b';
  glassCtx.fillRect(0, 0, 512, 512);
  glassRoughCtx.fillStyle = '#8a8a8a'; // anodized aluminum mullions ~0.54 roughness
  glassRoughCtx.fillRect(0, 0, 512, 512);

  const cols = 8;
  const rows = 12;
  const cw = 512 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random() > 0.76;
      const g = glassCtx.createLinearGradient(c * cw, r * rh, c * cw, (r + 1) * rh);
      if (lit) {
        g.addColorStop(0, '#93c5fd');
        g.addColorStop(0.55, '#fef3c7');
        g.addColorStop(1, '#475569');
      } else {
        g.addColorStop(0, '#60a5fa');
        g.addColorStop(0.38, '#1e3a5f');
        g.addColorStop(1, '#0f172a');
      }
      glassCtx.fillStyle = g;
      glassCtx.fillRect(c * cw + 3, r * rh + 4, cw - 6, rh - 10);

      // Subtle interior Venetian blinds on some panes
      if (!lit && Math.random() > 0.5) {
        glassCtx.fillStyle = 'rgba(203, 213, 225, 0.16)';
        glassCtx.fillRect(c * cw + 3, r * rh + 4, cw - 6, (rh - 10) * 0.42);
      }

      // Ultra-smooth mirror-like glass roughness (~0.08) inside window panes!
      glassRoughCtx.fillStyle = '#141414';
      glassRoughCtx.fillRect(c * cw + 3, r * rh + 4, cw - 6, rh - 10);
    }
    // Concrete floor spandrel band
    glassCtx.fillStyle = '#334155';
    glassCtx.fillRect(0, r * rh, 512, 6);
    glassRoughCtx.fillStyle = '#999999';
    glassRoughCtx.fillRect(0, r * rh, 512, 6);
  }

  // ==================== 6. Downtown Commercial Stone/Brick Facade (Albedo + Bump) ====================
  const [commC, commCtx] = createCanvas(512, 512);
  const [commBumpC, commBumpCtx] = createCanvas(512, 512);
  commCtx.fillStyle = '#b9a38c';
  commCtx.fillRect(0, 0, 512, 512);
  commBumpCtx.fillStyle = '#9a9a9a';
  commBumpCtx.fillRect(0, 0, 512, 512);

  // Travertine stone ashlar courses
  for (let row = 0; row < 24; row++) {
    const y = row * 16;
    if (y > 384) break;
    commCtx.strokeStyle = 'rgba(72, 62, 52, 0.25)';
    commCtx.lineWidth = 1.5;
    commCtx.beginPath();
    commCtx.moveTo(0, y);
    commCtx.lineTo(512, y);
    commCtx.stroke();

    commBumpCtx.strokeStyle = '#3a3a3a';
    commBumpCtx.lineWidth = 2;
    commBumpCtx.beginPath();
    commBumpCtx.moveTo(0, y);
    commBumpCtx.lineTo(512, y);
    commBumpCtx.stroke();
  }
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 390;
    const shade = 148 + Math.floor(Math.random() * 44);
    commCtx.fillStyle = `rgba(${shade}, ${shade - 14}, ${shade - 28}, 0.26)`;
    commCtx.fillRect(x, y, 4, 2);
    const bv = 120 + Math.floor(Math.random() * 50);
    commBumpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    commBumpCtx.fillRect(x, y, 3, 2);
  }
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 6; c++) {
      const x = 14 + c * 82;
      const y = 16 + r * 74;
      commCtx.fillStyle = '#27272a';
      commCtx.fillRect(x - 3, y - 3, 58, 50);
      commCtx.fillStyle = Math.random() > 0.68 ? '#fde68a' : '#1e3a5f';
      commCtx.fillRect(x, y, 52, 44);
      commCtx.fillStyle = 'rgba(255,255,255,0.18)';
      commCtx.fillRect(x + 4, y + 4, 18, 36);
      commCtx.fillStyle = '#e7e5e4';
      commCtx.fillRect(x - 5, y + 46, 62, 6);

      // Recessed window indentation in bump map
      commBumpCtx.fillStyle = '#1c1c1c';
      commBumpCtx.fillRect(x, y, 52, 44);
      commBumpCtx.fillStyle = '#e5e5e5';
      commBumpCtx.fillRect(x - 5, y + 46, 62, 6);
    }
  }
  // Ground-floor modern retail arcade
  commCtx.fillStyle = '#18181b';
  commCtx.fillRect(0, 392, 512, 120);
  commCtx.fillStyle = '#991b1b';
  commCtx.fillRect(0, 384, 512, 16);
  for (let c = 0; c < 4; c++) {
    const sx = 18 + c * 124;
    const wg = commCtx.createLinearGradient(sx, 412, sx, 492);
    wg.addColorStop(0, '#fef3c7');
    wg.addColorStop(0.65, '#f59e0b');
    wg.addColorStop(1, '#334155');
    commCtx.fillStyle = wg;
    commCtx.fillRect(sx, 412, 98, 82);
    commCtx.fillStyle = 'rgba(255,255,255,0.22)';
    commCtx.fillRect(sx + 8, 416, 22, 74);
  }

  // ==================== 7. Sunlit Modern Apartment Facade ====================
  const [aptC, aptCtx] = createCanvas(512, 512);
  aptCtx.fillStyle = '#d6cbb8';
  aptCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5500; i++) {
    const v = 185 + Math.floor(Math.random() * 35);
    aptCtx.fillStyle = `rgba(${v},${v - 8},${v - 20},0.28)`;
    aptCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  for (let r = 0; r < 6; r++) {
    aptCtx.fillStyle = '#a8a29e';
    aptCtx.fillRect(0, r * 84 + 66, 512, 14);
    for (let c = 0; c < 4; c++) {
      const x = 18 + c * 124;
      const y = r * 84 + 12;
      aptCtx.fillStyle = '#1e293b';
      aptCtx.fillRect(x, y, 86, 52);
      aptCtx.fillStyle = Math.random() > 0.7 ? '#fef9c3' : '#263a52';
      aptCtx.fillRect(x + 4, y + 4, 78, 44);
      aptCtx.fillStyle = '#27272a';
      aptCtx.fillRect(x - 4, y + 40, 94, 4);
    }
  }

  // ==================== 8. Dark Financial Skyscraper Tower Facade ====================
  const [darkC, darkCtx] = createCanvas(512, 512);
  darkCtx.fillStyle = '#0f172a';
  darkCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 8; c++) {
      const lit = Math.random() > 0.8;
      const dg = darkCtx.createLinearGradient(c * 64, r * 32, c * 64, (r + 1) * 32);
      if (lit) {
        dg.addColorStop(0, '#fef08a');
        dg.addColorStop(1, '#ca8a04');
      } else {
        dg.addColorStop(0, '#38bdf8');
        dg.addColorStop(0.5, '#1e3a5f');
        dg.addColorStop(1, '#0b1325');
      }
      darkCtx.fillStyle = dg;
      darkCtx.fillRect(c * 64 + 4, r * 32 + 4, 56, 22);
    }
    darkCtx.fillStyle = '#475569';
    darkCtx.fillRect(0, r * 32, 512, 3);
  }

  // ==================== 9. Hazard Stripes ====================
  const [hazC, hazCtx] = createCanvas(256, 256);
  hazCtx.fillStyle = '#eab308';
  hazCtx.fillRect(0, 0, 256, 256);
  hazCtx.fillStyle = '#18181b';
  for (let i = -256; i < 512; i += 64) {
    hazCtx.beginPath();
    hazCtx.moveTo(i, 0);
    hazCtx.lineTo(i + 32, 0);
    hazCtx.lineTo(i - 96, 256);
    hazCtx.lineTo(i - 128, 256);
    hazCtx.closePath();
    hazCtx.fill();
  }

  // ==================== 10. Natural Furrowed Tree Bark (Albedo + Bump) ====================
  const [barkC, barkCtx] = createCanvas(256, 512);
  const [barkBumpC, barkBumpCtx] = createCanvas(256, 512);
  barkCtx.fillStyle = '#4e3b2c';
  barkCtx.fillRect(0, 0, 256, 512);
  barkBumpCtx.fillStyle = '#808080';
  barkBumpCtx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 256;
    const w = 3 + Math.random() * 10;
    const isDark = Math.random() > 0.45;
    barkCtx.fillStyle = isDark ? 'rgba(38, 26, 18, 0.55)' : 'rgba(105, 84, 64, 0.45)';
    barkCtx.fillRect(x, 0, w, 512);
    barkBumpCtx.fillStyle = isDark ? 'rgba(35, 35, 35, 0.6)' : 'rgba(205, 205, 205, 0.5)';
    barkBumpCtx.fillRect(x, 0, w, 512);
  }
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 512;
    const v = 45 + Math.floor(Math.random() * 55);
    barkCtx.fillStyle = `rgba(${v + 18},${v + 4},${v - 8},0.4)`;
    barkCtx.fillRect(x, y, 2, 10 + Math.random() * 14);
  }

  // ==================== 11. Alpha-Cutout Botanical Broadleaf Foliage Cluster ====================
  const [leafC, leafCtx] = createCanvas(512, 512);
  leafCtx.clearRect(0, 0, 512, 512);

  // Fine branching inner twigs
  leafCtx.strokeStyle = '#3f2e1e';
  leafCtx.lineCap = 'round';
  const twigs: [number, number, number, number, number][] = [
    [256, 480, 256, 140, 8],
    [256, 360, 120, 220, 5],
    [256, 340, 395, 210, 5],
    [256, 250, 145, 110, 4],
    [256, 240, 370, 115, 4]
  ];
  for (const [x1, y1, x2, y2, lw] of twigs) {
    leafCtx.lineWidth = lw;
    leafCtx.beginPath();
    leafCtx.moveTo(x1, y1);
    leafCtx.lineTo(x2, y2);
    leafCtx.stroke();
  }

  // 78 overlapping botanical leaves with sunlit & shaded greens + veins
  const leafPalette = [
    '#1e4620',
    '#275b28',
    '#2f6d2c',
    '#3b8032',
    '#4a9338',
    '#5ea540',
    '#74b64b'
  ];
  for (let i = 0; i < 82; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * 185;
    const lx = 256 + Math.cos(angle) * dist * 1.05;
    const ly = 248 + Math.sin(angle) * dist * 0.96;
    const rot = Math.atan2(ly - 280, lx - 256) + (Math.random() - 0.5) * 0.9;
    const rx = 24 + Math.random() * 22;
    const ry = 12 + Math.random() * 11;
    const col = leafPalette[Math.floor((i / 82) * leafPalette.length)];

    leafCtx.save();
    leafCtx.translate(lx, ly);
    leafCtx.rotate(rot);

    // Pointed botanical leaf silhouette
    leafCtx.fillStyle = col;
    leafCtx.beginPath();
    leafCtx.moveTo(-rx, 0);
    leafCtx.quadraticCurveTo(0, -ry * 1.35, rx, 0);
    leafCtx.quadraticCurveTo(0, ry * 1.35, -rx, 0);
    leafCtx.closePath();
    leafCtx.fill();

    // Subtle sunlit midrib vein
    leafCtx.strokeStyle = 'rgba(217, 249, 157, 0.28)';
    leafCtx.lineWidth = 1.2;
    leafCtx.beginPath();
    leafCtx.moveTo(-rx * 0.85, 0);
    leafCtx.lineTo(rx * 0.85, 0);
    leafCtx.stroke();
    leafCtx.restore();
  }

  // ==================== 12. Alpha-Cutout Tropical Palm Frond ====================
  const [palmC, palmCtx] = createCanvas(512, 256);
  palmCtx.clearRect(0, 0, 512, 256);

  // Central arching rachis stem
  palmCtx.strokeStyle = '#4d7c2e';
  palmCtx.lineWidth = 7;
  palmCtx.beginPath();
  palmCtx.moveTo(10, 128);
  palmCtx.quadraticCurveTo(256, 118, 498, 128);
  palmCtx.stroke();

  // Feathered narrow palm leaflets fanning along both sides
  for (let i = 0; i < 36; i++) {
    const t = i / 35;
    const sx = 24 + t * 462;
    const sy = 128 - Math.sin(t * Math.PI) * 5;
    const len = (1 - Math.abs(t - 0.42) * 1.15) * 112 + 22;
    for (const side of [-1, 1]) {
      palmCtx.fillStyle = i % 3 === 0 ? '#3f7d29' : i % 3 === 1 ? '#2e6320' : '#539434';
      palmCtx.beginPath();
      palmCtx.moveTo(sx, sy);
      palmCtx.quadraticCurveTo(sx + 24, sy + side * len * 0.58, sx + 48, sy + side * len);
      palmCtx.quadraticCurveTo(sx + 14, sy + side * len * 0.48, sx - 6, sy);
      palmCtx.closePath();
      palmCtx.fill();
    }
  }

  // ==================== 13. Cast-Iron Manhole Cover & Stormwater Drain Grate ====================
  const [mhC, mhCtx] = createCanvas(256, 256);
  mhCtx.clearRect(0, 0, 256, 256);
  mhCtx.beginPath();
  mhCtx.arc(128, 128, 118, 0, Math.PI * 2);
  mhCtx.fillStyle = '#3f444a';
  mhCtx.fill();
  mhCtx.lineWidth = 10;
  mhCtx.strokeStyle = '#25282c';
  mhCtx.stroke();
  mhCtx.strokeStyle = '#525860';
  mhCtx.lineWidth = 4;
  for (const r of [42, 76, 102]) {
    mhCtx.beginPath();
    mhCtx.arc(128, 128, r, 0, Math.PI * 2);
    mhCtx.stroke();
  }
  for (let a = 0; a < 12; a++) {
    const rad = (a * Math.PI) / 6;
    mhCtx.beginPath();
    mhCtx.moveTo(128 + Math.cos(rad) * 42, 128 + Math.sin(rad) * 42);
    mhCtx.lineTo(128 + Math.cos(rad) * 102, 128 + Math.sin(rad) * 102);
    mhCtx.stroke();
  }

  const [dgC, dgCtx] = createCanvas(128, 256);
  dgCtx.fillStyle = '#2f343a';
  dgCtx.fillRect(0, 0, 128, 256);
  dgCtx.strokeStyle = '#4b525a';
  dgCtx.lineWidth = 8;
  dgCtx.strokeRect(4, 4, 120, 248);
  dgCtx.fillStyle = '#0d1014';
  for (let y = 18; y < 238; y += 22) {
    dgCtx.fillRect(16, y, 42, 11);
    dgCtx.fillRect(70, y, 42, 11);
  }

  cachedPack = {
    asphalt: finalizeTexture(asphC, 2, 14, true),
    asphaltRoughness: finalizeTexture(asphRoughC, 2, 14, false),
    asphaltBump: finalizeTexture(bumpC, 4, 28, false),
    sidewalk: finalizeTexture(sideC, 6, 22, true),
    sidewalkBump: finalizeTexture(sideBumpC, 6, 22, false),
    concreteDeck: finalizeTexture(deckC, 5, 8, true),
    grass: finalizeTexture(grassC, 22, 22, true),
    grassBump: finalizeTexture(grassBumpC, 22, 22, false),
    glassTower: finalizeTexture(glassC, 1, 1, true),
    glassTowerRoughness: finalizeTexture(glassRoughC, 1, 1, false),
    commercialFacade: finalizeTexture(commC, 1, 1, true),
    commercialBump: finalizeTexture(commBumpC, 1, 1, false),
    apartmentFacade: finalizeTexture(aptC, 1, 1, true),
    darkTowerFacade: finalizeTexture(darkC, 1, 2, true),
    hazardStripe: finalizeTexture(hazC, 1, 1, true),
    bark: finalizeTexture(barkC, 1, 2, true),
    barkBump: finalizeTexture(barkBumpC, 1, 2, false),
    leafCluster: finalizeTexture(leafC, 1, 1, true, true),
    palmFrond: finalizeTexture(palmC, 1, 1, true, true),
    manholeCover: finalizeTexture(mhC, 1, 1, true, true),
    drainGrate: finalizeTexture(dgC, 1, 1, true, true)
  };

  return cachedPack;
}

const plateCache = new Map<string, THREE.CanvasTexture>();

export function getLicensePlateTexture(text: string, bgColor: string): THREE.CanvasTexture {
  const key = `${text}|${bgColor}`;
  if (plateCache.has(key)) return plateCache.get(key)!;
  const [c, ctx] = createCanvas(256, 72);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 72);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, 246, 62);
  ctx.fillStyle = bgColor === '#16a34a' ? '#052e16' : '#ffffff';
  ctx.font = 'bold 34px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 38);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  plateCache.set(key, tex);
  return tex;
}

const signCache = new Map<string, THREE.CanvasTexture>();

export function getBusRouteTexture(
  routeText: string,
  subtitle: string,
  variant: 'led' | 'side',
  accentColor = '#0284c7'
): THREE.CanvasTexture {
  const key = `bus|${routeText}|${subtitle}|${variant}|${accentColor}`;
  if (signCache.has(key)) return signCache.get(key)!;

  const [c, ctx] = createCanvas(512, 128);
  if (variant === 'led') {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 66px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(routeText, 24, 66);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 34px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(subtitle, 488, 66);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 195, 128);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 62px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(routeText, 98, 66);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 38px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(subtitle, 214, 66);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  signCache.set(key, tex);
  return tex;
}

export function getSchoolSignTexture(
  title: string,
  subtitle = 'SCHOOL ZONE · 注意礼让'
): THREE.CanvasTexture {
  const key = `school|${title}|${subtitle}`;
  if (signCache.has(key)) return signCache.get(key)!;

  const [c, ctx] = createCanvas(512, 144);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 128);

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 50px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 56);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Microsoft YaHei", sans-serif';
  ctx.fillText(subtitle, 256, 108);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  signCache.set(key, tex);
  return tex;
}

export function getParkingPTexture(colorHex = '#0284c7'): THREE.CanvasTexture {
  const key = `parking-p|${colorHex}`;
  if (signCache.has(key)) return signCache.get(key)!;

  const [c, ctx] = createCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, Math.PI * 2);
  ctx.fillStyle = colorHex;
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 156px "Arial Black", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P', 132, 138);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  signCache.set(key, tex);
  return tex;
}

export type RoadArrowType = 'straight' | 'right' | 'left' | 'straight_right';

/**
 * 真实白色道路地面导向箭头贴图（直行 / 右转 / 左转 / 直行+右转）
 */
export function getRoadArrowTexture(type: RoadArrowType): THREE.CanvasTexture {
  const key = `road-arrow|${type}`;
  if (signCache.has(key)) return signCache.get(key)!;

  const [c, ctx] = createCanvas(256, 512);
  ctx.clearRect(0, 0, 256, 512);
  ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';

  if (type === 'straight') {
    ctx.fillRect(106, 155, 44, 320);
    ctx.beginPath();
    ctx.moveTo(128, 30);
    ctx.lineTo(206, 172);
    ctx.lineTo(50, 172);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'right') {
    ctx.fillRect(70, 210, 42, 265);
    ctx.beginPath();
    ctx.moveTo(70, 220);
    ctx.quadraticCurveTo(70, 130, 156, 130);
    ctx.lineTo(156, 172);
    ctx.quadraticCurveTo(112, 172, 112, 220);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(238, 151);
    ctx.lineTo(150, 82);
    ctx.lineTo(150, 220);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'left') {
    ctx.fillRect(144, 210, 42, 265);
    ctx.beginPath();
    ctx.moveTo(186, 220);
    ctx.quadraticCurveTo(186, 130, 100, 130);
    ctx.lineTo(100, 172);
    ctx.quadraticCurveTo(144, 172, 144, 220);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18, 151);
    ctx.lineTo(106, 82);
    ctx.lineTo(106, 220);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(82, 155, 38, 320);
    ctx.beginPath();
    ctx.moveTo(101, 34);
    ctx.lineTo(166, 165);
    ctx.lineTo(36, 165);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(116, 290);
    ctx.quadraticCurveTo(132, 232, 172, 232);
    ctx.lineTo(172, 268);
    ctx.quadraticCurveTo(145, 268, 116, 330);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(240, 250);
    ctx.lineTo(168, 194);
    ctx.lineTo(168, 306);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  signCache.set(key, tex);
  return tex;
}
