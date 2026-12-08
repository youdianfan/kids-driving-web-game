import { carAudio } from './CarAudio';
import { vehicleRuntime } from './vehicleRuntime';
import { soundFX, voiceGuide } from './voiceGuide';

/**
 * 全局音频一键彻底清理（返回关卡列表 / 切关 / 重玩 / 换车时强制执行）：
 * 1. 立即打断并清空全部语音播报队列（MP3 音频缓冲源 + window.speechSynthesis）
 * 2. 立即将引擎声增益归零并停止销毁所有 Web Audio 振荡器节点
 * 3. 立即清除所有循环定时器（转向灯/雨刮/警笛/雷达提示音）与残留输入状态
 */
export function stopAllAudioAndReset() {
  voiceGuide.stop();
  carAudio.stopAll();
  soundFX.stopAllSfx();
  vehicleRuntime.speedKmh = 0;
  vehicleRuntime.signedSpeedMs = 0;
  vehicleRuntime.steerAngle = 0;
  vehicleRuntime.walkInput.x = 0;
  vehicleRuntime.walkInput.y = 0;
  vehicleRuntime.walkInput.sprint = false;
}
