import React, { useEffect, useRef } from 'react';
import {
  ALPHABET_DICTIONARY,
  buildAlphabetChallengeDeck,
  type AlphabetItem,
  type AlphabetLetter
} from '../../config/alphabetConfig';
import { ABC_CONNECTOR_URLS, getAbcLetterAudioUrl } from '../../config/voiceManifest';
import { useGameStore } from '../../store/useGameStore';
import { carAudio } from '../../utils/CarAudio';
import { soundFX, voiceGuide } from '../../utils/voiceGuide';
import {
  draw3DCoinIcon,
  drawMetallicButton,
  drawTopActionIcon,
  roundRectPath,
  uiFont
} from './canvasDrawKit';

interface CardTheme {
  frameTop: string;
  frameBot: string;
  border: string;
  accent: string;
  letterColor: string;
  tintBg: string;
}

const KID_CARD_THEMES: CardTheme[] = [
  // Sky Blue (天蓝)
  {
    frameTop: '#38bdf8',
    frameBot: '#0284c7',
    border: '#bae6fd',
    accent: '#0369a1',
    letterColor: '#0284c7',
    tintBg: '#f0f9ff'
  },
  // Mango Yellow (芒果黄)
  {
    frameTop: '#facc15',
    frameBot: '#ea580c',
    border: '#fef08a',
    accent: '#c2410c',
    letterColor: '#d97706',
    tintBg: '#fffbeb'
  },
  // Strawberry Red (草莓红)
  {
    frameTop: '#fb7185',
    frameBot: '#e11d48',
    border: '#fecdd3',
    accent: '#be123c',
    letterColor: '#e11d48',
    tintBg: '#fff1f2'
  },
  // Mint Green (薄荷绿)
  {
    frameTop: '#34d399',
    frameBot: '#059669',
    border: '#a7f3d0',
    accent: '#047857',
    letterColor: '#059669',
    tintBg: '#ecfdf5'
  }
];

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
}

interface RectBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cardIndex?: number;
}

const SPARK_COLORS = ['#fbbf24', '#34d399', '#38bdf8', '#fb7185', '#a78bfa', '#facc15'];

/**
 * 纯 HTML5 2D Canvas 游戏化《ABC 字母大挑战》儿童启蒙弹窗（全 100 关通用）
 * - 零 HTML DOM 按钮，Retina HiDPI 抗锯齿绘制，横竖屏自适应
 * - 四选二顺序听音点选：支持中英双语温柔引导、点对金框绿勾与单词朗读、点错温和摇晃提示、全对礼花 +10 学霸金币解锁发车
 */
