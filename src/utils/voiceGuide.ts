import {
  getElevatorArrivedUrl,
  getElevatorGoingUrl,
  getElevatorPressUrl,
  getElevatorWrongUrl,
  resolveVoiceUrlsForText
} from '../config/voiceManifest';
import { useGameStore } from '../store/useGameStore';
import { carAudio } from './CarAudio';
import { resolvePublicUrl } from './publicUrl';

/**
 * Web Audio API 程序化音效合成器（零外部音频依赖）
 */
class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private lastRadarBeepTime = 0;
  private activeIntervals = new Set<ReturnType<typeof setInterval>>();
  private elevatorHumOsc1: OscillatorNode | null = null;
  private elevatorHumOsc2: OscillatorNode | null = null;
  private elevatorHumGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private carouselTimer: ReturnType<typeof setInterval> | null = null;
  private carouselStep = 0;

  public registerInterval(id: ReturnType<typeof setInterval>) {
    this.activeIntervals.add(id);
  }

  public clearAllIntervals() {
    this.activeIntervals.forEach((id) => clearInterval(id));
    this.activeIntervals.clear();
  }

  public stopElevatorHum() {
    if (this.elevatorHumGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.elevatorHumGain.gain.cancelScheduledValues(now);
        this.elevatorHumGain.gain.setValueAtTime(0, now);
      } catch {
        // ignore
      }
    }
    [this.elevatorHumOsc1, this.elevatorHumOsc2].forEach((osc) => {
      if (!osc) return;
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore
      }
    });
    if (this.elevatorHumGain) {
      try {
        this.elevatorHumGain.disconnect();
      } catch {
        // ignore
      }
    }
    this.elevatorHumOsc1 = null;
    this.elevatorHumOsc2 = null;
    this.elevatorHumGain = null;
  }

  public startElevatorHum() {
    const ctx = this.getContext();
    if (!ctx) return;
    this.stopElevatorHum();
    try {
      const now = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.048, now + 0.35);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(76, now);
      osc1.frequency.linearRampToValueAtTime(92, now + 0.5);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(152, now);
      osc2.frequency.linearRampToValueAtTime(184, now + 0.5);

      const subGain = ctx.createGain();
      subGain.gain.value = 0.32;

      osc1.connect(filter);
      osc2.connect(subGain);
      subGain.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);

      this.elevatorHumOsc1 = osc1;
      this.elevatorHumOsc2 = osc2;
      this.elevatorHumGain = gain;
    } catch {
      this.stopElevatorHum();
    }
  }

  public playElevatorDing() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Authentic crisp two-tone luxury elevator arrival bell (G5 -> C6 with warm bell overtones)
    const notes = [
      { freq: 783.99, off: 0, dur: 0.72, vol: 0.16 },
      { freq: 1567.98, off: 0, dur: 0.42, vol: 0.055 },
      { freq: 1046.5, off: 0.19, dur: 0.92, vol: 0.18 },
      { freq: 2093.0, off: 0.19, dur: 0.48, vol: 0.06 }
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.off);
      gain.gain.setValueAtTime(0.001, now + n.off);
      gain.gain.exponentialRampToValueAtTime(n.vol, now + n.off + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.off + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.off);
      osc.stop(now + n.off + n.dur + 0.03);
    });
  }

  public playElevatorGateMotor() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.28);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public stopRainAmbient() {
    if (this.rainGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.rainGain.gain.cancelScheduledValues(now);
        this.rainGain.gain.setValueAtTime(0, now);
      } catch {
        // ignore
      }
    }
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // ignore
      }
      this.rainSource = null;
    }
    if (this.rainGain) {
      try {
        this.rainGain.disconnect();
      } catch {
        // ignore
      }
      this.rainGain = null;
    }
  }

  public startRainAmbient(heavy: boolean) {
    const ctx = this.getContext();
    if (!ctx) return;
    this.stopRainAmbient();
    try {
      const sampleRate = ctx.sampleRate;
      const len = sampleRate * 2;
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      // Soft pink-ish filtered rain noise
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 0.6;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = heavy ? 1150 : 880;
      filter.Q.value = 0.55;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(heavy ? 0.075 : 0.04, ctx.currentTime + 0.5);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.rainSource = src;
      this.rainGain = gain;
    } catch {
      this.stopRainAmbient();
    }
  }

  public stopCarouselMusic() {
    if (this.carouselTimer) {
      clearInterval(this.carouselTimer);
      this.carouselTimer = null;
    }
  }

  public startCarouselMusic() {
    if (this.carouselTimer) return;
    // Cheerful gentle Twinkle-Star / Merry-Go-Round music-box melody!
    const melody = [523.25, 523.25, 783.99, 783.99, 880.0, 880.0, 783.99, 0, 698.46, 698.46, 659.25, 659.25, 587.33, 587.33, 523.25, 0];
    this.carouselStep = 0;
    const playNote = () => {
      const st = useGameStore.getState();
      if (st.screen !== 'playing' || !st.sfxEnabled) {
        this.stopCarouselMusic();
        return;
      }
      const ctx = this.getContext();
      if (!ctx) return;
      const freq = melody[this.carouselStep % melody.length];
      this.carouselStep += 1;
      if (freq <= 0) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    };
    playNote();
    this.carouselTimer = setInterval(playNote, 360);
  }

  public stopAllSfx() {
    this.clearAllIntervals();
    this.stopElevatorHum();
    this.stopRainAmbient();
    this.stopCarouselMusic();
    this.lastRadarBeepTime = 0;
    carAudio.stopAll();
  }

  public unlock() {
    carAudio.unlock();
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getContext(): AudioContext | null {
    if (!useGameStore.getState().sfxEnabled) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  /** Shared unlocked AudioContext for zero-latency pre-generated MP3 voice playback (independent of SFX mute!) */
  public getVoiceAudioContext(): AudioContext | null {
    if (!this.ctx) this.unlock();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public updateEngine(speedKmh: number, throttle: number, isElectric: boolean) {
    carAudio.update(speedKmh, throttle, isElectric, useGameStore.getState().gear === 'P');
  }

  public silenceEngine() {
    carAudio.silence();
  }

  public updateRadarBeep(minDistanceMeters: number, active: boolean) {
    if (!active || minDistanceMeters >= 2.0) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const now = performance.now();
    // Distance 2.0m -> interval 520ms; Distance 0.4m -> interval 95ms
    const clamped = Math.max(0.35, Math.min(2.0, minDistanceMeters));
    const intervalMs = 95 + ((clamped - 0.35) / 1.65) * 430;
    if (now - this.lastRadarBeepTime < intervalMs) return;
    this.lastRadarBeepTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const pitch = clamped < 0.7 ? 1850 : clamped < 1.3 ? 1480 : 1180;
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.085);
  }

  public playEtcBeep() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.12].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 1950 : 2350, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  }

  public playHorn(friendly = true) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = friendly ? [440, 554.37] : [349.23, 440];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
      gain.gain.setValueAtTime(0.1, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }

  public playGearShift() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp tactile automotive shift lever mechanical click + low detent thud
    [
      { freq: 420, endFreq: 210, offset: 0, vol: 0.1 },
      { freq: 185, endFreq: 95, offset: 0.045, vol: 0.13 }
    ].forEach((p) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.freq, now + p.offset);
      osc.frequency.exponentialRampToValueAtTime(p.endFreq, now + p.offset + 0.06);
      gain.gain.setValueAtTime(p.vol, now + p.offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + p.offset + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + p.offset);
      osc.stop(now + p.offset + 0.075);
    });
  }

  public playSpeedBump() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now + offset);
      osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.09);
      gain.gain.setValueAtTime(0.18, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    });
  }

  public playCoin() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [987.77, 1318.51];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.08 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.24);
    });
  }

  public playGateRaise() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.35);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playCraneLift() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.45);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.85);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.92);
  }

  public playSuccessFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((freq, i) => {
      const start = now + i * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + (i === 3 ? 0.55 : 0.2));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + (i === 3 ? 0.58 : 0.22));
    });
  }

  public playButtonClick() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.045);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playRefuelTick() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.15);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playTurnSignalClick(high: boolean) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(high ? 920 : 680, now);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playAlphabetSuccess() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Bright cheerful xylophone/glockenspiel triad (C6 -> E6 -> G6)
    [1046.5, 1318.5, 1567.98].forEach((freq, i) => {
      const start = now + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.32);
    });
  }

  public playAlphabetGentleOops() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Soft friendly wooden boing (gentle, never scary or harsh for toddlers)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playCarDoor(opening: boolean) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp metallic latch click + warm damped automotive door thud
    const steps = opening
      ? [
          { f0: 540, f1: 280, off: 0, dur: 0.055, vol: 0.09 },
          { f0: 150, f1: 72, off: 0.07, dur: 0.11, vol: 0.14 }
        ]
      : [
          { f0: 165, f1: 58, off: 0, dur: 0.13, vol: 0.18 },
          { f0: 460, f1: 240, off: 0.05, dur: 0.045, vol: 0.07 }
        ];
    steps.forEach((s) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(s.f0, now + s.off);
      osc.frequency.exponentialRampToValueAtTime(s.f1, now + s.off + s.dur);
      gain.gain.setValueAtTime(s.vol, now + s.off);
      gain.gain.exponentialRampToValueAtTime(0.001, now + s.off + s.dur + 0.01);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + s.off);
      osc.stop(now + s.off + s.dur + 0.02);
    });
  }
}

