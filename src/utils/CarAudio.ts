import { useGameStore } from '../store/useGameStore';

/**
 * 写实低频汽车引擎声学合成器（Web Audio API）
 * - 燃油车：串联严格限制在 85Hz ~ 260Hz 的 BiquadFilterNode (lowpass) 低通滤波器，彻底消除刺耳高频嗡嗡声，只保留浑厚温暖的低频引擎呼噜声。
 * - 停车/怠速静音休眠：车速 < 0.5 km/h 且未踩油门时音量平滑衰减至 <= 0.01（P 挡完全静音），绝不吵闹。
 * - 油门/车速动态渐变：仅在踩油门或行驶加速时柔和递增（峰值 <= 0.14），松油滑行迅速回落。
 * - 新能源电动车 (EV)：停车与低速完全静音，仅加速时播放极柔和的未来感正弦波电机滑音。
 */
class CarAudioEngine {
  private ctx: AudioContext | null = null;
  private mainOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private subGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private tunnelDelay: DelayNode | null = null;
  private tunnelWetGain: GainNode | null = null;
  private inTunnel = false;

  public setInTunnel(inside: boolean) {
    this.inTunnel = inside;
    if (this.tunnelWetGain && this.lowpass && this.ctx) {
      const now = this.ctx.currentTime;
      this.tunnelWetGain.gain.setTargetAtTime(inside ? 0.42 : 0.0, now, 0.14);
      this.lowpass.Q.setTargetAtTime(inside ? 2.4 : 1.05, now, 0.14);
    }
  }

