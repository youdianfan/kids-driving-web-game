export type AlphabetLetter =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'
  | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N'
  | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T'
  | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z';

export interface AlphabetItem {
  letter: AlphabetLetter;
  lower: string;
  word: string;
  chinese: string;
  drawIcon: (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) => void;
}

/**
 * Hand-drawn cartoon Canvas 2D doodle icons for all 26 English letters (A–Z)
 * Designed for 3+ year old toddlers to link visual symbols with letter sounds.
 */
function drawLetterDoodle(
  letter: AlphabetLetter,
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (letter) {
    case 'A': {
      // Apple (红苹果)
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-r * 0.22, r * 0.1, r * 0.56, 0, Math.PI * 2);
      ctx.arc(r * 0.22, r * 0.1, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.08, r * 0.13, r * 0.24, -0.35, 0, Math.PI * 2);
      ctx.fill();
      // Stem & green leaf
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.36);
      ctx.quadraticCurveTo(r * 0.06, -r * 0.72, r * 0.18, -r * 0.8);
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(r * 0.34, -r * 0.62, r * 0.28, r * 0.14, -0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'B': {
      // Bus (卡通公交车)
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, -r * 0.48, r * 1.7, r * 0.92, r * 0.18);
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      [-0.58, -0.1, 0.38].forEach((wx) => {
        ctx.beginPath();
        ctx.roundRect(r * wx, -r * 0.32, r * 0.38, r * 0.32, r * 0.06);
        ctx.fill();
      });
      ctx.fillStyle = '#1e293b';
      [-0.48, 0.48].forEach((wx) => {
        ctx.beginPath();
        ctx.arc(r * wx, r * 0.48, r * 0.23, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(r * wx, r * 0.48, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
      });
      break;
    }
    case 'C': {
      // Car (小汽车)
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.roundRect(-r * 0.84, -r * 0.06, r * 1.68, r * 0.52, r * 0.16);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 0.04);
      ctx.lineTo(-r * 0.32, -r * 0.48);
      ctx.lineTo(r * 0.32, -r * 0.48);
      ctx.lineTo(r * 0.54, -r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.08);
      ctx.lineTo(-r * 0.24, -r * 0.38);
      ctx.lineTo(r * 0.24, -r * 0.38);
      ctx.lineTo(r * 0.38, -r * 0.08);
      ctx.closePath();
      ctx.fill();
      [-0.48, 0.48].forEach((wx) => {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(r * wx, r * 0.48, r * 0.23, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(r * wx, r * 0.48, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'D': {
      // Cute Dog (可爱小狗)
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.ellipse(-r * 0.62, -r * 0.02, r * 0.26, r * 0.48, 0.25, 0, Math.PI * 2);
      ctx.ellipse(r * 0.62, -r * 0.02, r * 0.26, r * 0.48, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.2, r * 0.34, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-r * 0.24, -r * 0.12, r * 0.09, 0, Math.PI * 2);
      ctx.arc(r * 0.24, -r * 0.12, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, r * 0.1, r * 0.14, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'E': {
      // Elephant (萌萌大象)
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(-r * 0.64, -r * 0.05, r * 0.34, r * 0.46, 0.15, 0, Math.PI * 2);
      ctx.ellipse(r * 0.64, -r * 0.05, r * 0.34, r * 0.46, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, -r * 0.06, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      // Cute curved trunk
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = r * 0.24;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.12);
      ctx.quadraticCurveTo(0, r * 0.68, r * 0.35, r * 0.58);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.14, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.22, -r * 0.14, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'F': {
      // Fish (热带小鱼)
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(r * 0.36, 0);
      ctx.lineTo(r * 0.88, -r * 0.42);
      ctx.lineTo(r * 0.88, r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(-r * 0.12, 0, r * 0.64, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-r * 0.16, -r * 0.4, r * 0.16, r * 0.8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.44, -r * 0.1, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.46, -r * 0.1, r * 0.065, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'G': {
      // Giraffe (长颈鹿)
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-r * 0.2, -r * 0.25, r * 0.4, r * 1.0);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.32, r * 0.42, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      // Ossicones (horns)
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.18, -r * 0.56);
      ctx.lineTo(-r * 0.24, -r * 0.82);
      ctx.moveTo(r * 0.18, -r * 0.56);
      ctx.lineTo(r * 0.24, -r * 0.82);
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(-r * 0.24, -r * 0.82, r * 0.09, 0, Math.PI * 2);
      ctx.arc(r * 0.24, -r * 0.82, r * 0.09, 0, Math.PI * 2);
      ctx.arc(-r * 0.04, r * 0.22, r * 0.11, 0, Math.PI * 2);
      ctx.arc(r * 0.08, r * 0.52, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.16, -r * 0.35, r * 0.065, 0, Math.PI * 2);
      ctx.arc(r * 0.16, -r * 0.35, r * 0.065, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'H': {
      // House (温馨小房子)
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-r * 0.58, -r * 0.08, r * 1.16, r * 0.82);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, -r * 0.04);
      ctx.lineTo(0, -r * 0.8);
      ctx.lineTo(r * 0.78, -r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-r * 0.18, r * 0.24, r * 0.36, r * 0.5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(r * 0.24, r * 0.06, r * 0.22, r * 0.22);
      break;
    }
    case 'I': {
      // Ice Cream (甜筒冰淇淋)
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.04);
      ctx.lineTo(r * 0.42, -r * 0.04);
      ctx.lineTo(0, r * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.16, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(r * 0.2, -r * 0.16, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -r * 0.44, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'J': {
      // Juice (果汁杯)
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, -r * 0.36);
      ctx.lineTo(r * 0.48, -r * 0.36);
      ctx.lineTo(r * 0.36, r * 0.72);
      ctx.lineTo(-r * 0.36, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.1;
      ctx.stroke();
      // Straw
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = r * 0.12;
      ctx.beginPath();
      ctx.moveTo(r * 0.12, -r * 0.28);
      ctx.lineTo(r * 0.24, -r * 0.78);
      ctx.lineTo(r * 0.54, -r * 0.84);
      ctx.stroke();
      break;
    }
    case 'K': {
      // Kite (彩色风筝)
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.8);
      ctx.lineTo(r * 0.58, -r * 0.12);
      ctx.lineTo(0, r * 0.48);
      ctx.lineTo(-r * 0.58, -r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.8);
      ctx.lineTo(r * 0.58, -r * 0.12);
      ctx.lineTo(0, -r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.08;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.48);
      ctx.quadraticCurveTo(r * 0.28, r * 0.68, -r * 0.16, r * 0.88);
      ctx.stroke();
      break;
    }
    case 'L': {
      // Lion (太阳鬃毛小狮子)
      ctx.fillStyle = '#ea580c';
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.26, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.1, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.2, -r * 0.1, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, r * 0.08);
      ctx.lineTo(r * 0.12, r * 0.08);
      ctx.lineTo(0, r * 0.22);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'M': {
      // Moon (弯弯月亮)
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0.35, Math.PI * 1.65);
      ctx.quadraticCurveTo(-r * 0.15, 0, Math.cos(0.35) * r * 0.72, Math.sin(0.35) * r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(r * 0.38, -r * 0.38, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'N': {
      // Nest (鸟窝与小蛋)
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.ellipse(-r * 0.22, -r * 0.1, r * 0.24, r * 0.32, -0.18, 0, Math.PI * 2);
      ctx.ellipse(r * 0.22, -r * 0.1, r * 0.24, r * 0.32, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(0, r * 0.05, r * 0.72, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, r * 0.24);
      ctx.lineTo(r * 0.56, r * 0.36);
      ctx.moveTo(-r * 0.48, r * 0.44);
      ctx.lineTo(r * 0.44, r * 0.24);
      ctx.stroke();
      break;
    }
    case 'O': {
      // Orange (大甜橙)
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fdba74';
      ctx.beginPath();
      ctx.arc(-r * 0.24, -r * 0.14, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(r * 0.26, -r * 0.62, r * 0.3, r * 0.14, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'P': {
      // Panda (可爱国宝熊猫)
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(-r * 0.52, -r * 0.5, r * 0.24, 0, Math.PI * 2);
      ctx.arc(r * 0.52, -r * 0.5, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, r * 0.04, r * 0.64, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.ellipse(-r * 0.26, -r * 0.04, r * 0.18, r * 0.22, 0.25, 0, Math.PI * 2);
      ctx.ellipse(r * 0.26, -r * 0.04, r * 0.18, r * 0.22, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.24, -r * 0.08, r * 0.06, 0, Math.PI * 2);
      ctx.arc(r * 0.24, -r * 0.08, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.22, r * 0.13, r * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'Q': {
      // Queen Crown (女王皇冠)
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.45);
      ctx.lineTo(-r * 0.82, -r * 0.32);
      ctx.lineTo(-r * 0.34, r * 0.05);
      ctx.lineTo(0, -r * 0.55);
      ctx.lineTo(r * 0.34, r * 0.05);
      ctx.lineTo(r * 0.82, -r * 0.32);
      ctx.lineTo(r * 0.72, r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.56, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(-r * 0.36, r * 0.26, r * 0.1, 0, Math.PI * 2);
      ctx.arc(r * 0.36, r * 0.26, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'R': {
      // Rocket (宇宙小火箭)
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, r * 0.2);
      ctx.lineTo(-r * 0.66, r * 0.62);
      ctx.lineTo(-r * 0.26, r * 0.56);
      ctx.moveTo(r * 0.34, r * 0.2);
      ctx.lineTo(r * 0.66, r * 0.62);
      ctx.lineTo(r * 0.26, r * 0.56);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.86);
      ctx.quadraticCurveTo(r * 0.46, -r * 0.25, r * 0.34, r * 0.52);
      ctx.lineTo(-r * 0.34, r * 0.52);
      ctx.quadraticCurveTo(-r * 0.46, -r * 0.25, 0, -r * 0.86);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, r * 0.52);
      ctx.lineTo(0, r * 0.9);
      ctx.lineTo(r * 0.22, r * 0.52);
      ctx.fill();
      break;
    }
    case 'S': {
      // Sun (大太阳)
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = r * 0.14;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56);
        ctx.lineTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84);
        ctx.stroke();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'T': {
      // Train (蒸汽小火车)
      ctx.fillStyle = '#10b981';
      ctx.fillRect(-r * 0.72, -r * 0.2, r * 1.44, r * 0.62);
      ctx.fillStyle = '#059669';
      ctx.fillRect(-r * 0.72, -r * 0.64, r * 0.62, r * 0.46);
      ctx.fillStyle = '#334155';
      ctx.fillRect(r * 0.34, -r * 0.62, r * 0.24, r * 0.44);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-r * 0.58, -r * 0.52, r * 0.34, r * 0.26);
      [-0.44, 0.04, 0.46].forEach((wx) => {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(r * wx, r * 0.48, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'U': {
      // Umbrella (彩虹小雨伞)
      ctx.fillStyle = '#8b5cf6';
      ctx.beginPath();
      ctx.arc(0, r * 0.02, r * 0.78, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.02);
      ctx.lineTo(0, r * 0.62);
      ctx.arc(r * 0.18, r * 0.62, r * 0.18, Math.PI, 0, true);
      ctx.stroke();
      break;
    }
    case 'V': {
      // Van (小面包车)
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(-r * 0.82, -r * 0.42, r * 1.64, r * 0.86, r * 0.2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-r * 0.62, -r * 0.26, r * 0.52, r * 0.34);
      ctx.fillRect(r * 0.04, -r * 0.26, r * 0.6, r * 0.34);
      [-0.46, 0.46].forEach((wx) => {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(r * wx, r * 0.48, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'W': {
      // Whale (喷水大鲸鱼)
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.ellipse(-r * 0.1, r * 0.12, r * 0.68, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.48, r * 0.06);
      ctx.lineTo(r * 0.88, -r * 0.3);
      ctx.lineTo(r * 0.78, r * 0.28);
      ctx.closePath();
      ctx.fill();
      // Water spout
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = r * 0.11;
      ctx.beginPath();
      ctx.moveTo(-r * 0.15, -r * 0.36);
      ctx.quadraticCurveTo(-r * 0.24, -r * 0.78, -r * 0.46, -r * 0.7);
      ctx.moveTo(-r * 0.15, -r * 0.36);
      ctx.quadraticCurveTo(-r * 0.04, -r * 0.78, r * 0.18, -r * 0.7);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.42, r * 0.08, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'X': {
      // Xylophone (彩色木琴)
      const cols = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6'];
      cols.forEach((col, i) => {
        const bx = -r * 0.74 + i * r * 0.31;
        const bh = r * (1.28 - i * 0.14);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(bx, -bh * 0.5, r * 0.24, bh, r * 0.08);
        ctx.fill();
      });
      break;
    }
    case 'Y': {
      // Yacht (白色小帆船)
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-r * 0.76, r * 0.34);
      ctx.lineTo(r * 0.76, r * 0.34);
      ctx.lineTo(r * 0.5, r * 0.72);
      ctx.lineTo(-r * 0.5, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-r * 0.04, -r * 0.78);
      ctx.lineTo(r * 0.58, r * 0.24);
      ctx.lineTo(-r * 0.04, r * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, -r * 0.54);
      ctx.lineTo(-r * 0.62, r * 0.24);
      ctx.lineTo(-r * 0.12, r * 0.24);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'Z': {
      // Zebra (黑白条纹斑马)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.08, r * 0.58, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = r * 0.13;
      [-0.3, 0.04, 0.36].forEach((sy) => {
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, r * sy);
        ctx.lineTo(r * 0.5, r * sy);
        ctx.stroke();
      });
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.14, r * 0.12, 0, Math.PI * 2);
      ctx.arc(r * 0.22, -r * 0.14, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.14, r * 0.06, 0, Math.PI * 2);
      ctx.arc(r * 0.22, -r * 0.14, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

const RAW_ALPHABET: Array<{ letter: AlphabetLetter; word: string; chinese: string }> = [
  { letter: 'A', word: 'Apple', chinese: '苹果' },
  { letter: 'B', word: 'Bus', chinese: '公交车' },
  { letter: 'C', word: 'Car', chinese: '小汽车' },
  { letter: 'D', word: 'Dog', chinese: '小狗' },
  { letter: 'E', word: 'Elephant', chinese: '大象' },
  { letter: 'F', word: 'Fish', chinese: '小鱼' },
  { letter: 'G', word: 'Giraffe', chinese: '长颈鹿' },
  { letter: 'H', word: 'House', chinese: '小房子' },
  { letter: 'I', word: 'Ice Cream', chinese: '冰淇淋' },
  { letter: 'J', word: 'Juice', chinese: '果汁' },
  { letter: 'K', word: 'Kite', chinese: '风筝' },
  { letter: 'L', word: 'Lion', chinese: '小狮子' },
  { letter: 'M', word: 'Moon', chinese: '月亮' },
  { letter: 'N', word: 'Nest', chinese: '鸟窝' },
  { letter: 'O', word: 'Orange', chinese: '橙子' },
  { letter: 'P', word: 'Panda', chinese: '熊猫' },
  { letter: 'Q', word: 'Queen', chinese: '皇冠' },
  { letter: 'R', word: 'Rocket', chinese: '小火箭' },
  { letter: 'S', word: 'Sun', chinese: '太阳' },
  { letter: 'T', word: 'Train', chinese: '小火车' },
  { letter: 'U', word: 'Umbrella', chinese: '小雨伞' },
  { letter: 'V', word: 'Van', chinese: '面包车' },
  { letter: 'W', word: 'Whale', chinese: '大鲸鱼' },
  { letter: 'X', word: 'Xylophone', chinese: '木琴' },
  { letter: 'Y', word: 'Yacht', chinese: '帆船' },
  { letter: 'Z', word: 'Zebra', chinese: '斑马' }
];

export const ALPHABET_LIST: AlphabetItem[] = RAW_ALPHABET.map((item) => ({
  letter: item.letter,
  lower: item.letter.toLowerCase(),
  word: item.word,
  chinese: item.chinese,
  drawIcon: (ctx, cx, cy, r) => drawLetterDoodle(item.letter, ctx, cx, cy, r)
}));

export const ALPHABET_DICTIONARY: Record<AlphabetLetter, AlphabetItem> = ALPHABET_LIST.reduce(
  (acc, item) => {
    acc[item.letter] = item;
    return acc;
  },
  {} as Record<AlphabetLetter, AlphabetItem>
);

/** Deterministic PRNG (Mulberry32) so all 100 levels keep stable, balanced 13-level alphabet buckets */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build the complete 100-level 2-letter assignment table:
 * - Levels 1..13 (Round 0): Strictly ordered [A,B], [C,D], ..., [Y,Z] (100% coverage, 0 duplicates).
 * - Levels 14..100 (Rounds 1..7): Each 13-level round shuffles a full 26-letter bucket with deterministic PRNG,
 *   guaranteeing every round covers all 26 letters once AND the first letter of any level NEVER matches the
 *   last letter of the immediately preceding level!
 */
const LEVEL_ALPHABET_PAIRS: Array<[AlphabetItem, AlphabetItem]> = (() => {
  const result: Array<[AlphabetItem, AlphabetItem]> = [];
  const totalRounds = Math.ceil(100 / 13); // 8 rounds covering 104 slots -> sliced to 100
  let prevLastLetter: AlphabetLetter | null = null;

  for (let round = 0; round < totalRounds; round++) {
    const deck = [...ALPHABET_LIST];
    if (round > 0) {
      const rng = mulberry32(0xabc1300 + round * 7919);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = deck[i];
        deck[i] = deck[j];
        deck[j] = tmp;
      }
      // Guarantee boundary non-repetition across round transitions
      if (prevLastLetter && deck[0].letter === prevLastLetter) {
        const swapIdx = deck.findIndex((item, idx) => idx >= 2 && item.letter !== prevLastLetter);
        if (swapIdx > 0) {
          const tmp = deck[0];
          deck[0] = deck[swapIdx];
          deck[swapIdx] = tmp;
        }
      }
    }

    for (let k = 0; k < 13 && result.length < 100; k++) {
      const first = deck[k * 2];
      const second = deck[k * 2 + 1];
      result.push([first, second]);
      prevLastLetter = second.letter;
    }
  }

  return result;
})();

const ALPHABET_CYCLE_STORAGE_KEY = 'kids_driving_alphabet_cycle_v1';

interface AlphabetCycleState {
  bag: AlphabetLetter[];
  lastPair: [AlphabetLetter, AlphabetLetter] | null;
}

function shuffleLettersRandom(letters: AlphabetLetter[]): AlphabetLetter[] {
  const arr = [...letters];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function loadAlphabetCycleState(): AlphabetCycleState {
  if (typeof window === 'undefined') {
    return { bag: [], lastPair: null };
  }
  try {
    const raw = window.localStorage.getItem(ALPHABET_CYCLE_STORAGE_KEY);
    if (!raw) return { bag: [], lastPair: null };
    const parsed = JSON.parse(raw) as Partial<AlphabetCycleState>;
    const validSet = new Set<string>(ALPHABET_LIST.map((item) => item.letter));
    const seen = new Set<AlphabetLetter>();
    const bag: AlphabetLetter[] = [];
    if (Array.isArray(parsed.bag)) {
      for (const ch of parsed.bag) {
        if (typeof ch === 'string' && validSet.has(ch) && !seen.has(ch as AlphabetLetter)) {
          seen.add(ch as AlphabetLetter);
          bag.push(ch as AlphabetLetter);
        }
      }
    }
    let lastPair: [AlphabetLetter, AlphabetLetter] | null = null;
    if (
      Array.isArray(parsed.lastPair) &&
      parsed.lastPair.length === 2 &&
      validSet.has(parsed.lastPair[0]) &&
      validSet.has(parsed.lastPair[1])
    ) {
      lastPair = [parsed.lastPair[0] as AlphabetLetter, parsed.lastPair[1] as AlphabetLetter];
    }
    return { bag, lastPair };
  } catch {
    return { bag: [], lastPair: null };
  }
}

function saveAlphabetCycleState(state: AlphabetCycleState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ALPHABET_CYCLE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota/private mode errors
  }
}

/**
 * 本地持久化随机不重复字母循环抽取器（26 字母一轮洗牌循环）：
 * - 每轮随机打乱全部 26 个字母，每关抽取 2 个不同字母，13 关完整覆盖 A–Z 零重复；
 * - 即使跨轮次重新洗牌或刷新浏览器，也会严格避开上一关出现的 2 个字母（若上一关是 A/B，下一关绝不再出现 A 或 B）。
 */
export function drawNextAlphabetPair(): [AlphabetItem, AlphabetItem] {
  const allLetters = ALPHABET_LIST.map((item) => item.letter);
  const state = loadAlphabetCycleState();
  const forbidden = new Set<AlphabetLetter>(state.lastPair ?? []);

  let bag = state.bag;
  if (bag.length < 2) {
    // Refill a fresh randomized 26-letter cycle
    bag = shuffleLettersRandom(allLetters);
  }

  // Ensure the next 2 letters drawn NEVER overlap with the immediately preceding level's pair!
  for (let slot = 0; slot < 2; slot++) {
    if (forbidden.has(bag[slot])) {
      const swapIdx = bag.findIndex((ch, idx) => idx >= 2 && !forbidden.has(ch));
      if (swapIdx >= 2) {
        const tmp = bag[slot];
        bag[slot] = bag[swapIdx];
        bag[swapIdx] = tmp;
      }
    }
  }

  // Extra safety if bag had only 2 letters left and one happened to match forbidden (e.g. legacy/corrupt storage)
  if (forbidden.has(bag[0]) || forbidden.has(bag[1]) || bag[0] === bag[1]) {
    bag = shuffleLettersRandom(allLetters);
    for (let slot = 0; slot < 2; slot++) {
      if (forbidden.has(bag[slot])) {
        const swapIdx = bag.findIndex((ch, idx) => idx >= 2 && !forbidden.has(ch));
        if (swapIdx >= 2) {
          const tmp = bag[slot];
          bag[slot] = bag[swapIdx];
          bag[swapIdx] = tmp;
        }
      }
    }
  }

  const first = bag.shift()!;
  const second = bag.shift()!;
  saveAlphabetCycleState({
    bag,
    lastPair: [first, second]
  });

  return [ALPHABET_DICTIONARY[first], ALPHABET_DICTIONARY[second]];
}

/**
 * Retrieve the assigned 2 learning letters for any level 1..100 (static fallback)
 */
export function getLevelAlphabetPair(levelId: number): [AlphabetItem, AlphabetItem] {
  const clamped = Math.max(1, Math.min(LEVEL_ALPHABET_PAIRS.length, Math.floor(levelId)));
  return LEVEL_ALPHABET_PAIRS[clamped - 1];
}

/**
 * Build 4 randomized cards (2 target letters + 2 distinct distractors) for the current challenge session
 */
export function buildAlphabetChallengeDeck(
  targetsOrLevelId: [AlphabetItem, AlphabetItem] | number,
  seedNonce = 0
): AlphabetItem[] {
  const [targetA, targetB] = Array.isArray(targetsOrLevelId)
    ? targetsOrLevelId
    : getLevelAlphabetPair(targetsOrLevelId);
  const pool = ALPHABET_LIST.filter(
    (item) => item.letter !== targetA.letter && item.letter !== targetB.letter
  );
  const seedBase = typeof targetsOrLevelId === 'number' ? targetsOrLevelId * 9973 : Math.floor(Math.random() * 100000);
  const rng = mulberry32(seedBase + seedNonce * 3137 + (Date.now() % 100000));
  // Pick 2 distinct distractors
  const idx1 = Math.floor(rng() * pool.length);
  const d1 = pool.splice(idx1, 1)[0];
  const idx2 = Math.floor(rng() * pool.length);
  const d2 = pool.splice(idx2, 1)[0];

  const cards = [targetA, targetB, d1, d2];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = cards[i];
    cards[i] = cards[j];
    cards[j] = tmp;
  }
  return cards;
}
