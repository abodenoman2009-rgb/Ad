import { VehicleId } from '../game/types';
import { VEHICLE_ORDER, VEHICLE_SPECS } from '../game/vehicles';

interface PauseModalProps {
  selectedVehicle: VehicleId;
  distanceKm: number;
  healthPct: number;
  onResume: () => void;
  onReset: () => void;
  onSelectVehicle: (id: VehicleId) => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  selectedVehicle,
  distanceKm,
  healthPct,
  onResume,
  onReset,
  onSelectVehicle,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 12, 10, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="إيقاف مؤقت"
    >
      <div
        className="w-full max-w-md rounded-xl border border-[rgba(229,176,68,0.4)] p-6 text-center shadow-2xl"
        style={{ backgroundColor: '#131b18' }}
      >
        <h2
          className="text-2xl font-bold text-[#f7f2e4]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          تم إيقاف اللعبة مؤقتاً
        </h2>
        <p className="text-sm text-[#b9b2a2] mt-1">مثلث المواصلات – محافظة إب</p>

        <div className="grid grid-cols-2 gap-3 my-5">
          <div className="rounded-lg bg-[#1a2420] py-2.5 px-3">
            <div className="text-xs text-[#a59f90]">المسافة المقطوعة</div>
            <div className="text-lg font-bold text-[#f2c14e] tabular-nums mt-0.5">
              {distanceKm.toFixed(2)} كم
            </div>
          </div>
          <div className="rounded-lg bg-[#1a2420] py-2.5 px-3">
            <div className="text-xs text-[#a59f90]">سلامة المركبة</div>
            <div className="text-lg font-bold text-[#66bd88] tabular-nums mt-0.5">
              {healthPct}%
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-[#17211d] border border-white/10 px-3 py-2 mb-4 text-right text-[11px] leading-relaxed text-[#bfb8a8]">
          <div className="font-bold text-[#e5b044] mb-0.5">حالة المراجع الجغرافية (13.9°N, 44.1°E)</div>
          <div>
            موثق: محور مثلث المواصلات · شارع تعز · الخط الدائري / خط ميتم · طريق العدين.
          </div>
          <div className="text-[#9fa399]">
            يتطلب تصوير ميداني: أسماء المحلات الفردية واللافتات وأدق قياسات الواجهات.
          </div>
        </div>

        <div className="text-right mb-5">
          <div className="text-xs font-medium text-[#b9b2a2] mb-2">تغيير السيارة</div>
          <div className="grid grid-cols-2 gap-1.5">
            {VEHICLE_ORDER.map((id) => {
              const spec = VEHICLE_SPECS[id];
              const active = id === selectedVehicle;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectVehicle(id)}
                  className={`text-right px-2.5 py-2 rounded-md text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[#20332a] border-[#e5b044] text-[#fff6e0]'
                      : 'bg-[#18211d] border-white/10 text-[#ccc4b4] hover:border-white/30'
                  }`}
                >
                  {spec.nameAr}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-lg bg-[#e5b044] hover:bg-[#f0bf5a] text-[#111513] font-bold text-sm"
          >
            استئناف القيادة
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReset}
              className="py-2 rounded-lg bg-[#1f2b26] hover:bg-[#2a3933] text-[#efe8d8] font-medium text-sm border border-white/10"
            >
              إعادة تعيين
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="py-2 rounded-lg bg-[#1f2b26] hover:bg-[#2a3933] text-[#efe8d8] font-medium text-sm border border-white/10"
            >
              القائمة الرئيسية
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
