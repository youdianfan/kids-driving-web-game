import React from 'react';
import { CheckCircle2, Coins, Play, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { LEVELS_CONFIG, TOTAL_LEVELS } from '../../config/levelsConfig';
import { VEHICLES_CONFIG } from '../../config/vehiclesConfig';
import { useGameStore } from '../../store/useGameStore';
import { soundFX } from '../../utils/voiceGuide';

const PARKING_TYPE_LABELS: Record<string, string> = {
  diagonal: '斜方位停车',
  parallel: '侧方停车',
  reverse: '倒车入库'
};

/**
 * 100 关全量平铺选关主界面：
 * - 彻底去除顶部分章横向滚动条，全 100 关一次性平铺展示（PC/iPad 每行 4~5 张，手机每行 2 张）
 * - 顶部精简悬浮栏：游戏标题、总金币、音效开关 + 醒目【继续挑战第 X 关】快捷按钮
 * - 全 100 关默认自由解锁，每张卡片展示独立地标名、丰富任务描述、专属车型色点与停车类型标签
 */
export function LevelSelectScreen() {
  const coins = useGameStore((s) => s.coins);
  const completedLevels = useGameStore((s) => s.completedLevels);
  const sfxEnabled = useGameStore((s) => s.sfxEnabled);
  const voiceEnabled = useGameStore((s) => s.voiceEnabled);
  const startLevel = useGameStore((s) => s.startLevel);
  const setSfxEnabled = useGameStore((s) => s.setSfxEnabled);
  const setVoiceEnabled = useGameStore((s) => s.setVoiceEnabled);

  const nextPlayLevel = Math.min(
    TOTAL_LEVELS,
    (completedLevels.length > 0 ? Math.max(...completedLevels) : 0) + 1
  );

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white">
      {/* Compact Floating Top Header (Zero Chapter Tabs / Zero Horizontal Scrollbars!) */}
      <header className="z-20 shrink-0 border-b border-slate-700/70 bg-slate-900/90 px-3 py-3 shadow-xl backdrop-blur-md sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-red-600 text-2xl shadow-lg sm:h-12 sm:w-12">
              🏎️
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight text-white sm:text-xl lg:text-2xl">
                都市极速驾驶与停车 · 100 关全能挑战
              </h1>
              <p className="text-[11px] font-semibold text-slate-300 sm:text-xs">
                次世代写实城市场景 · 全 {TOTAL_LEVELS} 关自由选关 · 已通关 {completedLevels.length} / {TOTAL_LEVELS} 关
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-2xl border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-sm font-black text-amber-300">
              <Coins className="h-4 w-4 text-amber-400" />
              <span>{coins}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFX.unlock();
                setSfxEnabled(!sfxEnabled);
                setVoiceEnabled(!voiceEnabled);
              }}
              className={`flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-xs font-black transition active:scale-95 ${
                sfxEnabled
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-600 bg-slate-800 text-slate-400'
              }`}
              title="一键开关语音与音效"
            >
              {sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="hidden sm:inline">{sfxEnabled ? '音效开' : '已静音'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.unlock();
                soundFX.playButtonClick();
                startLevel(nextPlayLevel);
              }}
              className="flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-2 text-xs font-black text-white shadow-[0_0_18px_rgba(16,185,129,0.45)] transition hover:brightness-110 active:scale-95 sm:text-sm"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>继续挑战第 {nextPlayLevel} 关</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full 100-Level Flat Responsive Vertical Grid (2 cols mobile, 4 cols tablet/md, 5 cols desktop/xl) */}
      <main className="z-10 flex-1 overflow-y-auto px-3 pb-10 pt-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 md:grid-cols-4 xl:grid-cols-5">
            {LEVELS_CONFIG.map((lvl) => {
              const completed = completedLevels.includes(lvl.id);
              const vehicle = VEHICLES_CONFIG[lvl.vehicleId];
              const isPolice = lvl.defaultRoofDeco === 'police_light';
              const displayVehicleName = isPolice ? 'LSPD 警车' : vehicle.name;
              const landmarkName = lvl.title.replace(/^第 \d+ 关 · /, '');

              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => {
                    soundFX.unlock();
                    soundFX.playButtonClick();
                    startLevel(lvl.id);
                  }}
                  className={`group relative flex flex-col justify-between rounded-2xl border-2 p-3 text-left shadow-lg transition hover:-translate-y-1 hover:border-amber-400 hover:bg-slate-800 active:scale-[0.98] sm:p-3.5 ${
                    completed
                      ? 'border-emerald-500/60 bg-slate-800/95'
                      : 'border-slate-700/90 bg-slate-800/85'
                  }`}
                >
                  <div>
                    {/* Top Row: Level Number Badge + Completed Check (Left) & Coin Reward (Right) */}
                    <div className="mb-2 flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-lg bg-sky-500/20 px-2 py-0.5 text-[11px] font-black text-sky-300 sm:text-xs">
                          第 {lvl.id} 关
                        </span>
                        {completed && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        )}
                      </div>

                      <span className="flex items-center gap-0.5 text-[11px] font-black text-amber-400 sm:text-xs">
                        <Sparkles className="h-3 w-3 shrink-0" />+{lvl.rewardCoins}
                      </span>
                    </div>

                    {/* Landmark Title & Rich Mission Subtitle */}
                    <h3 className="line-clamp-1 text-xs font-black text-white sm:text-sm">
                      {landmarkName}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed font-medium text-slate-400 sm:text-[11px]">
                      {lvl.subtitle}
                    </p>
                  </div>

                  {/* Bottom Row: Assigned Vehicle Dot & Name + Parking Type Badge */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-700/80 pt-2">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-white/75"
                      style={{ backgroundColor: lvl.vehicleColor }}
                    />
                    <span className="truncate text-[10px] font-bold text-slate-300 sm:text-[11px]">
                      {displayVehicleName}
                    </span>
                    <span className="ml-auto rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black text-emerald-300 sm:text-[10px]">
                      {PARKING_TYPE_LABELS[lvl.parkingSlot.type]}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
