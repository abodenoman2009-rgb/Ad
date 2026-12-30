import {
  Camera,
  ChevronDown,
  ChevronUp,
  CloudFog,
  CloudRain,
  Fuel,
  Gauge,
  Moon,
  Pause,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  Lightbulb,
} from 'lucide-react';
import { FUEL_STATION_ZONE, ROAD_SEGMENTS, TRIANGLE_ISLAND } from '../game/mapData';
import {
  CameraMode,
  HudSnapshot,
  TimePreset,
  WeatherMode,
} from '../game/types';

interface DrivingHudProps {
  hud: HudSnapshot;
  onCycleCamera: () => void;
  onToggleTransmission: () => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
  onSetWeather: (w: WeatherMode) => void;
  onSetTimePreset: (t: TimePreset) => void;
  onToggleHeadlights: () => void;
  onToggleLeftSignal: () => void;
  onToggleRightSignal: () => void;
  onToggleMute: () => void;
  onReset: () => void;
  onPause: () => void;
  onTouchControl: (key: 'throttle' | 'brake' | 'steer' | 'handbrake' | 'honk' | 'refuel', val: number | boolean) => void;
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'خارجية',
  cockpit: 'داخلية',
  hood: 'أمامية',
  overview: 'علوية',
};

function MiniMap({ hud }: { hud: HudSnapshot }) {
  const scale = 0.44;
  const cx = 66;
  const cy = 66;
  const toMapX = (wx: number) => cx + wx * scale;
  const toMapY = (wz: number) => cy + wz * scale;

  const triPoints = TRIANGLE_ISLAND.map((p) => `${toMapX(p.x)},${toMapY(p.z)}`).join(' ');

  return (
    <div
      className="rounded-lg overflow-hidden border border-[rgba(255,255,255,0.16)]"
      style={{ backgroundColor: 'rgba(13, 19, 17, 0.86)', width: 132, height: 132 }}
      aria-label="خريطة مثلث المواصلات"
    >
      <svg viewBox="0 0 132 132" className="w-full h-full">
        {/* Background terrain tint */}
        <rect x="0" y="0" width="132" height="132" fill="#17241e" />

        {/* Road segments */}
        {ROAD_SEGMENTS.map((seg) => (
          <line
            key={seg.id}
            x1={toMapX(seg.from.x)}
            y1={toMapY(seg.from.z)}
            x2={toMapX(seg.to.x)}
            y2={toMapY(seg.to.z)}
            stroke="#4c5556"
            strokeWidth={Math.max(3, seg.width * scale * 0.9)}
            strokeLinecap="round"
          />
        ))}

        {/* Triangle median island */}
        <polygon points={triPoints} fill="#2e6835" stroke="#c8c2b4" strokeWidth="1" />

        {/* Fuel Station marker */}
        <circle
          cx={toMapX(FUEL_STATION_ZONE.x)}
          cy={toMapY(FUEL_STATION_ZONE.z)}
          r="4"
          fill="#e6ac27"
        />

        {/* AI traffic vehicles */}
        {hud.trafficPositions.map((a, i) => (
          <circle
            key={i}
            cx={toMapX(a.x)}
            cy={toMapY(a.z)}
            r={a.kind === 'motorcycle' ? 1.5 : 2.1}
            fill={a.kind === 'taxi' ? '#ffd047' : '#d8dee2'}
          />
        ))}

        {/* Player vehicle arrow */}
        <g
          transform={`translate(${toMapX(hud.playerX)}, ${toMapY(hud.playerZ)}) rotate(${hud.headingDeg})`}
        >
          <polygon points="0,-6 4.2,4.5 0,2.2 -4.2,4.5" fill="#e5483a" stroke="#fff" strokeWidth="0.9" />
        </g>

        <text x="66" y="12" textAnchor="middle" fill="#c9d1c9" fontSize="8" fontFamily="Tajawal, sans-serif">
          ش
        </text>
      </svg>
    </div>
  );
}

