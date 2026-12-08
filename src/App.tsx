import React, { useEffect } from 'react';
import { GameCanvas } from './components/3d/GameCanvas';
import { AlphabetLearningModal } from './components/ui/AlphabetLearningModal';
import { CanvasUIManager } from './components/ui/CanvasUIManager';
import { LevelLoadingScreen } from './components/ui/LevelLoadingScreen';
import { useGameStore } from './store/useGameStore';
import { startGlobalAssetPreload } from './utils/preloadAssets';

export default function App() {
  const screen = useGameStore((s) => s.screen);

  // Idle background preloading of all 3D GLB vehicles/characters & cached PBR Canvas textures
  useEffect(() => {
    startGlobalAssetPreload();
  }, []);

  return (
    <div className="relative h-[100dvh] w-full touch-none select-none overflow-hidden bg-slate-950">
      {screen === 'playing' && (
        <div className="relative h-full w-full">
          <GameCanvas />
        </div>
      )}
      <CanvasUIManager />
      <AlphabetLearningModal />
      <LevelLoadingScreen />
    </div>
  );
}
