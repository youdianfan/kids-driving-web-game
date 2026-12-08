import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  Camera,
  Coins,
  Eye,
  Fuel,
  Home,
  RotateCcw,
  Smile,
  Sparkles,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { getLevelById, TOTAL_LEVELS } from '../../config/levelsConfig';
import { DASH_TOYS, VEHICLES_CONFIG } from '../../config/vehiclesConfig';
import { useGameStore } from '../../store/useGameStore';
import { carAudio } from '../../utils/CarAudio';
import { registerRearViewCanvas } from '../../utils/vehicleRuntime';
import { soundFX, voiceGuide } from '../../utils/voiceGuide';

/**
 * 画中画实时倒车影像窗口（接收 WebGL FBO 渲染 + 叠加随方向盘动态弯曲的三色辅助轨迹线 + 雷达距离）
 */
function RearViewPip({ isPortrait }: { isPortrait: boolean }) {
  const rearViewOpen = useGameStore((s) => s.rearViewOpen);
  const steering = useGameStore((s) => s.steering);
  const radarDistances = useGameStore((s) => s.radarDistances);
  const toggleRearView = useGameStore((s) => s.toggleRearView);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (rearViewOpen && canvasRef.current) {
      registerRearViewCanvas(canvasRef.current);
    }
    return () => {
      registerRearViewCanvas(null);
    };
  }, [rearViewOpen]);

  if (!rearViewOpen) return null;

  const minDist = Math.min(...radarDistances);
  const bend = steering * 54;
  const radarColor = minDist < 0.8 ? '#ef4444' : minDist < 1.6 ? '#facc15' : '#22c55e';

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={`hud-interactive pointer-events-auto z-30 overflow-hidden rounded-2xl border-4 border-slate-800 bg-slate-950 shadow-2xl ${
        isPortrait
          ? 'absolute bottom-[39dvh] left-1/2 w-[230px] -translate-x-1/2 sm:w-[270px]'
          : 'absolute right-4 top-20 w-[236px] md:w-[272px]'
      }`}
    >
      <div className="flex items-center justify-between bg-slate-900/95 px-2.5 py-1 text-[11px] font-bold text-white">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
          倒车影像 · 雷达
        </span>
        <div className="flex items-center gap-2">
          <span style={{ color: radarColor }}>
            {minDist < 4.4 ? `${minDist.toFixed(1)}m` : '安全'}
          </span>
          <button
            type="button"
            onClick={() => {
              soundFX.playButtonClick();
              toggleRearView();
            }}
            className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] hover:bg-slate-600"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="relative aspect-[16/10] w-full bg-slate-900">
        <canvas ref={canvasRef} width={240} height={150} className="h-full w-full object-cover" />

        <svg
          viewBox="0 0 240 150"
          className="pointer-events-none absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
        >
          <path
            d={`M ${68 + bend * 0.85} 48 Q ${64 + bend * 0.5} 68 ${58 + bend * 0.35} 84`}
            stroke="#22c55e"
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={`M ${172 + bend * 0.85} 48 Q ${176 + bend * 0.5} 68 ${182 + bend * 0.35} 84`}
            stroke="#22c55e"
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
          />
          <line
            x1={68 + bend * 0.85}
            y1="48"
            x2={172 + bend * 0.85}
            y2="48"
            stroke="#22c55e"
            strokeWidth="2"
            strokeDasharray="6 4"
          />

          <path
            d={`M ${58 + bend * 0.35} 84 Q ${51 + bend * 0.18} 102 ${45 + bend * 0.08} 118`}
            stroke="#facc15"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={`M ${182 + bend * 0.35} 84 Q ${189 + bend * 0.18} 102 ${195 + bend * 0.08} 118`}
            stroke="#facc15"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <line
            x1={58 + bend * 0.35}
            y1="84"
            x2={182 + bend * 0.35}
            y2="84"
            stroke="#facc15"
            strokeWidth="2.5"
          />

          <path
            d={`M ${45 + bend * 0.08} 118 L 36 144`}
            stroke="#ef4444"
            strokeWidth="4.5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={`M ${195 + bend * 0.08} 118 L 204 144`}
            stroke="#ef4444"
            strokeWidth="4.5"
            fill="none"
            strokeLinecap="round"
          />
          <line
            x1={45 + bend * 0.08}
            y1="118"
            x2={195 + bend * 0.08}
            y2="118"
            stroke="#ef4444"
            strokeWidth="3"
          />
        </svg>

        <div className="pointer-events-none absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1.5">
          {radarDistances.map((d, idx) => {
            const c =
              d < 0.8
                ? 'bg-red-500 animate-pulse'
                : d < 1.8
                  ? 'bg-amber-400'
                  : 'bg-emerald-400/75';
            return <div key={idx} className={`h-2 w-10 rounded-full ${c}`} />;
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * 高拟真运动皮质多功能虚拟方向盘（防触控冲突、3辐拉丝金属骨架、多功能按键、12点红标、中控喇叭气囊）
 */
function VirtualSteeringWheel({ size = 152 }: { size?: number }) {
  const steering = useGameStore((s) => s.steering);
  const setDrivingInputs = useGameStore((s) => s.setDrivingInputs);
  const wheelRef = useRef<HTMLDivElement>(null);
  const draggingPointerRef = useRef<number | null>(null);

  const updateSteeringFromPointer = (clientX: number, clientY: number) => {
    const rect = wheelRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    // Hybrid intuitive control: smooth horizontal drag + natural rim-rotation feel
    const horizFactor = dx / (rect.width * 0.5);
    const radialDist = Math.hypot(dx, dy);
    let next = horizFactor;
    if (radialDist > rect.width * 0.25 && dy < rect.height * 0.15) {
      const ang = Math.atan2(dx, -dy); // -PI..PI, 0 at 12 o'clock
      const angFactor = ang / (Math.PI * 0.68);
      next = horizFactor * 0.55 + angFactor * 0.45;
    }
    setDrivingInputs({ steering: Math.max(-1, Math.min(1, next)) });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    soundFX.unlock();
    draggingPointerRef.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateSteeringFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (draggingPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateSteeringFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (draggingPointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    draggingPointerRef.current = null;
    setDrivingInputs({ steering: 0 });
  };

  // Realistic multi-turn visual sweep (±165°)
  const angleDeg = steering * 165;

  return (
    <div
      ref={wheelRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onTouchStart={(e) => e.stopPropagation()}
      style={{ width: size, height: size }}
      className="hud-interactive relative flex cursor-grab items-center justify-center rounded-full active:cursor-grabbing"
    >
      {/* Realistic 3D-Shaded Sport Steering Wheel SVG */}
      <svg
        viewBox="0 0 220 220"
        style={{ transform: `rotate(${angleDeg}deg)` }}
        className="h-full w-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)] transition-transform duration-75"
      >
        <defs>
          {/* Perforated Dark Leather Rim Gradient */}
          <linearGradient id="rimOuter" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3f3f46" />
            <stop offset="35%" stopColor="#18181b" />
            <stop offset="70%" stopColor="#09090b" />
            <stop offset="100%" stopColor="#27272a" />
          </linearGradient>
          <linearGradient id="rimHighlight" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#71717a" stopOpacity="0.6" />
            <stop offset="50%" stopColor="#18181b" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#52525b" stopOpacity="0.45" />
          </linearGradient>
          {/* Brushed Titanium / Aluminum Spoke Gradient */}
          <linearGradient id="metalSpoke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#d4d4d8" />
            <stop offset="45%" stopColor="#71717a" />
            <stop offset="100%" stopColor="#3f3f46" />
          </linearGradient>
          {/* Center Airbag Leather Hub Gradient */}
          <radialGradient id="hubLeather" cx="42%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#3f3f46" />
            <stop offset="65%" stopColor="#18181b" />
            <stop offset="100%" stopColor="#09090b" />
          </radialGradient>
        </defs>

        {/* Left & Right Metallic Paddle Shifters Behind Wheel */}
        <path
          d="M 48 76 L 68 82 L 66 112 L 48 106 Z"
          fill="#52525b"
          stroke="#27272a"
          strokeWidth="1.5"
        />
        <path
          d="M 172 76 L 152 82 L 154 112 L 172 106 Z"
          fill="#52525b"
          stroke="#27272a"
          strokeWidth="1.5"
        />
        <text x="56" y="97" fill="#e4e4e7" fontSize="11" fontWeight="bold" textAnchor="middle">
          -
        </text>
        <text x="164" y="97" fill="#e4e4e7" fontSize="11" fontWeight="bold" textAnchor="middle">
          +
        </text>

        {/* 3-Spoke Sculpted Brushed-Metal Frame */}
        {/* Left Horizontal Spoke */}
        <path
          d="M 24 102 Q 62 94 92 100 L 92 124 Q 62 126 24 118 Z"
          fill="url(#metalSpoke)"
          stroke="#18181b"
          strokeWidth="2"
        />
        {/* Right Horizontal Spoke */}
        <path
          d="M 196 102 Q 158 94 128 100 L 128 124 Q 158 126 196 118 Z"
          fill="url(#metalSpoke)"
          stroke="#18181b"
          strokeWidth="2"
        />
        {/* Bottom Split Sport Spoke */}
        <path
          d="M 94 132 L 126 132 L 122 195 L 98 195 Z"
          fill="url(#metalSpoke)"
          stroke="#18181b"
          strokeWidth="2"
        />
        <path d="M 105 148 L 115 148 L 113 185 L 107 185 Z" fill="#09090b" opacity="0.7" />

        {/* Multifunction Control Pods on Left & Right Spokes */}
        <rect x="38" y="102" width="32" height="16" rx="4" fill="#18181b" stroke="#52525b" strokeWidth="1" />
        <circle cx="46" cy="110" r="2.8" fill="#94a3b8" />
        <circle cx="54" cy="110" r="2.8" fill="#38bdf8" />
        <circle cx="62" cy="110" r="2.8" fill="#94a3b8" />

        <rect x="150" y="102" width="32" height="16" rx="4" fill="#18181b" stroke="#52525b" strokeWidth="1" />
        <circle cx="158" cy="110" r="2.8" fill="#94a3b8" />
        <circle cx="166" cy="110" r="2.8" fill="#22c55e" />
        <circle cx="174" cy="110" r="2.8" fill="#94a3b8" />

        {/* Main Thick Leather Outer Rim */}
        <circle
          cx="110"
          cy="110"
          r="92"
          fill="none"
          stroke="url(#rimOuter)"
          strokeWidth="22"
        />
        {/* Subtle Rim Specular Bevel & Inner Red Sport Stitching */}
        <circle
          cx="110"
          cy="110"
          r="96"
          fill="none"
          stroke="url(#rimHighlight)"
          strokeWidth="3"
        />
        <circle
          cx="110"
          cy="110"
          r="83"
          fill="none"
          stroke="#dc2626"
          strokeWidth="1.5"
          strokeDasharray="4 5"
          opacity="0.75"
        />

        {/* Ergonomic 9 & 3 O'clock Contoured Thumb Grips */}
        <path
          d="M 22 86 Q 15 110 22 134"
          fill="none"
          stroke="#27272a"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M 198 86 Q 205 110 198 134"
          fill="none"
          stroke="#27272a"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* 12 O'clock Red Leather Motorsport Center Band */}
        <rect
          x="104"
          y="7"
          width="12"
          height="22"
          rx="3"
          fill="#dc2626"
          stroke="#7f1d1d"
          strokeWidth="1.2"
        />

        {/* Center Leather Airbag Hub */}
        <circle
          cx="110"
          cy="110"
          r="34"
          fill="url(#hubLeather)"
          stroke="#52525b"
          strokeWidth="2.5"
        />
        <circle
          cx="110"
          cy="110"
          r="28"
          fill="none"
          stroke="#a1a1aa"
          strokeWidth="1.2"
          opacity="0.55"
        />
        {/* Metallic Chrome Brand Emblem Ring */}
        <circle
          cx="110"
          cy="110"
          r="15"
          fill="#0f172a"
          stroke="#e4e4e7"
          strokeWidth="2.4"
        />
        <path
          d="M 110 97 L 114 110 L 110 123 L 106 110 Z"
          fill="#e4e4e7"
        />
        <path
          d="M 97 110 L 110 106 L 123 110 L 110 114 Z"
          fill="#a1a1aa"
        />
      </svg>

      {/* Clickable Invisible Horn Button Over Center Airbag Hub */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          soundFX.unlock();
          soundFX.playHorn(true);
        }}
        className="absolute z-10 h-14 w-14 rounded-full bg-transparent active:bg-white/10"
        title="按喇叭 (快捷键 H)"
      />
    </div>
  );
}

/**
 * 场景互动弹窗（人工取卡 / 加油充电 / 服务区餐厅吃饭买摆件）
 */
function ContextualInteractionPopup({ isPortrait }: { isPortrait: boolean }) {
  const activeInteraction = useGameStore((s) => s.activeInteraction);
  const fuel = useGameStore((s) => s.fuel);
  const serviceAreaPhase = useGameStore((s) => s.serviceAreaPhase);
  const openTollGate = useGameStore((s) => s.openTollGate);
  const spendCoins = useGameStore((s) => s.spendCoins);
  const refillFuel = useGameStore((s) => s.refillFuel);
  const refillEnergy = useGameStore((s) => s.refillEnergy);
  const setServiceAreaPhase = useGameStore((s) => s.setServiceAreaPhase);
  const buyOrSelectDashToy = useGameStore((s) => s.buyOrSelectDashToy);
  const ownedDashToys = useGameStore((s) => s.ownedDashToys);
  const selectedDashToy = useGameStore((s) => s.selectedDashToy);
  const showToast = useGameStore((s) => s.showToast);

  if (!activeInteraction) return null;

  const posClass = isPortrait
    ? 'bottom-[40dvh] left-1/2 -translate-x-1/2'
    : 'bottom-44 left-1/2 -translate-x-1/2';

  if (activeInteraction.type === 'toll_manual') {
    return (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className={`hud-interactive pointer-events-auto absolute ${posClass} z-40 flex flex-col items-center gap-2 rounded-3xl border-4 border-amber-400 bg-white/95 px-6 py-4 shadow-2xl`}
      >
        <div className="text-sm font-extrabold text-amber-700">{activeInteraction.label}</div>
        <button
          type="button"
          onClick={() => {
            soundFX.unlock();
            const paid = spendCoins(activeInteraction.fee);
            openTollGate(activeInteraction.gateId);
            soundFX.playGateRaise();
            soundFX.playCoin();
            voiceGuide.speak('取卡成功！栏杆抬起来啦，快开过去吧！', true);
            showToast(
              paid
                ? `🎫 取卡成功 (-${activeInteraction.fee} 金币)，栏杆已抬起！`
                : '🎫 爱心免单取卡成功，栏杆已抬起！'
            );
          }}
          className="animate-pulse-ring flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-3 text-lg font-black text-white shadow-lg active:scale-95"
        >
          🎫 点击取卡抬杆 ({activeInteraction.fee} 金币)
        </button>
      </div>
    );
  }

  if (activeInteraction.type === 'energy_station') {
    const isElectric = activeInteraction.energyType === 'electric';
    const isFull = fuel >= 99.5;
    return (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className={`hud-interactive pointer-events-auto absolute ${posClass} z-40 flex flex-col items-center gap-2 rounded-3xl border-4 ${
          isFull ? 'border-slate-400' : isElectric ? 'border-emerald-400' : 'border-orange-400'
        } bg-white/95 px-6 py-4 shadow-2xl`}
      >
        <div className="text-sm font-extrabold text-slate-700">
          {activeInteraction.label}
          {isFull ? (isElectric ? ' · 电量已充满 (100%)' : ' · 油箱已加满 (100%)') : ''}
        </div>
        <button
          type="button"
          disabled={isFull}
          onClick={() => {
            soundFX.unlock();
            if (useGameStore.getState().fuel >= 99.5) {
              voiceGuide.speak(
                isElectric
                  ? '电量已经充满啦，不用再充电啦！'
                  : '油箱已经加满啦，不用再加油啦！',
                false
              );
              showToast(
                isElectric
                  ? '⚡ 电量已充满 100%，不能再继续充电啦！'
                  : '⛽ 油箱已加满 100%，不能再继续加油啦！'
              );
              return;
            }
            spendCoins(10);
            refillFuel(100);
            soundFX.playRefuelTick();
            voiceGuide.speak(
              isElectric
                ? '闪电充电完成！电量百分百，继续出发吧！'
                : '加满 92 号汽油啦！小汽车动力满满！',
              true
            );
            showToast(isElectric ? '⚡ 闪电充满 100% 电量！' : '⛽ 已加满 92# 汽油！');
          }}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-base font-black text-white shadow-lg ${
            isFull
              ? 'cursor-not-allowed bg-slate-400 opacity-80'
              : isElectric
                ? 'bg-gradient-to-r from-emerald-500 to-green-600 active:scale-95'
                : 'bg-gradient-to-r from-orange-500 to-red-500 active:scale-95'
          }`}
        >
          {isFull
            ? isElectric
              ? '✓ 电量已充满 100%，不可继续充电'
              : '✓ 油箱已加满 100%，不可继续加油'
            : isElectric
              ? '⚡ 插上充电枪充满 (10金币)'
              : '⛽ 加满 92# 汽油 (10金币)'}
        </button>
      </div>
    );
  }

  if (activeInteraction.type === 'service_area') {
    const foods = [
      { id: 'burger', name: '美味汉堡', emoji: '🍔', price: 10, boost: 65 },
      { id: 'juice', name: '鲜榨果汁', emoji: '🧃', price: 8, boost: 45 },
      { id: 'icecream', name: '草莓雪糕', emoji: '🍦', price: 8, boost: 40 }
    ];
    return (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className={`hud-interactive pointer-events-auto absolute ${posClass} z-40 w-[330px] max-w-[92vw] rounded-3xl border-4 border-pink-400 bg-white/95 p-4 shadow-2xl`}
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-black text-pink-600">🏠 {activeInteraction.label}</span>
          <span className="text-xs font-bold text-slate-500">
            {serviceAreaPhase === 'idle' ? '点击下车吃饭或买摆件' : '🚶 司机正在餐厅用餐...'}
          </span>
        </div>

        <div className="mb-2.5 grid grid-cols-3 gap-2">
          {foods.map((food) => (
            <button
              key={food.id}
              type="button"
              disabled={serviceAreaPhase !== 'idle'}
              onClick={() => {
                soundFX.unlock();
                spendCoins(food.price);
                refillEnergy(food.boost);
                soundFX.playCoin();
                setServiceAreaPhase('walking_in', food.id);
                voiceGuide.speak(`司机下车去餐厅吃${food.name}，活力值瞬间满满！`, true);
                showToast(`${food.emoji} 购买${food.name}，活力 +${food.boost}！`);
              }}
              className="flex flex-col items-center rounded-2xl border-2 border-amber-200 bg-amber-50 p-2 text-xs font-bold text-slate-800 hover:bg-amber-100 active:scale-95 disabled:opacity-50"
            >
              <span className="text-2xl">{food.emoji}</span>
              <span>{food.name}</span>
              <span className="text-[11px] text-amber-600">{food.price} 金币</span>
            </button>
          ))}
        </div>

        <div className="border-t border-slate-200 pt-2">
          <div className="mb-1.5 text-[11px] font-bold text-slate-500">
            🎁 便利店仪表台小摆件（车内视角可见）
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {DASH_TOYS.filter((t) => t.id !== 'none').map((toy) => {
              const owned = ownedDashToys.includes(toy.id);
              const equipped = selectedDashToy === toy.id;
              return (
                <button
                  key={toy.id}
                  type="button"
                  onClick={() => {
                    soundFX.unlock();
                    const ok = buyOrSelectDashToy(toy.id, toy.price);
                    if (ok) {
                      soundFX.playCoin();
                      showToast(`${toy.emoji} 已装配 ${toy.name} 到仪表台！`);
                    } else {
                      showToast('💰 金币不够哦，继续开车赚金币吧！');
                    }
                  }}
                  className={`flex flex-col items-center rounded-xl border-2 px-1.5 py-1.5 text-[11px] font-bold ${
                    equipped
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : 'border-sky-200 bg-sky-50 text-slate-700'
                  }`}
                >
                  <span className="text-lg">{toy.emoji}</span>
                  <span>{toy.name}</span>
                  <span className="text-[10px]">
                    {equipped ? '已装备' : owned ? '点击装备' : `${toy.price}金币`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

/**
 * 横竖屏自适应驾驶 HUD（无家长锁、无车库，极速 120 km/h 实时仪表）
 */
export function ResponsiveHUD({ isPortrait }: { isPortrait: boolean }) {
  const currentLevelId = useGameStore((s) => s.currentLevelId);
  const selectedVehicle = useGameStore((s) => s.selectedVehicle);
  const coins = useGameStore((s) => s.coins);
  const fuel = useGameStore((s) => s.fuel);
  const energy = useGameStore((s) => s.energy);
  const speedKmh = useGameStore((s) => s.speedKmh);
  const gear = useGameStore((s) => s.gear);
  const cruiseControl = useGameStore((s) => s.cruiseControl);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const cameraZoomClose = useGameStore((s) => s.cameraZoomClose);
  const rearViewOpen = useGameStore((s) => s.rearViewOpen);
  const parkingStatus = useGameStore((s) => s.parkingStatus);
  const parkingHoldProgress = useGameStore((s) => s.parkingHoldProgress);
  const parkingHint = useGameStore((s) => s.parkingHint);
  const levelCompleted = useGameStore((s) => s.levelCompleted);
  const lastRewardCoins = useGameStore((s) => s.lastRewardCoins);
  const trafficLightState = useGameStore((s) => s.trafficLightState);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const sfxEnabled = useGameStore((s) => s.sfxEnabled);
  const wipersActive = useGameStore((s) => s.wipersActive);
  const turnSignal = useGameStore((s) => s.turnSignal);

  const setDrivingInputs = useGameStore((s) => s.setDrivingInputs);
  const toggleCruiseControl = useGameStore((s) => s.toggleCruiseControl);
  const toggleWipers = useGameStore((s) => s.toggleWipers);
  const setTurnSignal = useGameStore((s) => s.setTurnSignal);
  const cycleCameraMode = useGameStore((s) => s.cycleCameraMode);
  const toggleCameraZoom = useGameStore((s) => s.toggleCameraZoom);
  const toggleRearView = useGameStore((s) => s.toggleRearView);
  const triggerCraneRescue = useGameStore((s) => s.triggerCraneRescue);
  const restartLevel = useGameStore((s) => s.restartLevel);
  const startLevel = useGameStore((s) => s.startLevel);
  const goToMenu = useGameStore((s) => s.goToMenu);
  const setSfxEnabled = useGameStore((s) => s.setSfxEnabled);

  const [gasPressed, setGasPressed] = useState(false);
  const [brakePressed, setBrakePressed] = useState(false);

  const level = useMemo(() => getLevelById(currentLevelId), [currentLevelId]);
  const vehicle = VEHICLES_CONFIG[selectedVehicle ?? level.vehicleId];
  const isEV = vehicle.energyType === 'electric';

  const cameraLabel: Record<string, string> = {
    follow: '追尾跟随',
    static: '静态上帝',
    topdown: '90°俯视',
    cockpit: '车内驾驶'
  };

  const statusBadgeClass =
    parkingStatus === 'green'
      ? 'border-emerald-400 bg-emerald-500/95 text-white'
      : parkingStatus === 'yellow'
        ? 'border-amber-300 bg-amber-400/95 text-slate-900'
        : 'border-white/60 bg-slate-900/75 text-white';

  const speedColorClass =
    speedKmh >= 100 ? 'text-rose-400' : speedKmh >= 65 ? 'text-amber-300' : 'text-sky-300';

  // Bottom-Left Turn Signal Controls (100% Manual Toggle: Left ◀ & Right ▶, Mutually Exclusive!)
  const turnSignalControls = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          soundFX.unlock();
          carAudio.unlock();
          soundFX.playButtonClick();
          setTurnSignal(turnSignal === 'left' ? 'off' : 'left');
        }}
        className={`flex h-11 min-w-[68px] items-center justify-center gap-1 rounded-2xl border-2 px-3 text-xs font-black shadow-lg transition active:scale-95 ${
          turnSignal === 'left' || turnSignal === 'hazard'
            ? 'animate-pulse border-amber-200 bg-amber-400 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.85)]'
            : 'border-white/70 bg-slate-900/85 text-amber-300 hover:bg-slate-800'
        }`}
        title="左转向灯 (手动点击开关 / 快捷键 Q)"
      >
        <span className="text-base leading-none">◀</span>
        <span>左转</span>
      </button>

      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          soundFX.unlock();
          carAudio.unlock();
          soundFX.playButtonClick();
          setTurnSignal(turnSignal === 'right' ? 'off' : 'right');
        }}
        className={`flex h-11 min-w-[68px] items-center justify-center gap-1 rounded-2xl border-2 px-3 text-xs font-black shadow-lg transition active:scale-95 ${
          turnSignal === 'right' || turnSignal === 'hazard'
            ? 'animate-pulse border-amber-200 bg-amber-400 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.85)]'
            : 'border-white/70 bg-slate-900/85 text-amber-300 hover:bg-slate-800'
        }`}
        title="右转向灯 (手动点击开关 / 快捷键 E)"
      >
        <span>右转</span>
        <span className="text-base leading-none">▶</span>
      </button>
    </div>
  );

  // Bottom-Center Realistic Segmented Gear Selector [ P 驻车 | R 倒车 | D 前进 ]
  const gearSelector = (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className="hud-interactive pointer-events-auto flex items-center gap-1.5 rounded-3xl border-2 border-slate-500/80 bg-slate-950/88 p-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.6)] backdrop-blur-md"
    >
      {(
        [
          {
            id: 'P' as const,
            code: 'P',
            label: '驻车',
            activeCls:
              'border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.75)]'
          },
          {
            id: 'R' as const,
            code: 'R',
            label: '倒车',
            activeCls:
              'border-rose-200 bg-gradient-to-b from-rose-500 to-red-600 text-white shadow-[0_0_18px_rgba(244,63,94,0.8)]'
          },
          {
            id: 'D' as const,
            code: 'D',
            label: '前进',
            activeCls:
              'border-emerald-200 bg-gradient-to-b from-emerald-400 to-green-600 text-white shadow-[0_0_18px_rgba(16,185,129,0.8)]'
          }
        ] as const
      ).map((g) => {
        const active = gear === g.id;
        return (
          <button
            key={g.id}
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              soundFX.unlock();
              soundFX.playGearShift();
              useGameStore.getState().setGear(g.id);
            }}
            className={`flex h-14 w-16 flex-col items-center justify-center rounded-2xl border-2 font-black transition-all active:scale-95 sm:h-16 sm:w-20 ${
              active
                ? `${g.activeCls} scale-105`
                : 'border-slate-700 bg-slate-900/90 text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
            title={`切换至 ${g.code} ${g.label}挡`}
          >
            <span className="text-xl leading-none sm:text-2xl">{g.code}</span>
            <span className="mt-0.5 text-[10px] font-bold tracking-wide sm:text-[11px]">
              {g.label}
            </span>
          </button>
        );
      })}
    </div>
  );

  // Bottom-Right Pedals: Wide Red Brake/Decelerate Pedal + Green Throttle Drive Pedal (Forward in D / Reverse in R)
  const pedalsOnly = (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className="hud-interactive flex items-end gap-3"
    >
      {/* Dedicated Red Wide Brake / Decelerate Pedal */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          soundFX.unlock();
          setBrakePressed(true);
          setDrivingInputs({ brake: 1 });
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          setBrakePressed(false);
          setDrivingInputs({ brake: 0 });
        }}
        onPointerLeave={() => {
          if (brakePressed) {
            setBrakePressed(false);
            setDrivingInputs({ brake: 0 });
          }
        }}
        onPointerCancel={() => {
          setBrakePressed(false);
          setDrivingInputs({ brake: 0 });
        }}
        className={`flex h-24 w-24 flex-col items-center justify-center rounded-2xl border-4 border-rose-300 bg-gradient-to-b from-rose-500 to-red-600 font-black text-white shadow-xl transition ${
          brakePressed ? 'scale-95 brightness-110' : ''
        }`}
      >
        <span className="text-2xl">🛑</span>
        <span className="text-xs leading-tight">刹车/减速</span>
      </button>

      {/* Green Throttle Drive Pedal (Forward in D, Reverse in R, Locked in P) */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          soundFX.unlock();
          carAudio.unlock();
          setGasPressed(true);
          setDrivingInputs({ throttle: 1 });
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          setGasPressed(false);
          setDrivingInputs({ throttle: 0 });
        }}
        onPointerLeave={() => {
          if (gasPressed) {
            setGasPressed(false);
            setDrivingInputs({ throttle: 0 });
          }
        }}
        onPointerCancel={() => {
          setGasPressed(false);
          setDrivingInputs({ throttle: 0 });
        }}
        className={`flex h-28 w-20 flex-col items-center justify-center rounded-2xl border-4 font-black text-white shadow-xl transition ${
          gear === 'P'
            ? 'border-slate-400 bg-gradient-to-b from-slate-500 to-slate-700 opacity-85'
            : gear === 'R'
              ? 'border-amber-200 bg-gradient-to-b from-amber-500 to-orange-600'
              : 'border-emerald-200 bg-gradient-to-b from-emerald-400 to-green-600'
        } ${gasPressed ? 'scale-95 brightness-110' : ''}`}
      >
        <span className="text-2xl">{gear === 'R' ? '⏪' : gear === 'P' ? '🅿️' : '🚀'}</span>
        <span className="text-xs leading-tight">
          {gear === 'R' ? '油门倒车' : gear === 'P' ? '驻车锁定' : '油门前进'}
        </span>
      </button>
    </div>
  );

  return (
    <>
      {/* ==================== Top HUD Overlay ==================== */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-2.5 sm:p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Home + Coins + Fuel + Vitality */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="hud-interactive pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2"
          >
            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                goToMenu();
              }}
              className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-white/80 bg-sky-500 text-white shadow-md active:scale-95"
              title="返回 100 关选关界面"
            >
              <Home className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-1.5 rounded-2xl border-2 border-amber-300 bg-amber-400 px-3 py-1.5 text-sm font-black text-slate-900 shadow-md">
              <Coins className="h-4 w-4 text-amber-800" />
              <span>{coins}</span>
            </div>

            <div className="flex items-center gap-1.5 rounded-2xl border-2 border-white/70 bg-slate-900/75 px-2.5 py-1.5 text-white shadow-md">
              {isEV ? (
                <BatteryCharging className="h-4 w-4 text-emerald-400" />
              ) : (
                <Fuel className="h-4 w-4 text-orange-400" />
              )}
              <div className="h-2.5 w-14 overflow-hidden rounded-full bg-slate-700 sm:w-20">
                <div
                  style={{ width: `${Math.round(fuel)}%` }}
                  className={`h-full rounded-full transition-all ${
                    fuel < 20 ? 'bg-rose-500' : isEV ? 'bg-emerald-400' : 'bg-orange-400'
                  }`}
                />
              </div>
              <span className="text-[11px] font-bold">{Math.round(fuel)}%</span>
            </div>

            <div className="flex items-center gap-1.5 rounded-2xl border-2 border-white/70 bg-slate-900/75 px-2.5 py-1.5 text-white shadow-md">
              <Smile className="h-4 w-4 text-pink-400" />
              <div className="h-2.5 w-12 overflow-hidden rounded-full bg-slate-700 sm:w-16">
                <div
                  style={{ width: `${Math.round(energy)}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-pink-400 to-rose-400 transition-all"
                />
              </div>
            </div>

            {level.trafficLights.length > 0 && (
              <div className="flex items-center gap-1 rounded-2xl border-2 border-slate-700 bg-slate-900 px-2.5 py-1.5 shadow-md">
                <span
                  className={`h-3 w-3 rounded-full ${
                    trafficLightState === 'red' ? 'bg-red-500 shadow-[0_0_8px_#ef4444]' : 'bg-red-950'
                  }`}
                />
                <span
                  className={`h-3 w-3 rounded-full ${
                    trafficLightState === 'yellow'
                      ? 'bg-amber-400 shadow-[0_0_8px_#facc15]'
                      : 'bg-amber-950'
                  }`}
                />
                <span
                  className={`h-3 w-3 rounded-full ${
                    trafficLightState === 'green'
                      ? 'bg-emerald-400 shadow-[0_0_8px_#22c55e]'
                      : 'bg-emerald-950'
                  }`}
                />
              </div>
            )}
          </div>

          {/* Right: Camera / Zoom / Rearview / Voice / Crane / Sound */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="hud-interactive pointer-events-auto flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                cycleCameraMode();
              }}
              className="flex h-10 items-center gap-1 rounded-2xl border-2 border-white/80 bg-indigo-500 px-2.5 text-xs font-black text-white shadow-md active:scale-95"
              title="切换 4 种视角 (快捷键 C)"
            >
              <Camera className="h-4 w-4" />
              <span className="hidden sm:inline">{cameraLabel[cameraMode]}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                toggleCameraZoom();
              }}
              className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-white/80 bg-sky-500 text-white shadow-md active:scale-95"
              title="放大/缩小视角"
            >
              {cameraZoomClose ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                toggleRearView();
              }}
              className={`flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-white/80 shadow-md active:scale-95 ${
                rearViewOpen ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-200'
              }`}
              title="开关倒车影像 (快捷键 V)"
            >
              <Eye className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.unlock();
                soundFX.playButtonClick();
                voiceGuide.replay();
              }}
              className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-white/80 bg-amber-500 text-white shadow-md active:scale-95"
              title="重播语音指引"
            >
              <Volume2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.unlock();
                soundFX.playButtonClick();
                toggleWipers();
              }}
              className={`flex h-10 items-center gap-1 rounded-2xl border-2 px-2.5 text-xs font-black shadow-md active:scale-95 ${
                wipersActive
                  ? 'border-sky-200 bg-sky-500 text-white'
                  : 'border-white/80 bg-slate-700 text-slate-200'
              }`}
              title="开关前挡风玻璃雨刮器 (快捷键 U)"
            >
              <span>🌧️</span>
              <span className="hidden md:inline">{wipersActive ? '雨刮开' : '雨刮'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.unlock();
                triggerCraneRescue();
              }}
              className="flex h-10 items-center gap-1 rounded-2xl border-2 border-amber-200 bg-yellow-400 px-2.5 text-xs font-black text-slate-900 shadow-md active:scale-95"
              title="小吊车安全复位"
            >
              <span>🏗️</span>
              <span className="hidden md:inline">小吊车</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSfxEnabled(!sfxEnabled);
              }}
              className={`flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-white/80 shadow-md active:scale-95 ${
                sfxEnabled ? 'bg-slate-700 text-white' : 'bg-rose-600 text-white'
              }`}
              title={sfxEnabled ? '关闭音效' : '开启音效'}
            >
              {sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Center Level & Parking Status Banner */}
        <div className="flex flex-col items-center gap-1">
          <div
            className={`flex max-w-[92vw] items-center gap-2 rounded-full border-2 px-4 py-1 text-xs font-extrabold shadow-lg sm:text-sm ${statusBadgeClass}`}
          >
            <span className="truncate">{level.title}</span>
            <span className="opacity-50">|</span>
            <span className="truncate">{parkingHint}</span>
          </div>

          {parkingHoldProgress > 0 && !levelCompleted && (
            <div className="h-3 w-48 overflow-hidden rounded-full border-2 border-white bg-slate-800/80 shadow">
              <div
                style={{ width: `${Math.round(parkingHoldProgress * 100)}%` }}
                className="h-full bg-gradient-to-r from-emerald-400 to-lime-300 transition-all duration-75"
              />
            </div>
          )}

          {toastMessage && (
            <div className="rounded-2xl bg-slate-900/90 px-4 py-1.5 text-xs font-bold text-amber-300 shadow-xl">
              {toastMessage}
            </div>
          )}
        </div>
      </div>

      {/* ==================== Live Rear-View PiP Window ==================== */}
      <RearViewPip isPortrait={isPortrait} />

      {/* ==================== Contextual Popups ==================== */}
      <ContextualInteractionPopup isPortrait={isPortrait} />

      {/* ==================== Landscape Floating Bottom Driving Console ==================== */}
      {!isPortrait && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="hud-interactive pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 p-4 sm:p-5"
        >
          {/* Bottom-Left: Steering Wheel + Left/Right Turn Signals + Cruise & Speedometer */}
          <div className="pointer-events-auto flex items-end gap-3">
            <div className="flex flex-col items-center gap-2">
              {turnSignalControls}
              <VirtualSteeringWheel size={146} />
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFX.unlock();
                  soundFX.playButtonClick();
                  toggleCruiseControl();
                  if (!cruiseControl) {
                    voiceGuide.speak('自动巡航已开启！');
                  }
                }}
                className={`flex items-center gap-1.5 rounded-2xl border-2 px-3 py-2 text-xs font-black shadow-lg active:scale-95 ${
                  cruiseControl
                    ? 'border-lime-200 bg-emerald-500 text-white'
                    : 'border-white/80 bg-white/90 text-slate-800'
                }`}
              >
                <span className="text-lg">🐢</span>
                <span>{cruiseControl ? '巡航中 15km/h' : '自动巡航'}</span>
              </button>

              <div className="flex items-baseline justify-between gap-2 rounded-2xl border-2 border-white/60 bg-slate-900/85 px-3.5 py-1.5 text-white shadow">
                <span className={`text-2xl font-black tabular-nums ${speedColorClass}`}>
                  {speedKmh}
                </span>
                <span className="text-[11px] font-bold text-slate-300">/ 120 km/h</span>
              </div>
            </div>
          </div>

          {/* Bottom-Center: Realistic Segmented Gear Selector [P | R | D] */}
          <div className="pointer-events-auto mb-1">{gearSelector}</div>

          {/* Bottom-Right: Dedicated Wide Red Brake Pedal + Green Throttle Drive Pedal */}
          <div className="pointer-events-auto">{pedalsOnly}</div>
        </div>
      )}

      {/* ==================== Portrait Bottom 38% Car Center Console ==================== */}
      {isPortrait && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="hud-interactive z-20 flex h-[38dvh] w-full flex-col justify-between border-t-4 border-slate-700 bg-gradient-to-b from-slate-800 to-slate-950 px-3 py-2 text-white shadow-inner"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1.5 rounded-xl bg-slate-900/90 px-2.5 py-1">
              <span className={`text-lg font-black tabular-nums ${speedColorClass}`}>
                {speedKmh}
              </span>
              <span className="text-[10px] text-slate-400">km/h</span>
            </div>

            {turnSignalControls}

            <button
              type="button"
              onClick={() => {
                soundFX.playButtonClick();
                restartLevel();
              }}
              className="flex items-center gap-1 rounded-xl bg-slate-700 px-2.5 py-1.5 text-xs font-bold text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重玩
            </button>
          </div>

          <div className="flex flex-1 items-center justify-between gap-1.5 pt-1">
            <VirtualSteeringWheel size={124} />
            <div className="scale-90">{gearSelector}</div>
            <div className="scale-90">{pedalsOnly}</div>
          </div>
        </div>
      )}

      {/* ==================== Level Completed Celebration Modal ==================== */}
      {levelCompleted && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="hud-interactive fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
        >
          <div className="flex w-full max-w-md flex-col items-center rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-amber-50 to-white p-6 text-center shadow-2xl">
            <div className="animate-float-slow mb-2 text-6xl">🏆🎉</div>
            <h2 className="text-2xl font-black text-slate-900">完美停车通关！</h2>
            <p className="mt-1 text-sm font-bold text-slate-600">
              {level.title} ({level.id} / {TOTAL_LEVELS})
            </p>

            <div className="my-4 flex items-center gap-2 rounded-2xl bg-amber-100 px-5 py-2.5 text-lg font-black text-amber-700">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <span>奖励 +{lastRewardCoins} 金币！</span>
            </div>

            {currentLevelId < TOTAL_LEVELS && (
              <button
                type="button"
                onClick={() => {
                  soundFX.playButtonClick();
                  startLevel(currentLevelId + 1);
                }}
                className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 py-3.5 text-base font-black text-white shadow-lg active:scale-95"
              >
                🚀 挑战第 {currentLevelId + 1} 关
              </button>
            )}

            <div className="mt-2.5 flex w-full gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFX.playButtonClick();
                  restartLevel();
                }}
                className="flex-1 rounded-xl bg-slate-200 py-2.5 text-sm font-bold text-slate-700"
              >
                🔄 再玩一次
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playButtonClick();
                  goToMenu();
                }}
                className="flex-1 rounded-xl bg-slate-200 py-2.5 text-sm font-bold text-slate-700"
              >
                🏠 返回 100 关列表
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