  public unlock() {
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

  private ensureNodes(ctx: AudioContext) {
    if (this.mainOsc && this.subOsc && this.subGain && this.lowpass && this.masterGain) return;

    this.mainOsc = ctx.createOscillator();
    this.subOsc = ctx.createOscillator();
    this.subGain = ctx.createGain();
    this.lowpass = ctx.createBiquadFilter();
    this.masterGain = ctx.createGain();

    this.mainOsc.type = 'sawtooth';
    this.subOsc.type = 'triangle';
    this.subGain.gain.value = 0.55;

    // Strict warm automotive lowpass filter (clamped 85Hz ~ 260Hz for ICE)
    this.lowpass.type = 'lowpass';
    this.lowpass.frequency.value = 95;
    this.lowpass.Q.value = 1.05;

    this.masterGain.gain.value = 0;

    this.mainOsc.connect(this.lowpass);
    this.subOsc.connect(this.subGain);
    this.subGain.connect(this.lowpass);
    this.lowpass.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Subtle warm tunnel spatial echo/reverb branch (0 gain outdoors, resonant echo inside tunnels!)
    this.tunnelDelay = ctx.createDelay(0.25);
    this.tunnelDelay.delayTime.value = 0.085;
    this.tunnelWetGain = ctx.createGain();
    this.tunnelWetGain.gain.value = this.inTunnel ? 0.42 : 0.0;
    this.masterGain.connect(this.tunnelDelay);
    this.tunnelDelay.connect(this.tunnelWetGain);
    this.tunnelWetGain.connect(ctx.destination);

    this.mainOsc.start();
    this.subOsc.start();
  }

  /**
   * 每帧更新引擎/电机声浪
   * @param speedKmh 当前车速 (km/h)
   * @param throttle 纯油门开度 (0..1，踩刹车不传油门)
   * @param isElectric 是否新能源电动车
   * @param isParked 是否挂入 P 驻车挡
   */
  public update(speedKmh: number, throttle: number, isElectric: boolean, isParked = false) {
    const { sfxEnabled, screen } = useGameStore.getState();
    if (!sfxEnabled || screen !== 'playing') {
      this.silence();
      return;
    }

    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    this.ensureNodes(ctx);

    const now = ctx.currentTime;
    const absSpeed = Math.abs(speedKmh);
    const speedFactor = Math.min(1, absSpeed / 120);
    const gas = isParked ? 0 : Math.max(0, Math.min(1, throttle));

    if (isElectric) {
      // EV Mode: 100% silent at rest & low crawl; soft futuristic sine glide ONLY while accelerating!
      if (this.mainOsc!.type !== 'sine') this.mainOsc!.type = 'sine';
      this.subGain!.gain.setTargetAtTime(0, now, 0.08);

      const isQuietEv = isParked || (absSpeed < 3.0 && gas < 0.05);
      const evFreq = 135 + speedFactor * 245 + gas * 45;
      const evTargetGain = isQuietEv
        ? 0
        : Math.min(0.065, gas * 0.042 + speedFactor * 0.028 * (0.35 + gas * 0.65));

      this.mainOsc!.frequency.setTargetAtTime(evFreq, now, 0.09);
      this.lowpass!.frequency.setTargetAtTime(260, now, 0.1);
      this.masterGain!.gain.setTargetAtTime(evTargetGain, now, evTargetGain < 0.005 ? 0.12 : 0.14);
      return;
    }

    // Gasoline / ICE Mode: warm low-frequency rumble strictly filtered at 85Hz ~ 260Hz!
    if (this.mainOsc!.type !== 'sawtooth') this.mainOsc!.type = 'sawtooth';
    this.subGain!.gain.setTargetAtTime(0.65, now, 0.08);

    const baseFreq = 44 + speedFactor * 72 + gas * 24;
    const subFreq = baseFreq * 0.5;
    // Strict BiquadFilter lowpass cutoff clamped strictly within [85Hz, 260Hz]
    const cutoffHz = Math.max(85, Math.min(260, 88 + speedFactor * 112 + gas * 60));

    let targetGain = 0;
    if (isParked) {
      // Parked in P gear -> silent
      targetGain = 0;
    } else if (absSpeed < 0.5 && gas < 0.05) {
      // Stationary idle -> ultra-quiet whisper (<= 0.01, practically silent!)
      targetGain = 0.007;
    } else if (gas > 0.05) {
      // Actively accelerating on throttle -> smooth rich swell, strictly <= 0.14 (never harsh!)
      targetGain = Math.min(0.14, 0.032 + speedFactor * 0.068 + gas * 0.04);
    } else {
      // Coasting off throttle -> quickly settle down to a very soft roll hum
      targetGain = Math.min(0.055, 0.01 + speedFactor * 0.038);
    }

    this.mainOsc!.frequency.setTargetAtTime(baseFreq, now, 0.08);
    this.subOsc!.frequency.setTargetAtTime(subFreq, now, 0.08);
    this.lowpass!.frequency.setTargetAtTime(cutoffHz, now, 0.1);
    const fadeTau = gas > 0.05 ? 0.12 : 0.18;
    this.masterGain!.gain.setTargetAtTime(targetGain, now, fadeTau);
  }

  public silence() {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
  }

  /**
   * 彻底停止并释放所有 Web Audio 引擎振荡器节点，将增益立刻归零（返回主页/切关/换车时 100% 静音零残留！）
   */
  public stopAll() {
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0, now);
      } catch {
        // ignore
      }
    }
    if (this.mainOsc) {
      try {
        this.mainOsc.stop();
        this.mainOsc.disconnect();
      } catch {
        // ignore
      }
      if (this.tunnelWetGain) {
      try {
        this.tunnelWetGain.disconnect();
      } catch {
        // ignore
      }
      this.tunnelWetGain = null;
    }
    if (this.tunnelDelay) {
      try {
        this.tunnelDelay.disconnect();
      } catch {
        // ignore
      }
      this.tunnelDelay = null;
    }
    this.inTunnel = false;
    this.mainOsc = null;
    }
    if (this.subOsc) {
      try {
        this.subOsc.stop();
        this.subOsc.disconnect();
      } catch {
        // ignore
      }
      this.subOsc = null;
    }
    if (this.subGain) {
      try {
        this.subGain.disconnect();
      } catch {
        // ignore
      }
      this.subGain = null;
    }
    if (this.lowpass) {
      try {
        this.lowpass.disconnect();
      } catch {
        // ignore
      }
      this.lowpass = null;
    }
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }
  }
}

export const carAudio = new CarAudioEngine();