export const soundFX = new SoundSynthesizer();

/**
 * 中文儿童语音指引防重叠队列（基于 Web Speech API）
 */
export interface BilingualSegment {
  text: string;
  lang: 'zh-CN' | 'en-US';
  rate?: number;
  pitch?: number;
}

const NATURAL_ZH_VOICE_PREFS = [
  'microsoft xiaoxiao',
  'xiaoxiao',
  'ting-ting',
  'tingting',
  'meijia',
  'google 普通话',
  'google chinese',
  'xiaoyi',
  'yunjian',
  'huihui',
  'sin-ji'
];

const NATURAL_EN_VOICE_PREFS = [
  'samantha',
  'google us english',
  'microsoft jenny',
  'microsoft aria',
  'jenny',
  'aria',
  'ava',
  'allison',
  'zira'
];

/**
 * 智能中英分段解析器：
 * 严禁将中文与英文字母/单词混在同一句 SpeechSynthesisUtterance 中，
 * 自动按中文片段与英文片段精准切分，确保中文走温柔中文女声、英文走纯正美式英语女声！
 */
function splitMixedTextToSegments(raw: string): BilingualSegment[] {
  // Strip emoji / decorative symbols that TTS engines sometimes misread awkwardly
  const cleaned = raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];

  const segments: BilingualSegment[] = [];
  // Match pure English words/letter runs (including multi-word English phrases like "Ice Cream" or "A, Apple")
  const tokenRegex = /([A-Za-z]+(?:[\s,'-]+[A-Za-z]+)*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    const zhChunk = cleaned.slice(lastIdx, match.index).replace(/^[,，。！!？?\s]+|[\s]+$/g, '').trim();
    if (zhChunk && /[\u4e00-\u9fff0-9]/.test(zhChunk)) {
      segments.push({ text: zhChunk, lang: 'zh-CN' });
    }
    const enChunk = match[1].trim();
    if (enChunk) {
      segments.push({
        text: enChunk,
        lang: 'en-US',
        rate: 0.94
      });
    }
    lastIdx = match.index + match[0].length;
  }

  const tailZh = cleaned.slice(lastIdx).replace(/^[\s]+/, '').trim();
  if (tailZh && /[\u4e00-\u9fff0-9]/.test(tailZh)) {
    segments.push({ text: tailZh, lang: 'zh-CN' });
  }

  if (segments.length === 0) {
    return [{ text: cleaned, lang: /[A-Za-z]/.test(cleaned) ? 'en-US' : 'zh-CN' }];
  }
  return segments;
}

/**
 * 预生成温柔女声 MP3 静态资源优先语音引擎（zh-CN-XiaoxiaoNeural + en-US-JennyNeural）：
 * - 优先使用项目打包内置的高品质温柔女声 MP3 资源，经 Web Audio API AudioBuffer 解码缓存，
 *   实现 iPhone/iPad/Android/微信/桌面 全平台 100% 一致音质、0ms 延迟秒播与无卡顿接力连读！
 * - 仅在遇到未收录的临时文案或极端离线失败时，优雅回退至浏览器 Web Speech API。
 */
class VoiceGuideQueue {
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingPromises = new Map<string, Promise<AudioBuffer | null>>();
  private activeSource: AudioBufferSourceNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private clipQueue: string[] = [];
  private playingClips = false;
  private lastClipUrls: string[] = [];

  private speechQueue: BilingualSegment[] = [];
  private speakingTts = false;
  private lastSpokenSummary = '';
  private lastSpokenAt = 0;
  private cachedZhVoice: SpeechSynthesisVoice | null = null;
  private cachedEnVoice: SpeechSynthesisVoice | null = null;
  private pauseTimer: ReturnType<typeof setTimeout> | null = null;
  private safetyUnlockTimer: ReturnType<typeof setTimeout> | null = null;
  private isPlayingNow = false;
  private playingListeners = new Set<(playing: boolean) => void>();
  private sessionToken = 0;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.refreshVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.refreshVoices();
      };
    }
  }

  /** Whether a voice guidance sequence is currently playing (used to lock ABC cards until spoken!) */
  public isPlaying(): boolean {
    return this.isPlayingNow;
  }

  /** Subscribe to voice playback lock transitions (true when speaking, false the instant queue ends) */
  public subscribePlaying(listener: (playing: boolean) => void): () => void {
    this.playingListeners.add(listener);
    listener(this.isPlayingNow);
    return () => {
      this.playingListeners.delete(listener);
    };
  }

  private setPlayingState(playing: boolean, maxSafetyMs = 4500) {
    if (this.safetyUnlockTimer) {
      clearTimeout(this.safetyUnlockTimer);
      this.safetyUnlockTimer = null;
    }
    if (playing) {
      // 4.5s hard safety fallback so no browser quirk can EVER leave ABC cards permanently locked!
      const lockToken = this.sessionToken;
      this.safetyUnlockTimer = setTimeout(() => {
        if (this.sessionToken === lockToken && this.isPlayingNow) {
          this.isPlayingNow = false;
          this.playingListeners.forEach((fn) => fn(false));
        }
      }, maxSafetyMs);
    }
    if (this.isPlayingNow !== playing) {
      this.isPlayingNow = playing;
      this.playingListeners.forEach((fn) => fn(playing));
    }
  }

  private refreshVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return;

    const scoreVoice = (v: SpeechSynthesisVoice, prefs: string[], langPrefix: string): number => {
      const lang = (v.lang || '').toLowerCase();
      if (!lang.startsWith(langPrefix)) return -1;
      const name = (v.name || '').toLowerCase();
      let score = 10;
      if (langPrefix === 'zh' && (lang.includes('zh-cn') || lang.includes('zh_cn'))) score += 20;
      if (langPrefix === 'en' && (lang.includes('en-us') || lang.includes('en_us'))) score += 20;
      if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 25;
      for (let i = 0; i < prefs.length; i++) {
        if (name.includes(prefs[i])) {
          score += 100 - i * 6;
          break;
        }
      }
      return score;
    };

    let bestZh: SpeechSynthesisVoice | null = null;
    let bestZhScore = -1;
    let bestEn: SpeechSynthesisVoice | null = null;
    let bestEnScore = -1;

    for (const v of voices) {
      const zs = scoreVoice(v, NATURAL_ZH_VOICE_PREFS, 'zh');
      if (zs > bestZhScore) {
        bestZhScore = zs;
        bestZh = v;
      }
      const es = scoreVoice(v, NATURAL_EN_VOICE_PREFS, 'en');
      if (es > bestEnScore) {
        bestEnScore = es;
        bestEn = v;
      }
    }

    this.cachedZhVoice = bestZh;
    this.cachedEnVoice = bestEn;
  }

  private clearPendingTimer() {
    if (this.pauseTimer) {
      clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
  }

  private stopActiveAudioOnly() {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // ignore already stopped
      }
      this.activeSource = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.onended = null;
        this.activeHtmlAudio.onerror = null;
        this.activeHtmlAudio.pause();
      } catch {
        // ignore
      }
      this.activeHtmlAudio = null;
    }
  }

  /** Preload & decode MP3 voice clips into memory so taps respond with 0ms latency */
  public preloadClips(urls: string[]) {
    if (typeof window === 'undefined') return;
    for (const url of urls) {
      if (!url || this.bufferCache.has(url) || this.loadingPromises.has(url)) continue;
      void this.loadAudioBuffer(url);
    }
  }

  private async loadAudioBuffer(url: string): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(url);
    if (cached) return cached;

    const inflight = this.loadingPromises.get(url);
    if (inflight) return inflight;

    const promise = (async () => {
      try {
        const res = await fetch(resolvePublicUrl(url));
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const ctx = soundFX.getVoiceAudioContext();
        if (!ctx) return null;
        const decoded = await ctx.decodeAudioData(arr.slice(0));
        this.bufferCache.set(url, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loadingPromises.delete(url);
      }
    })();

    this.loadingPromises.set(url, promise);
    return promise;
  }

  /**
   * 播放预生成的项目 MP3 温柔女声片段序列（支持无缝接力连播，如 请找出 -> A, Apple）
   */
  public playAudioClips(urls: string[], summaryText?: string, interrupt = true) {
    if (!urls.length) return;
    const summary = summaryText || urls.join('|');
    useGameStore.getState().setLastVoiceText(summary);
    if (!useGameStore.getState().voiceEnabled) return;
    if (typeof window === 'undefined') return;

    const now = Date.now();
    if (!interrupt && summary === this.lastSpokenSummary && now - this.lastSpokenAt < 4500) {
      return;
    }

    this.preloadClips(urls);

    if (interrupt) {
      this.sessionToken += 1;
      const myToken = this.sessionToken;
      this.clearPendingTimer();
      this.stopActiveAudioOnly();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      this.speechQueue = [];
      this.speakingTts = false;
      this.clipQueue = [...urls];
      this.lastClipUrls = [...urls];
      this.playingClips = false;
      this.lastSpokenSummary = summary;
      this.lastSpokenAt = now;
      this.setPlayingState(true, Math.max(8000, urls.length * 4500));
      void this.playNextClip(myToken);
      return;
    }

    if (this.clipQueue.length > 6) {
      this.clipQueue = this.clipQueue.slice(-2);
    }
    this.clipQueue.push(...urls);
    this.lastClipUrls = [...urls];
    this.lastSpokenSummary = summary;
    this.lastSpokenAt = now;
    this.setPlayingState(true, Math.max(8000, this.clipQueue.length * 4500));
    if (!this.playingClips) {
      void this.playNextClip(this.sessionToken);
    }
  }

  private async playNextClip(token: number) {
    if (token !== this.sessionToken) return;
    const url = this.clipQueue.shift();
    if (!url) {
      this.playingClips = false;
      this.setPlayingState(false);
      return;
    }

    this.playingClips = true;

    const scheduleNext = () => {
      if (token !== this.sessionToken) return;
      if (this.clipQueue.length > 0) {
        this.pauseTimer = setTimeout(() => {
          void this.playNextClip(token);
        }, 55);
      } else {
        this.playingClips = false;
        this.setPlayingState(false);
      }
    };

    const ctx = soundFX.getVoiceAudioContext();
    if (ctx && ctx.state === 'running') {
      const buf = await this.loadAudioBuffer(url);
      if (token !== this.sessionToken) return;
      if (buf) {
        try {
          const src = ctx.createBufferSource();
          const gain = ctx.createGain();
          gain.gain.value = 1.0;
          src.buffer = buf;
          src.connect(gain);
          gain.connect(ctx.destination);
          this.activeSource = src;
          // Refresh safety unlock timer per clip based on real AudioBuffer duration so multi-clip queues NEVER unlock early!
          const clipSafetyMs = Math.max(4500, Math.ceil(buf.duration * 1000) + 2500);
          this.setPlayingState(true, clipSafetyMs);
          src.onended = () => {
            if (this.activeSource === src) this.activeSource = null;
            scheduleNext();
          };
          src.start(0);
          return;
        } catch {
          // fallback to HTMLAudioElement below
        }
      }
    }

    // Clean HTML5 Audio fallback (works even before AudioContext resumes on some browsers)
    try {
      const audio = new Audio(resolvePublicUrl(url));
      audio.volume = 0.96;
      this.activeHtmlAudio = audio;
      this.setPlayingState(true, 8000);
      audio.onloadedmetadata = () => {
        if (token === this.sessionToken && Number.isFinite(audio.duration) && audio.duration > 0) {
          this.setPlayingState(true, Math.max(4500, Math.ceil(audio.duration * 1000) + 2500));
        }
      };
      audio.onended = () => {
        if (this.activeHtmlAudio === audio) this.activeHtmlAudio = null;
        scheduleNext();
      };
      audio.onerror = () => {
        if (this.activeHtmlAudio === audio) this.activeHtmlAudio = null;
        scheduleNext();
      };
      await audio.play();
    } catch {
      scheduleNext();
    }
  }

  public speak(text: string, interrupt = false) {
    if (!text) return;
    // 1. Prefer pre-generated gentle female studio MP3 assets!
    const matchedUrls = resolveVoiceUrlsForText(text);
    if (matchedUrls && matchedUrls.length > 0) {
      this.playAudioClips(matchedUrls, text, interrupt);
      return;
    }

    // 2. Fallback to bilingual Web Speech API only if text has no static MP3
    const segments = splitMixedTextToSegments(text);
    if (segments.length === 0) return;
    this.enqueueTtsSegments(segments, text, interrupt);
  }

  /** 多层汽车电梯交互短句：请按 X 楼按钮！（预录温柔女声 MP3 零延迟直出） */
  public speakElevatorPrompt(targetFloor: number) {
    this.playAudioClips([getElevatorPressUrl(targetFloor)], `请按 ${targetFloor} 楼按钮！`, true);
  }

  /** 多层汽车电梯点错楼层温柔纠错：这是 Y 楼哦，请按 X 楼按钮！ */
  public speakElevatorWrongFloor(clickedFloor: number, targetFloor: number) {
    this.playAudioClips(
      [getElevatorWrongUrl(clickedFloor), getElevatorPressUrl(targetFloor)],
      `这是 ${clickedFloor} 楼哦，请按 ${targetFloor} 楼按钮！`,
      true
    );
  }

  /** 多层汽车电梯点对目标楼层启动播报：电梯上升，前往 X 楼！ */
  public speakElevatorGoing(targetFloor: number) {
    this.playAudioClips([getElevatorGoingUrl(targetFloor)], `电梯上升，前往 ${targetFloor} 楼！`, true);
  }

  /** 多层汽车电梯抵达目标楼层提示：叮，X 楼到了！请开出电梯停好车吧！ */
  public speakElevatorArrived(targetFloor: number) {
    this.playAudioClips(
      [getElevatorArrivedUrl(targetFloor)],
      `叮，${targetFloor} 楼到了！请开出电梯停好车吧！`,
      true
    );
  }

  /**
   * 显式双语接力播报（保留接口兼容；ABC 挑战已优先直连静态 MP3 片段）
   */
  public speakBilingual(segments: BilingualSegment[], interrupt = true) {
    if (!segments.length) return;
    const summary = segments.map((s) => s.text).join(' ');
    this.enqueueTtsSegments(segments, summary, interrupt);
  }

  private enqueueTtsSegments(segments: BilingualSegment[], summary: string, interrupt: boolean) {
    useGameStore.getState().setLastVoiceText(summary);
    const enabled = useGameStore.getState().voiceEnabled;
    if (!enabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const now = Date.now();
    if (!interrupt && summary === this.lastSpokenSummary && now - this.lastSpokenAt < 4500) {
      return;
    }

    if (!this.cachedZhVoice || !this.cachedEnVoice) {
      this.refreshVoices();
    }

    if (interrupt) {
      this.sessionToken += 1;
      const myToken = this.sessionToken;
      this.clearPendingTimer();
      this.stopActiveAudioOnly();
      this.clipQueue = [];
      this.playingClips = false;
      window.speechSynthesis.cancel();
      this.speechQueue = [...segments];
      this.speakingTts = false;
      this.lastSpokenSummary = summary;
      this.lastSpokenAt = now;
      this.setPlayingState(true, Math.max(8000, segments.length * 5000));
      this.pauseTimer = setTimeout(() => {
        if (this.sessionToken === myToken) {
          this.processNextTts(myToken);
        }
      }, 40);
      return;
    }

    if (this.speechQueue.length > 6) {
      this.speechQueue = this.speechQueue.slice(-2);
    }
    this.speechQueue.push(...segments);
    this.lastSpokenSummary = summary;
    this.lastSpokenAt = now;
    this.setPlayingState(true, Math.max(8000, this.speechQueue.length * 5000));
    if (!this.speakingTts) {
      this.processNextTts(this.sessionToken);
    }
  }

  public replay() {
    if (this.lastClipUrls.length > 0) {
      this.playAudioClips(this.lastClipUrls, this.lastSpokenSummary, true);
      return;
    }
    const text = useGameStore.getState().lastVoiceText || this.lastSpokenSummary;
    if (text) {
      this.speak(text, true);
    }
  }

  public stop() {
    this.sessionToken += 1;
    this.clearPendingTimer();
    this.stopActiveAudioOnly();
    this.clipQueue = [];
    this.playingClips = false;
    this.speechQueue = [];
    this.speakingTts = false;
    this.setPlayingState(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private processNextTts(token: number) {
    if (token !== this.sessionToken) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.speakingTts = false;
      this.setPlayingState(false);
      return;
    }
    const next = this.speechQueue.shift();
    if (!next) {
      this.speakingTts = false;
      this.setPlayingState(false);
      return;
    }

    this.speakingTts = true;
    this.setPlayingState(true, 10000);

    try {
      const utter = new SpeechSynthesisUtterance(next.text);
      utter.lang = next.lang;

      if (next.lang === 'en-US') {
        utter.rate = next.rate ?? 0.94;
        utter.pitch = next.pitch ?? 1.12;
        if (this.cachedEnVoice) utter.voice = this.cachedEnVoice;
      } else {
        utter.rate = next.rate ?? 1.05;
        utter.pitch = next.pitch ?? 1.18;
        if (this.cachedZhVoice) utter.voice = this.cachedZhVoice;
      }
      utter.volume = 0.96;

      const scheduleFollowing = () => {
        if (token !== this.sessionToken) return;
        this.speakingTts = false;
        if (this.speechQueue.length > 0) {
          const nextSeg = this.speechQueue[0];
          const pauseMs = nextSeg.lang !== next.lang ? 60 : 35;
          this.pauseTimer = setTimeout(() => {
            this.processNextTts(token);
          }, pauseMs);
        } else {
          this.setPlayingState(false);
        }
      };

      utter.onend = scheduleFollowing;
      utter.onerror = scheduleFollowing;

      window.speechSynthesis.speak(utter);
    } catch {
      this.speakingTts = false;
      this.setPlayingState(false);
    }
  }
}

export const voiceGuide = new VoiceGuideQueue();