/** Rearview mirror strip displayed during interior cockpit camera */
function RearviewMirror({ hud }: { hud: HudSnapshot }) {
  const rad = (-hud.headingDeg * Math.PI) / 180;
  // Project vehicles behind the player into mirror screen coordinates
  const behindCars = hud.trafficPositions
    .map((a) => {
      const dx = a.x - hud.playerX;
      const dz = a.z - hud.playerZ;
      const forwardDot = dx * -Math.sin(rad) + dz * -Math.cos(rad);
      const rightDot = dx * Math.cos(rad) + dz * -Math.sin(rad);
      return { forwardDot, rightDot, kind: a.kind };
    })
    .filter((v) => v.forwardDot < -2 && v.forwardDot > -55 && Math.abs(v.rightDot) < 16);

  return (
    <div
      className="mx-auto w-[210px] h-[54px] rounded-md border-2 border-[#2a2f33] overflow-hidden relative"
      style={{
        background:
          hud.timeOfDayHours < 6 || hud.timeOfDayHours > 18.5
            ? 'linear-gradient(180deg, #101722 0%, #1d2326 60%, #2a2c2e 100%)'
            : 'linear-gradient(180deg, #6fa1bd 0%, #9ab8a8 52%, #3a3d3f 56%, #2a2c2e 100%)',
        boxShadow: '0 4px 14px rgba(0,0,0,0.6)',
      }}
      aria-label="المرآة الخلفية"
    >
      <div className="w-full h-full relative">
        {behindCars.map((c, idx) => {
          const dist = Math.abs(c.forwardDot);
          const scale = Math.max(0.35, 1.3 - dist / 46);
          const leftPct = 50 - (c.rightDot / 16) * 42;
          return (
            <div
              key={idx}
              className="absolute bottom-2 rounded-xs"
              style={{
                left: `${leftPct}%`,
                transform: `translateX(-50%) scale(${scale})`,
                width: c.kind === 'motorcycle' ? 8 : 18,
                height: c.kind === 'dabbab' ? 16 : 11,
                backgroundColor: c.kind === 'taxi' ? '#f0b829' : '#e2dfd5',
                border: '1px solid #222',
              }}
            />
          );
        })}
        <span className="absolute bottom-0.5 right-1.5 text-[9px] text-white/70">المرآة الخلفية</span>
      </div>
    </div>
  );
}