export const AlphabetLearningModal: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const isLevelLoading = useGameStore((s) => s.isLevelLoading);
  const alphabetChallengeActive = useGameStore((s) => s.alphabetChallengeActive);
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const levelResetNonce = useGameStore((s) => s.levelResetNonce);

  // Wait until LevelLoadingScreen finishes fading out before popping up & speaking!
  const active = screen === 'playing' && alphabetChallengeActive && !isLevelLoading;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const [pairA, pairB] = useGameStore.getState().currentAlphabetPair;
    const targets: [AlphabetItem, AlphabetItem] = [
      ALPHABET_DICTIONARY[pairA],
      ALPHABET_DICTIONARY[pairB]
    ];
    const cards: AlphabetItem[] = buildAlphabetChallengeDeck(targets, levelResetNonce);

    // Session runtime animation & gameplay state (kept purely in closure for butter-smooth 60 FPS Canvas!)
    let stepIdx: 0 | 1 | 2 = 0; // 0 = find target[0], 1 = find target[1], 2 = both done!
    const foundLetters = new Set<AlphabetLetter>();
    const shakeTimers = [0, 0, 0, 0];
    const popTimers = [0, 0, 0, 0];
    const pressAnims = [0, 0, 0, 0];
    let speakerPress = 0;
    let hoverId: string | null = null;
    let bannerMsg = `请找出 ${targets[0].letter}, ${targets[0].word}！`;
    let bannerMood: 'prompt' | 'success' | 'oops' = 'prompt';
    // Strict voice-completion lock: forbid tapping cards until the ENTIRE voice prompt (including 2nd letter!) finishes!
    let awaitingInitialPrompt = useGameStore.getState().voiceEnabled;
    let isVoiceLocked = awaitingInitialPrompt || voiceGuide.isPlaying();
    const unsubVoicePlaying = voiceGuide.subscribePlaying((playing) => {
      if (playing) {
        awaitingInitialPrompt = false;
        isVoiceLocked = true;
      } else if (!awaitingInitialPrompt) {
        isVoiceLocked = false;
      }
    });
    let completeElapsed = 0;
    let completedDispatched = false;
    let openAnim = 0;
    let time = 0;
    const particles: SparkParticle[] = [];
    let hitRects: RectBox[] = [];

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    const resize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);

    const spawnBurst = (cx: number, cy: number, count: number, wide = false) => {
      for (let i = 0; i < count; i++) {
        const ang = wide
          ? -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9
          : Math.random() * Math.PI * 2;
        const speed = wide ? 220 + Math.random() * 340 : 120 + Math.random() * 210;
        particles.push({
          x: cx + (Math.random() - 0.5) * (wide ? viewW * 0.35 : 36),
          y: cy + (Math.random() - 0.5) * 24,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - (wide ? 110 : 40),
          size: 6 + Math.random() * 7,
          color: SPARK_COLORS[i % SPARK_COLORS.length],
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 10,
          life: 0,
          maxLife: wide ? 1.4 : 0.85
        });
      }
    };

    const phonics = (item: AlphabetItem) => `${item.letter}, ${item.word}`;

    // Preload the 6 gentle Chinese connectors + 4 card English phonics MP3s into AudioBuffer cache for 0ms tap latency!
    voiceGuide.preloadClips([
      ABC_CONNECTOR_URLS.promptFind,
      ABC_CONNECTOR_URLS.promptNext,
      ABC_CONNECTOR_URLS.praiseGreat,
      ABC_CONNECTOR_URLS.praiseAllDone,
      ABC_CONNECTOR_URLS.goDrive,
      ABC_CONNECTOR_URLS.oopsThisIs,
      ...cards.map((c) => getAbcLetterAudioUrl(c.letter))
    ]);

    const speakCurrentPrompt = () => {
      awaitingInitialPrompt = false;
      if (stepIdx === 0) {
        const t0 = targets[0];
        if (useGameStore.getState().voiceEnabled) isVoiceLocked = true;
        voiceGuide.playAudioClips(
          [ABC_CONNECTOR_URLS.promptFind, getAbcLetterAudioUrl(t0.letter)],
          `请找出 ${phonics(t0)}`,
          true
        );
      } else if (stepIdx === 1) {
        const t1 = targets[1];
        if (useGameStore.getState().voiceEnabled) isVoiceLocked = true;
        voiceGuide.playAudioClips(
          [ABC_CONNECTOR_URLS.promptNext, getAbcLetterAudioUrl(t1.letter)],
          `再找找 ${phonics(t1)}`,
          true
        );
      }
    };

    // Crisp gentle-female MP3 prompt immediately after panel opens
    const openSpeakTimer = setTimeout(() => {
      speakCurrentPrompt();
    }, 120);

    const handleCardTap = (cardIndex: number, rect: RectBox) => {
      if (stepIdx >= 2) return;
      // Strict anti-rush voice lock: forbid tapping cards while voice is still reading!
      if (isVoiceLocked || voiceGuide.isPlaying()) return;
      soundFX.unlock();
      carAudio.unlock();

      const chosen = cards[cardIndex];
      const expected = stepIdx === 0 ? targets[0] : targets[1];
      pressAnims[cardIndex] = 1;

      if (chosen.letter === expected.letter) {
        // Correct!
        foundLetters.add(chosen.letter);
        popTimers[cardIndex] = 1;
        soundFX.playAlphabetSuccess();
        spawnBurst(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5, 22, false);

        if (stepIdx === 0) {
          stepIdx = 1;
          const nextTarget = targets[1];
          bannerMood = 'success';
          bannerMsg = `🌟 真棒！${phonics(chosen)}！再找找 ${phonics(nextTarget)}！`;
          // Lock immediately before dispatching the 4-clip praise + 2nd letter prompt!
          if (useGameStore.getState().voiceEnabled) isVoiceLocked = true;
          voiceGuide.playAudioClips(
            [
              ABC_CONNECTOR_URLS.praiseGreat,
              getAbcLetterAudioUrl(chosen.letter),
              ABC_CONNECTOR_URLS.promptNext,
              getAbcLetterAudioUrl(nextTarget.letter)
            ],
            `真棒！${phonics(chosen)}！再找找 ${phonics(nextTarget)}`,
            true
          );
        } else {
          // Both letters found! Celebrate + dismiss immediately while gentle female MP3 plays!
          stepIdx = 2;
          bannerMood = 'success';
          bannerMsg = `🎉 全对啦！${phonics(chosen)}！出发咯！`;
          soundFX.playSuccessFanfare();
          soundFX.playCoin();
          spawnBurst(viewW * 0.5, viewH * 0.48, 64, true);
          voiceGuide.playAudioClips(
            [
              ABC_CONNECTOR_URLS.praiseAllDone,
              getAbcLetterAudioUrl(chosen.letter),
              ABC_CONNECTOR_URLS.goDrive
            ],
            `全对啦！${phonics(chosen)}！出发咯！`,
            true
          );
        }
      } else if (foundLetters.has(chosen.letter)) {
        popTimers[cardIndex] = 0.5;
        soundFX.playButtonClick();
        bannerMood = 'prompt';
        bannerMsg = `这是 ${phonics(chosen)}，再找找 ${phonics(expected)}！`;
        if (useGameStore.getState().voiceEnabled) isVoiceLocked = true;
        voiceGuide.playAudioClips(
          [
            ABC_CONNECTOR_URLS.oopsThisIs,
            getAbcLetterAudioUrl(chosen.letter),
            ABC_CONNECTOR_URLS.promptNext,
            getAbcLetterAudioUrl(expected.letter)
          ],
          `这是 ${phonics(chosen)}，再找找 ${phonics(expected)}`,
          true
        );
      } else {
        // Gentle wrong tap: friendly card shake, zero penalty, crisp gentle-female MP3 phonics guidance!
        shakeTimers[cardIndex] = 1;
        soundFX.playAlphabetGentleOops();
        bannerMood = 'oops';
        bannerMsg = `💡 这是 ${phonics(chosen)}，再找找 ${phonics(expected)}！`;
        if (useGameStore.getState().voiceEnabled) isVoiceLocked = true;
        voiceGuide.playAudioClips(
          [
            ABC_CONNECTOR_URLS.oopsThisIs,
            getAbcLetterAudioUrl(chosen.letter),
            ABC_CONNECTOR_URLS.promptNext,
            getAbcLetterAudioUrl(expected.letter)
          ],
          `这是 ${phonics(chosen)}，再找找 ${phonics(expected)}`,
          true
        );
      }
    };

    const findHit = (x: number, y: number): RectBox | null => {
      for (let i = hitRects.length - 1; i >= 0; i--) {
        const r = hitRects[i];
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
          return r;
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      soundFX.unlock();
      carAudio.unlock();
      const hit = findHit(e.clientX, e.clientY);
      if (!hit) return;

      if (hit.id === 'abc-speaker') {
        speakerPress = 1;
        soundFX.playButtonClick();
        speakCurrentPrompt();
      } else if (hit.cardIndex !== undefined) {
        if (isVoiceLocked || voiceGuide.isPlaying()) return;
        handleCardTap(hit.cardIndex, hit);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      e.stopPropagation();
      if (e.pointerType !== 'mouse') return;
      const hit = findHit(e.clientX, e.clientY);
      hoverId = hit ? hit.id : null;
      if (hit && hit.cardIndex !== undefined && (isVoiceLocked || voiceGuide.isPlaying()) && stepIdx < 2) {
        canvas.style.cursor = 'wait';
      } else {
        canvas.style.cursor = hit ? 'pointer' : 'default';
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);

    let rafId = 0;
    let lastNow = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      time += dt;
      openAnim = Math.min(1, openAnim + dt * 5.2);

      // Update card feedback springs
      for (let i = 0; i < 4; i++) {
        shakeTimers[i] = Math.max(0, shakeTimers[i] - dt * 2.2);
        popTimers[i] = Math.max(0, popTimers[i] - dt * 2.4);
        pressAnims[i] = Math.max(0, pressAnims[i] - dt * 6.0);
      }
      speakerPress = Math.max(0, speakerPress - dt * 6.0);

      // Dismiss immediately & smoothly while "全对啦！B！出发咯！" plays — zero sluggish waiting!
      let dismissScale = 1;
      let dismissAlpha = 1;
      if (stepIdx === 2) {
        completeElapsed += dt;
        if (completeElapsed > 0.1) {
          const closeT = Math.min(1, (completeElapsed - 0.1) / 0.24);
          dismissScale = 1 - closeT * 0.12;
          dismissAlpha = 1 - closeT;
          if (closeT >= 1 && !completedDispatched) {
            completedDispatched = true;
            const st = useGameStore.getState();
            st.completeAlphabetChallenge(10);
            st.showToast('🌟 全对啦！出发开车咯！');
            return;
          }
        }
      }

      // Update sparkle & confetti particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += 460 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
      }

      // ==================== RENDER FULL-SCREEN RETINA CANVAS 2D MODAL ====================
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      // Semi-transparent tinted scrim over CSS frosted backdrop-blur-md
      ctx.fillStyle = `rgba(7, 13, 28, ${(0.56 * dismissAlpha).toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);

      const isPortrait = viewH > viewW;
      const isCompact = viewW < 760;

      // Responsive outer panel geometry
      const panelW = isPortrait
        ? Math.min(460, viewW - 24)
        : Math.min(860, viewW - 40);
      const panelH = isPortrait
        ? Math.min(viewH - 36, 590)
        : Math.min(viewH - 44, 470);
      const panelX = (viewW - panelW) * 0.5;
      const panelY = (viewH - panelH) * 0.5;

      // Pop-in elastic easing
      const easeOutBack = (x: number) => {
        const c1 = 1.45;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
      };
      const animScale = easeOutBack(openAnim) * dismissScale;

      ctx.save();
      ctx.globalAlpha = dismissAlpha;
      ctx.translate(viewW * 0.5, viewH * 0.5);
      ctx.scale(animScale, animScale);
      ctx.translate(-viewW * 0.5, -viewH * 0.5);

      // Main playful glossy rounded container
      ctx.save();
      roundRectPath(ctx, panelX, panelY, panelW, panelH, 26);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 12;
      const panelGrad = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelH);
      panelGrad.addColorStop(0, '#172554');
      panelGrad.addColorStop(0.5, '#0f172a');
      panelGrad.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = panelGrad;
      ctx.fill();
      ctx.restore();

      // Colorful glowing border around panel
      const borderGrad = ctx.createLinearGradient(panelX, panelY, panelX + panelW, panelY + panelH);
      borderGrad.addColorStop(0, '#38bdf8');
      borderGrad.addColorStop(0.5, '#facc15');
      borderGrad.addColorStop(1, '#34d399');
      roundRectPath(ctx, panelX, panelY, panelW, panelH, 26);
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Top playful rainbow header strip
      const headH = isCompact ? 62 : 66;
      ctx.save();
      roundRectPath(ctx, panelX + 3, panelY + 3, panelW - 6, headH, 22);
      const headGrad = ctx.createLinearGradient(panelX, panelY, panelX + panelW, panelY);
      headGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
      headGrad.addColorStop(0.5, 'rgba(250, 204, 21, 0.16)');
      headGrad.addColorStop(1, 'rgba(52, 211, 153, 0.22)');
      ctx.fillStyle = headGrad;
      ctx.fill();
      ctx.restore();

      // Left title badge
      ctx.fillStyle = '#fef08a';
      ctx.font = uiFont(isCompact ? 16 : 20, 900);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎓 ABC 字母大挑战', panelX + 20, panelY + 25);

      // Level task subtitle & step letter pills: 第 X 关启蒙任务：找出字母 [ A ] 和 [ B ]
      const taskText = `第 ${currentLevelId} 关启蒙任务：找出字母`;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = uiFont(isCompact ? 11.5 : 13.5, 700);
      ctx.fillText(taskText, panelX + 20, panelY + 49);
      const textW = ctx.measureText(taskText).width;

      // Target Letter Progress Chips [ A ] & [ B ]
      const chipStartX = panelX + 26 + textW;
      const chipY = panelY + 38;
      targets.forEach((tgt, ti) => {
        const cx = chipStartX + ti * 48;
        const done = foundLetters.has(tgt.letter);
        const isCurrent = stepIdx === ti;
        const pulse = isCurrent ? 0.5 + 0.5 * Math.sin(time * 6) : 0;

        roundRectPath(ctx, cx, chipY, 34, 22, 7);
        ctx.fillStyle = done ? '#059669' : isCurrent ? '#f59e0b' : '#1e293b';
        if (isCurrent) {
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 8 + pulse * 6;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = done ? '#6ee7b7' : isCurrent ? '#fef08a' : '#475569';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = done ? '#ffffff' : isCurrent ? '#0f172a' : '#cbd5e1';
        ctx.font = uiFont(13, 900, true);
        ctx.textAlign = 'center';
        ctx.fillText(done ? `✓${tgt.letter}` : tgt.letter, cx + 17, chipY + 11.5);

        if (ti === 0) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = uiFont(12, 700);
          ctx.fillText('和', cx + 41, chipY + 11.5);
        }
      });

      // Top-Right Speaker Replay Button (【小喇叭】)
      const spkW = isCompact ? 46 : 104;
      const spkH = 40;
      const spkX = panelX + panelW - spkW - 16;
      const spkY = panelY + 14;
      drawMetallicButton(ctx, spkX, spkY, spkW, spkH, {
        topColor: '#f59e0b',
        bottomColor: '#d97706',
        borderColor: '#fef08a',
        glowColor: 'rgba(251, 191, 36, 0.45)',
        glowBlur: 12,
        radius: 12,
        press: speakerPress,
        hovered: hoverId === 'abc-speaker'
      });
      drawTopActionIcon(
        ctx,
        'voice',
        isCompact ? spkX + spkW * 0.5 : spkX + 24,
        spkY + spkH * 0.5,
        10
      );
      if (!isCompact) {
        ctx.fillStyle = '#0f172a';
        ctx.font = uiFont(13, 900);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('再听一遍', spkX + 40, spkY + spkH * 0.5 + 0.5);
      }

      const nextHits: RectBox[] = [
        { id: 'abc-speaker', x: spkX, y: spkY, w: spkW, h: spkH }
      ];

      // Voice Prompt Banner Pill right below header (shows animated soundwave lock while speaking!)
      const cardsLockedNow = (isVoiceLocked || voiceGuide.isPlaying()) && stepIdx < 2;
      const banX = panelX + 18;
      const banY = panelY + headH + 10;
      const banW = panelW - 36;
      const banH = isCompact ? 42 : 44;
      roundRectPath(ctx, banX, banY, banW, banH, 14);
      ctx.fillStyle = cardsLockedNow
        ? 'rgba(245, 158, 11, 0.24)'
        : bannerMood === 'success'
          ? 'rgba(16, 185, 129, 0.22)'
          : bannerMood === 'oops'
            ? 'rgba(251, 146, 60, 0.22)'
            : 'rgba(56, 189, 248, 0.2)';
      ctx.fill();
      ctx.strokeStyle = cardsLockedNow
        ? '#facc15'
        : bannerMood === 'success'
          ? '#34d399'
          : bannerMood === 'oops'
            ? '#fb923c'
            : '#38bdf8';
      ctx.lineWidth = cardsLockedNow ? 2.2 : 1.6;
      ctx.stroke();

      if (cardsLockedNow) {
        // Animated 5-bar bouncing audio equalizer + "请仔细听语音..."
        const label = '🔊 请仔细听语音...';
        ctx.fillStyle = '#fef08a';
        ctx.font = uiFont(isCompact ? 14 : 16.5, 900);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(label).width;
        ctx.fillText(label, banX + banW * 0.5 - 14, banY + banH * 0.5 + 0.5);

        const eqStartX = banX + banW * 0.5 + tw * 0.5 - 4;
        const eqCy = banY + banH * 0.5;
        for (let b = 0; b < 5; b++) {
          const bh = 6 + (0.5 + 0.5 * Math.sin(time * 12 + b * 1.15)) * 14;
          roundRectPath(ctx, eqStartX + b * 6, eqCy - bh * 0.5, 3.6, bh, 2);
          ctx.fillStyle = '#facc15';
          ctx.fill();
        }
      } else {
        ctx.fillStyle =
          bannerMood === 'success'
            ? '#a7f3d0'
            : bannerMood === 'oops'
              ? '#fed7aa'
              : '#f8fafc';
        ctx.font = uiFont(isCompact ? 13 : 16, 900);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bannerMsg, banX + banW * 0.5, banY + banH * 0.5 + 0.5);
      }

      // ==================== 4 OVERSIZED ROUNDED 3D KID-FRIENDLY LETTER CARDS ====================
      const cardsTop = banY + banH + 16;
      const cardsBottomPad = 24;
      const cardsAreaH = panelY + panelH - cardsTop - cardsBottomPad;
      const cardsPadX = 20;
      const cardsAreaW = panelW - cardsPadX * 2;

      const useGrid2x2 = isPortrait || viewW < 700;
      const cols = useGrid2x2 ? 2 : 4;
      const rows = useGrid2x2 ? 2 : 1;
      const gapX = isCompact ? 14 : 18;
      const gapY = 14;
      const cardW = (cardsAreaW - gapX * (cols - 1)) / cols;
      const cardH = Math.min(useGrid2x2 ? 205 : 292, (cardsAreaH - gapY * (rows - 1)) / rows);
      const gridStartY = cardsTop + (cardsAreaH - (cardH * rows + gapY * (rows - 1))) * 0.5;

      cards.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const baseX = panelX + cardsPadX + col * (cardW + gapX);
        const baseY = gridStartY + row * (cardH + gapY);

        nextHits.push({
          id: `abc-card-${idx}`,
          x: baseX,
          y: baseY,
          w: cardW,
          h: cardH,
          cardIndex: idx
        });

        const theme = KID_CARD_THEMES[idx % KID_CARD_THEMES.length];
        const isFound = foundLetters.has(item.letter);
        const isHovered = !cardsLockedNow && hoverId === `abc-card-${idx}`;
        const shakeOffset =
          shakeTimers[idx] > 0
            ? Math.sin(shakeTimers[idx] * Math.PI * 6) * 11 * shakeTimers[idx]
            : 0;
        const popScale =
          popTimers[idx] > 0 ? 1 + Math.sin(popTimers[idx] * Math.PI) * 0.08 : 1;
        const pressScale = 1 - pressAnims[idx] * 0.06;
        const hoverLift = isHovered && !isFound ? -5 : 0;

        const cx = baseX + cardW * 0.5 + shakeOffset;
        const cy = baseY + cardH * 0.5 + hoverLift;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(popScale * pressScale, popScale * pressScale);
        ctx.translate(-cardW * 0.5, -cardH * 0.5);

        // 3D Extruded Bottom Lip Shadow
        roundRectPath(ctx, 0, 7, cardW, cardH, 22);
        ctx.fillStyle = isFound ? '#b45309' : theme.accent;
        ctx.fill();

        // Main Colored Glossy Card Shell
        ctx.save();
        roundRectPath(ctx, 0, 0, cardW, cardH, 22);
        ctx.shadowColor = isFound
          ? 'rgba(250, 204, 21, 0.72)'
          : isHovered
            ? 'rgba(255, 255, 255, 0.35)'
            : 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = isFound ? 24 : 14;
        const shellGrad = ctx.createLinearGradient(0, 0, 0, cardH);
        if (isFound) {
          shellGrad.addColorStop(0, '#fde047');
          shellGrad.addColorStop(1, '#f59e0b');
        } else {
          shellGrad.addColorStop(0, theme.frameTop);
          shellGrad.addColorStop(1, theme.frameBot);
        }
        ctx.fillStyle = shellGrad;
        ctx.fill();
        ctx.restore();

        // Crisp Bright Inner White Faceplate (ultra-high contrast for 3+ year olds!)
        const inset = 7;
        roundRectPath(ctx, inset, inset, cardW - inset * 2, cardH - inset * 2, 16);
        ctx.fillStyle = isFound ? '#fefce8' : theme.tintBg;
        ctx.fill();

        // Top playful glossy highlight strip
        ctx.save();
        roundRectPath(ctx, inset, inset, cardW - inset * 2, (cardH - inset * 2) * 0.38, 16);
        const gloss = ctx.createLinearGradient(0, inset, 0, cardH * 0.4);
        gloss.addColorStop(0, 'rgba(255,255,255,0.68)');
        gloss.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gloss;
        ctx.fill();
        ctx.restore();

        // Giant Bold Rounded Letterform: e.g. "A a"
        const bigFontSize = Math.min(cardW * 0.36, cardH * 0.28);
        ctx.fillStyle = isFound ? '#b45309' : theme.letterColor;
        ctx.font = `900 ${Math.round(bigFontSize)}px "Fredoka", "Nunito", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${item.letter} ${item.lower}`, cardW * 0.5, cardH * 0.27);

        // Hand-Drawn Cartoon Doodle Icon right below the letter!
        const iconR = Math.min(cardW * 0.2, cardH * 0.165);
        item.drawIcon(ctx, cardW * 0.5, cardH * 0.58, iconR);

        // English Word + Chinese Subtitle at Bottom of Card
        ctx.fillStyle = '#0f172a';
        ctx.font = uiFont(Math.min(18, cardW * 0.115), 900);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.word, cardW * 0.5, cardH * 0.82);

        ctx.fillStyle = '#64748b';
        ctx.font = uiFont(Math.min(13, cardW * 0.085), 700);
        ctx.fillText(item.chinese, cardW * 0.5, cardH * 0.915);

        // Outer Card Border (Gold Glow when Found, Radiant Ready Glow when Unlocked, Soft Dim Overlay while Voice Plays!)
        if (cardsLockedNow && !isFound) {
          roundRectPath(ctx, 0, 0, cardW, cardH, 22);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
          ctx.fill();
          // Tiny animated listening wave pill in top-right corner
          roundRectPath(ctx, cardW - 34, 10, 24, 20, 8);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          ctx.fill();
          for (let wb = 0; wb < 3; wb++) {
            const wh = 4 + (0.5 + 0.5 * Math.sin(time * 11 + wb * 1.4)) * 8;
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cardW - 28 + wb * 5, 20 - wh * 0.5, 2.6, wh);
          }
        }

        roundRectPath(ctx, 0, 0, cardW, cardH, 22);
        ctx.strokeStyle = isFound
          ? '#fef08a'
          : cardsLockedNow
            ? 'rgba(148, 163, 184, 0.55)'
            : isHovered
              ? '#ffffff'
              : theme.border;
        ctx.lineWidth = isFound ? 4 : !cardsLockedNow ? 3 : 2;
        ctx.stroke();

        // Emerald Checkmark Success Badge at Top-Right Corner when Found!
        if (isFound) {
          const br = 17;
          const bx = cardW - 16;
          const by = 16;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fillStyle = '#10b981';
          ctx.shadowColor = 'rgba(16, 185, 129, 0.7)';
          ctx.shadowBlur = 10;
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.8;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(bx - 7, by + 1);
          ctx.lineTo(bx - 2, by + 6);
          ctx.lineTo(bx + 8, by - 6);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();
        }

        ctx.restore();
      });

      hitRects = nextHits;

      // Floating "+10 学霸金币" Celebration Stamp Overlay when both letters completed!
      if (stepIdx === 2) {
        const badgeW = 248;
        const badgeH = 54;
        const bx = (viewW - badgeW) * 0.5;
        const by = panelY + panelH - 36;
        drawMetallicButton(ctx, bx, by, badgeW, badgeH, {
          topColor: '#f59e0b',
          bottomColor: '#b45309',
          borderColor: '#fef08a',
          glowColor: 'rgba(251, 191, 36, 0.85)',
          glowBlur: 24,
          radius: 16
        });
        draw3DCoinIcon(ctx, bx + 32, by + badgeH * 0.5, 15, time);
        ctx.fillStyle = '#ffffff';
        ctx.font = uiFont(19, 900);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('奖励 +10 学霸金币!', bx + 56, by + badgeH * 0.5 + 1);
      }

      ctx.restore(); // end modal transform

      // Render Sparkles & Confetti Particles on Top
      for (const p of particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha * dismissAlpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(openSpeakTimer);
      unsubVoicePlaying();
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
    };
  }, [active, currentLevelId, levelResetNonce]);

  if (!active) return null;

  return (
    <canvas
      id="alphabet-learning-canvas"
      ref={canvasRef}
      className="pointer-events-auto fixed inset-0 z-40 block h-[100dvh] w-full touch-none select-none backdrop-blur-md"
    />
  );
};
