import { useEffect, useRef, useState } from 'react';
import { DrivingHud } from './components/DrivingHud';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { YemenCityEngine } from './game/sceneEngine';
import { GameState, HudSnapshot, VehicleId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  rpm: 850,
  gear: 1,
  gearLabel: 'D1',
  transmission: 'auto',
  fuelPct: 88,
  tempC: 84,
  healthPct: 100,
  headlightsOn: false,
  leftSignal: false,
  rightSignal: false,
  handbrakeOn: false,
  nearFuelStation: false,
  isRefueling: false,
  collisionFlash: 0,
  streetNameAr: 'شارع تعز',
  headingDeg: 0,
  distanceKm: 0,
  playerX: 4.6,
  playerZ: 58,
  cameraMode: 'chase',
  timeOfDayHours: 10.2,
  weather: 'clear',
  muted: false,
  trafficPositions: [],
  isTouchDevice: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<YemenCityEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleId>('hilux');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new YemenCityEngine(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onGameStateChange: (state) => setGameState(state),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectVehicle = (id: VehicleId) => {
    setSelectedVehicle(id);
    engineRef.current?.spawnPlayerVehicle(id);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1412]">
      {/* Isolated WebGL mount container outside sibling HUD overlays */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {gameState === 'title' && (
        <TitleScreen
          selectedVehicle={selectedVehicle}
          onSelectVehicle={handleSelectVehicle}
          onStart={() => engineRef.current?.startGame()}
        />
      )}

      {gameState === 'playing' && (
        <DrivingHud
          hud={hud}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleTransmission={() => engineRef.current?.toggleTransmission()}
          onShiftUp={() => engineRef.current?.shiftUp()}
          onShiftDown={() => engineRef.current?.shiftDown()}
          onSetWeather={(w) => engineRef.current?.setWeather(w)}
          onSetTimePreset={(t) => engineRef.current?.setTimePreset(t)}
          onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
          onToggleLeftSignal={() => engineRef.current?.toggleLeftSignal()}
          onToggleRightSignal={() => engineRef.current?.toggleRightSignal()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onReset={() => engineRef.current?.resetVehicle()}
          onPause={() => engineRef.current?.togglePause()}
          onTouchControl={(k, v) => engineRef.current?.setTouchControl(k, v)}
        />
      )}

      {gameState === 'paused' && (
        <PauseModal
          selectedVehicle={selectedVehicle}
          distanceKm={hud.distanceKm}
          healthPct={hud.healthPct}
          onResume={() => engineRef.current?.setGameState('playing')}
          onReset={() => {
            engineRef.current?.resetVehicle();
            engineRef.current?.setGameState('playing');
          }}
          onSelectVehicle={handleSelectVehicle}
          onReturnTitle={() => engineRef.current?.setGameState('title')}
        />
      )}
    </div>
  );
}