export function DrivingHud({
  hud,
  onCycleCamera,
  onToggleTransmission,
  onShiftUp,
  onShiftDown,
  onSetWeather,
  onSetTimePreset,
  onToggleHeadlights,
  onToggleLeftSignal,
  onToggleRightSignal,
  onToggleMute,
  onReset,
  onPause,
  onTouchControl,
}: DrivingHudProps) {
  const rpmPct = Math.min(100, Math.max(0, ((hud.rpm - 700) / 5900) * 100));
  const fuelLow = hud.fuelPct <= 20;
  const tempHot = hud.tempC >= 102;
  const healthLow = hud.healthPct <= 35;

  const isNight = hud.timeOfDayHours >= 19 || hud.timeOfDayHours < 6;
  const isSunset = hud.timeOfDayHours >= 16.5 && hud.timeOfDayHours < 19;
  const isMorning = hud.timeOfDayHours >= 6 && hud.timeOfDayHours < 10.5;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 md:p-4">
      {/* Subtle collision red peripheral flash */}
      {hud.collisionFlash > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 90px rgba(215, 45, 35, ${hud.collisionFlash * 0.65})`,
          }}
        />
      )}

      {/* === TOP BAR (Perimeter Clusters) === */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Right (RTL Start): Street Name & Quick Utility Buttons */}
        <div className="flex flex-col items-start gap-2 pointer-events-auto max-w-[66vw]">
          <div
            className="px-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.14)]"
            style={{ backgroundColor: 'rgba(13, 19, 17, 0.86)' }}
          >
            <div className="text-xs md:text-sm font-bold text-[#f4eee0] whitespace-nowrap">
              {hud.streetNameAr}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              aria-label="تغيير زاوية الكاميرا"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#efe8d8] border border-[rgba(255,255,255,0.16)] hover:border-[#e5b044] whitespace-nowrap"
              style={{ backgroundColor: 'rgba(13, 19, 17, 0.86)' }}
            >
              <Camera className="w-3.5 h-3.5 text-[#e5b044]" />
              <span>{CAMERA_LABELS[hud.cameraMode]}</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTransmission();
              }}
              aria-label="تبديل ناقل الحركة"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#efe8d8] border border-[rgba(255,255,255,0.16)] hover:border-[#e5b044] whitespace-nowrap"
              style={{ backgroundColor: 'rgba(13, 19, 17, 0.86)' }}
            >
              <Gauge className="w-3.5 h-3.5 text-[#e5b044]" />
              <span>{hud.transmission === 'auto' ? 'أوتوماتيك' : 'عادي'}</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleHeadlights();
              }}
              aria-label="تشغيل أو إطفاء الأنوار"
              className={`p-1.5 rounded-md border whitespace-nowrap ${
                hud.headlightsOn
                  ? 'border-[#e5b044] text-[#ffd466] bg-[#2a2719]'
                  : 'border-[rgba(255,255,255,0.16)] text-[#c9c2b2]'
              }`}
              style={!hud.headlightsOn ? { backgroundColor: 'rgba(13, 19, 17, 0.86)' } : undefined}
            >
              <Lightbulb className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="p-1.5 rounded-md border border-[rgba(255,255,255,0.16)] text-[#efe8d8] hover:border-[#e5b044]"
              style={{ backgroundColor: 'rgba(13, 19, 17, 0.86)' }}
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-[#d96c5a]" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onReset();
              }}
              aria-label="إعادة تعيين السيارة وإصلاحها"
              className="p-1.5 rounded-md border border-[rgba(255,255,255,0.16)] text-[#efe8d8] hover:border-[#e5b044]"
              style={{ backgroundColor: 'rgba(13, 19, 17, 0.86)' }}
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="إيقاف مؤقت"
              className="p-1.5 rounded-md border border-[rgba(255,255,255,0.16)] text-[#efe8d8] hover:border-[#e5b044]"
              style={{ backgroundColor: 'rgba(13, 19, 17, 0.86)' }}
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Environment controls row: Ibb weather & time of day */}
          <div className="hidden sm:flex items-center gap-1">
            {(
              [
                ['clear', 'صحو', Sun],
                ['fog', 'ضباب', CloudFog],
                ['rain', 'أمطار', CloudRain],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSetWeather(mode);
                }}
                aria-label={`الطقس: ${label}`}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border whitespace-nowrap ${
                  hud.weather === mode
                    ? 'bg-[#1c3027] border-[#e5b044] text-[#fff6e0]'
                    : 'border-[rgba(255,255,255,0.12)] text-[#bdb6a6]'
                }`}
                style={hud.weather !== mode ? { backgroundColor: 'rgba(13, 19, 17, 0.8)' } : undefined}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            ))}

            <span className="mx-1 text-white/25">|</span>

            {(
              [
                ['morning', 'صباح', Sunrise, isMorning],
                ['noon', 'ظهر', Sun, !isNight && !isSunset && !isMorning],
                ['sunset', 'غروب', Sunset, isSunset],
                ['night', 'ليل', Moon, isNight],
              ] as const
            ).map(([preset, label, Icon, active]) => (
              <button
                key={preset}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSetTimePreset(preset);
                }}
                aria-label={`الوقت: ${label}`}
                className={`p-1 rounded border ${
                  active
                    ? 'bg-[#2a2719] border-[#e5b044] text-[#ffd466]'
                    : 'border-[rgba(255,255,255,0.12)] text-[#bdb6a6]'
                }`}
                style={!active ? { backgroundColor: 'rgba(13, 19, 17, 0.8)' } : undefined}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>

        {/* Center Cockpit Rearview Mirror */}
        {hud.cameraMode === 'cockpit' && (
          <div className="hidden md:block pt-0.5">
            <RearviewMirror hud={hud} />
          </div>
        )}

        {/* Top-Left (RTL End): Real-Time Triangle MiniMap */}
        <div className="hidden sm:block shrink-0">
          <MiniMap hud={hud} />
        </div>
      </div>

      {/* Fuel station interactive banner */}
      {hud.nearFuelStation && (
        <div className="mx-auto px-4 py-2 rounded-lg border border-[#e5b044] text-sm font-bold text-[#fff4d4] flex items-center gap-2"
          style={{ backgroundColor: 'rgba(20, 26, 20, 0.92)' }}>
          <Fuel className="w-4 h-4 text-[#e5b044]" />
          <span>
            {hud.isRefueling
              ? 'جاري تعبئة الوقود وإصلاح السيارة...'
              : 'محطة المواصلات للمحروقات · توقف للتعبئة المجانية والصيانة'}
          </span>
        </div>
      )}

      {/* === BOTTOM BAR: Instrument Cluster & Touch Controls === */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 md:gap-3">
        {/* Mobile / Touch Driving Controls — stacked cleanly ABOVE the gauge strip on narrow phones */}
        <div className="flex md:hidden items-end justify-between w-full pointer-events-auto">
          <div className="flex gap-2">
            <button
              type="button"
              onPointerDown={() => onTouchControl('throttle', 1)}
              onPointerUp={() => onTouchControl('throttle', 0)}
              onPointerLeave={() => onTouchControl('throttle', 0)}
              onPointerCancel={() => onTouchControl('throttle', 0)}
              className="w-16 h-12 rounded-lg bg-[#24593d] border border-[#56a87b] text-white font-bold text-xs active:scale-95"
            >
              بنزين
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchControl('brake', 1)}
              onPointerUp={() => onTouchControl('brake', 0)}
              onPointerLeave={() => onTouchControl('brake', 0)}
              onPointerCancel={() => onTouchControl('brake', 0)}
              className="w-16 h-12 rounded-lg bg-[#6b2620] border border-[#c4564b] text-white font-bold text-xs active:scale-95"
            >
              فرامل
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onPointerDown={() => onTouchControl('steer', 1)}
              onPointerUp={() => onTouchControl('steer', 0)}
              onPointerLeave={() => onTouchControl('steer', 0)}
              onPointerCancel={() => onTouchControl('steer', 0)}
              className="w-12 h-12 rounded-lg bg-[rgba(20,28,25,0.92)] border border-white/25 text-white font-bold text-lg active:scale-95"
              aria-label="انعطاف يمين"
            >
              →
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchControl('steer', -1)}
              onPointerUp={() => onTouchControl('steer', 0)}
              onPointerLeave={() => onTouchControl('steer', 0)}
              onPointerCancel={() => onTouchControl('steer', 0)}
              className="w-12 h-12 rounded-lg bg-[rgba(20,28,25,0.92)] border border-white/25 text-white font-bold text-lg active:scale-95"
              aria-label="انعطاف يسار"
            >
              ←
            </button>
          </div>
        </div>

        {/* Instrument Cluster (Speed, RPM, Gear, Fuel, Temp, Health) */}
        <div
          className="pointer-events-auto rounded-lg border border-[rgba(255,255,255,0.15)] px-3 py-2 flex items-center justify-between md:justify-start gap-3 md:gap-4 w-full md:w-auto md:min-w-[260px]"
          style={{ backgroundColor: 'rgba(12, 18, 16, 0.88)' }}
        >
          {/* Speedometer Hero Readout */}
          <div className="flex flex-col items-center leading-none min-w-[54px]">
            <span
              className="text-2xl md:text-4xl font-bold text-[#f7f2e4] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {hud.speedKmh}
            </span>
            <span className="text-[10px] text-[#afa897] mt-0.5">كم/س</span>
          </div>

          {/* Gear & Manual Shift */}
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div
              className="w-9 h-8 md:w-10 md:h-9 rounded-md bg-[#1d2b24] border border-[#e5b044]/70 flex items-center justify-center font-bold text-base md:text-lg text-[#f2c14e] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {hud.gearLabel}
            </div>
            {hud.transmission === 'manual' && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={onShiftUp}
                  aria-label="رفع الترس"
                  className="p-0.5 rounded bg-[#25332c] text-[#f2ebd9] hover:bg-[#33463c]"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={onShiftDown}
                  aria-label="خفض الترس"
                  className="p-0.5 rounded bg-[#25332c] text-[#f2ebd9] hover:bg-[#33463c]"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Gauges: RPM, Fuel, Temp, Integrity */}
          <div className="flex flex-col gap-1 flex-1 min-w-[100px] md:min-w-[116px]">
            <div>
              <div className="flex justify-between text-[10px] text-[#b4ad9d]">
                <span>دوران</span>
                <span className="tabular-nums font-mono">{hud.rpm}</span>
              </div>
              <div className="h-1.5 w-full bg-[#242d2a] rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${rpmPct}%`,
                    backgroundColor: rpmPct > 84 ? '#d94836' : '#e5b044',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] tabular-nums gap-2">
              <span className={fuelLow ? 'text-[#e05644] font-bold' : 'text-[#c9d1c4]'}>
                وقود {hud.fuelPct}%
              </span>
              <span className={tempHot ? 'text-[#e05644] font-bold' : 'text-[#c9d1c4]'}>
                {hud.tempC}°C
              </span>
            </div>

            <div>
              <div className="flex justify-between text-[10px] text-[#b4ad9d]">
                <span>الهيكل</span>
                <span className={`tabular-nums ${healthLow ? 'text-[#e05644]' : ''}`}>{hud.healthPct}%</span>
              </div>
              <div className="h-1.5 w-full bg-[#242d2a] rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${hud.healthPct}%`,
                    backgroundColor: healthLow ? '#d94836' : '#3ea36b',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                tabIndex={-1}
                onClick={onToggleRightSignal}
                aria-label="إشارة يمين"
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  hud.rightSignal
                    ? 'border-[#e5b044] text-[#ffd466] bg-[#2a2719]'
                    : 'border-white/15 text-[#9aa09a]'
                }`}
              >
                →
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={onToggleLeftSignal}
                aria-label="إشارة يسار"
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  hud.leftSignal
                    ? 'border-[#e5b044] text-[#ffd466] bg-[#2a2719]'
                    : 'border-white/15 text-[#9aa09a]'
                }`}
              >
                ←
              </button>
              <span className="text-[10px] text-[#9aa09a] tabular-nums mr-auto">
                {hud.distanceKm.toFixed(1)} كم
              </span>
            </div>
          </div>
        </div>

        {/* Desktop compact key legend tucked cleanly at bottom-left */}
        <div
          className="hidden md:flex items-center gap-3 px-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.12)] text-[11px] text-[#ccc4b4]"
          style={{ backgroundColor: 'rgba(12, 18, 16, 0.8)' }}
        >
          <span>WASD / الأسهم قيادة</span>
          <span>·</span>
          <span>Space فرامل يد</span>
          <span>·</span>
          <span>Shift/Z تعشيق</span>
          <span>·</span>
          <span>H بوري</span>
        </div>
      </div>
    </div>
  );
}
