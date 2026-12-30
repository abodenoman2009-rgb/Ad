import { VehicleId } from '../game/types';
import { VEHICLE_ORDER, VEHICLE_SPECS } from '../game/vehicles';

interface TitleScreenProps {
  selectedVehicle: VehicleId;
  onSelectVehicle: (id: VehicleId) => void;
  onStart: () => void;
}

export function TitleScreen({
  selectedVehicle,
  onSelectVehicle,
  onStart,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Upper calm sky gradient scrim for crisp contrast without heavy box */}
      <div
        className="w-full pt-8 md:pt-12 pb-16 px-6 flex flex-col items-center text-center"
        style={{
          background:
            'linear-gradient(180deg, rgba(12,18,16,0.78) 0%, rgba(12,18,16,0.34) 55%, rgba(12,18,16,0) 100%)',
        }}
      >
        {/* Bespoke inline SVG Title Emblem Lockup */}
        <svg
          viewBox="0 0 560 96"
          className="w-full max-w-[460px] h-auto"
          role="img"
          aria-label="YEMEN CITY DRIVE"
        >
          {/* Minimal highland triangle emblem mark */}
          <polygon
            points="280,6 298,32 262,32"
            fill="none"
            stroke="#e0aa3e"
            strokeWidth="2.5"
          />
          <rect x="271" y="21" width="18" height="3" fill="#ce1126" />
          <rect x="271" y="24" width="18" height="3" fill="#f5f3ee" />
          <rect x="271" y="27" width="18" height="3" fill="#141414" />

          <text
            x="280"
            y="68"
            textAnchor="middle"
            fill="#f7f3e8"
            fontFamily="Cairo, sans-serif"
            fontWeight="800"
            fontSize="40"
            letterSpacing="3"
            style={{ paintOrder: 'stroke fill', stroke: 'rgba(10,14,12,0.85)', strokeWidth: 5 }}
          >
            YEMEN CITY DRIVE
          </text>
          <line x1="160" y1="82" x2="400" y2="82" stroke="#e0aa3e" strokeWidth="1.5" strokeOpacity="0.7" />
        </svg>

        <p className="mt-2 text-lg md:text-xl font-bold text-[#f2ebd9] hud-text-shadow">
          محاكي السيارات اليمنية · مثلث المواصلات – محافظة إب
        </p>

        <div className="mt-6 pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="px-10 py-3.5 rounded-lg font-bold text-lg text-[#101412] bg-[#e5b044] hover:bg-[#f0bf5a] active:scale-[0.98] transition-all shadow-[0_8px_24px_rgba(0,0,0,0.45)] whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ابدأ القيادة
          </button>
        </div>
      </div>

      {/* Bottom vehicle selection & control hints over subtle lower scrim */}
      <div
        className="w-full pt-12 pb-6 px-4 flex flex-col items-center gap-4"
        style={{
          background:
            'linear-gradient(0deg, rgba(10,15,13,0.88) 0%, rgba(10,15,13,0.52) 60%, rgba(10,15,13,0) 100%)',
        }}
      >
        <div
          className="pointer-events-auto flex items-center gap-2 overflow-x-auto max-w-full pb-1 px-2"
          role="group"
          aria-label="اختيار السيارة"
        >
          {VEHICLE_ORDER.map((id) => {
            const spec = VEHICLE_SPECS[id];
            const active = selectedVehicle === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectVehicle(id)}
                className={`shrink-0 flex flex-col items-start px-3.5 py-2 rounded-lg text-right transition-colors border ${
                  active
                    ? 'bg-[#1c2a24] border-[#e5b044] text-[#fff8e6]'
                    : 'bg-[rgba(16,22,20,0.82)] border-[rgba(255,255,255,0.14)] text-[#d7d0c0] hover:border-[rgba(229,176,68,0.55)]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                    style={{ backgroundColor: spec.bodyColor }}
                  />
                  <span className="text-sm font-bold whitespace-nowrap">{spec.nameAr}</span>
                </div>
                <span className="text-[11px] text-[#b4ab98] whitespace-nowrap mt-0.5">
                  {spec.subtitleAr}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-xs md:text-sm text-[#cfc8b8] text-center hud-text-shadow px-2">
          WASD أو الأسهم للقيادة · C لتغيير الكاميرا · G ناقل حركة عادي/أوتوماتيك · Space فرامل يد · H بوري · L أنوار · P إيقاف مؤقت
        </p>
      </div>
    </div>
  );
}
