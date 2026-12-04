import React from 'react';
import { Flame, Gauge, ShieldCheck, X, Zap } from 'lucide-react';
import { EV_STATION_SPEC, LUMINAIRES, SUBSTATION_LIGHTING_WATTS } from '../data/lightingData';

interface WorldTelemetryHudProps {
  showLuxHeatmap: boolean;
  showPowerMeter: boolean;
  luminaireStates: Record<string, boolean>;
  generatorOn: boolean;
  evChargingOn?: boolean;
  evSoc?: number;
  evSessionKwh?: number;
  onCloseHeatmap: () => void;
  onClosePowerMeter: () => void;
}

const TARIFA_BT5B_SOLES_KWH = 0.72;
const TYPICAL_DAILY_HOURS = 8;

export const WorldTelemetryHud: React.FC<WorldTelemetryHudProps> = ({
  showLuxHeatmap,
  showPowerMeter,
  luminaireStates,
  generatorOn,
  evChargingOn = true,
  evSoc = 64.0,
  evSessionKwh = 0.0,
  onCloseHeatmap,
  onClosePowerMeter,
}) => {
  if (!showLuxHeatmap && !showPowerMeter) return null;

  let activeLuminaires = 0;
  let residentialW = 0;
  let streetW = 0;
  let barnW = 0;
  let pitchW = 0;
  let evCanopyW = 0;

  for (const lum of LUMINAIRES) {
    const rawOn = luminaireStates[lum.id] ?? true;
    const isOn = lum.houseId === 'leyder' ? rawOn && generatorOn : rawOn;
    if (!isOn) continue;

    activeLuminaires += 1;
    if (lum.houseId === 'calle') {
      streetW += lum.watts;
    } else if (lum.houseId === 'galpon') {
      barnW += lum.watts;
    } else if (lum.houseId === 'cancha') {
      pitchW += lum.watts;
    } else if (lum.houseId === 'ev') {
      evCanopyW += lum.watts;
    } else {
      residentialW += lum.watts;
    }
  }

  const anyLightActive = Object.values(luminaireStates).some(Boolean);
  const substationW = anyLightActive ? SUBSTATION_LIGHTING_WATTS : 0;
  const evChargerW = evChargingOn ? EV_STATION_SPEC.fastDcKw * 1000 : 0;
  const evTotalW = evChargerW + evCanopyW;

  const totalWatts = residentialW + streetW + barnW + pitchW + substationW + evTotalW;
  const maxWatts =
    LUMINAIRES.reduce((acc, lum) => acc + lum.watts, 0) +
    SUBSTATION_LIGHTING_WATTS +
    EV_STATION_SPEC.fastDcKw * 1000;
  const totalKw = totalWatts / 1000;
  const loadPct = maxWatts > 0 ? Math.min(100, Math.round((totalWatts / maxWatts) * 100)) : 0;

  const isZeroLoad = totalWatts === 0;
  const isHighLoad = loadPct > 65;

  const kwhPerHour = totalKw;
  const kwhPerDay = totalKw * TYPICAL_DAILY_HOURS;
  const kwhPerMonth = kwhPerDay * 30;

  const solesPerHour = kwhPerHour * TARIFA_BT5B_SOLES_KWH;
  const solesPerDay = kwhPerDay * TARIFA_BT5B_SOLES_KWH;
  const solesPerMonth = kwhPerMonth * TARIFA_BT5B_SOLES_KWH;

  return (
    <div className="pointer-events-none fixed top-16 left-3 bottom-24 z-20 flex flex-col gap-2.5 overflow-y-auto pr-1 max-w-[calc(100vw-24px)] sm:w-[330px]">
      {showPowerMeter && (
        <section
          aria-label="Medidor de consumo eléctrico y facturación en tiempo real"
          className="pointer-events-auto rounded-xl border border-slate-700/90 bg-slate-950/90 text-slate-100 shadow-2xl p-3.5 space-y-3"
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <Gauge className="h-4 w-4 shrink-0" />
                <span>Analizador Digital · Medidor kW</span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Telemetría 220V 1Φ + Estación EV 380V 3Φ (Perú)
              </p>
            </div>
            <button
              type="button"
              onClick={onClosePowerMeter}
              aria-label="Cerrar medidor kW"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Primary KPIs */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5">
              <div className="text-[11px] text-slate-400">Luminarias Activas</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-amber-300 tabular-nums">
                {activeLuminaires} / {LUMINAIRES.length} encendidas
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {substationW > 0 ? '+ SE-01 (4 reflectores)' : 'SE-01 en reposo'}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5">
              <div className="text-[11px] text-slate-400">Potencia Total Sistema</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
                {totalWatts.toLocaleString('es-PE')} W
              </div>
              <div className="mt-0.5 font-mono text-[11px] font-semibold text-sky-300 tabular-nums">
                {totalKw.toFixed(3)} kW
              </div>
            </div>
          </div>

          {/* EV Tesla Supercharger Live Bar */}
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/25 px-2.5 py-2 text-[11px] font-mono tabular-nums flex items-center justify-between gap-2">
            <span className={evChargingOn ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
              {evChargingOn
                ? `EV Tesla: ${(evChargerW / 1000).toFixed(1)} kW (${evSoc.toFixed(1)}%)`
                : `EV Tesla en espera (${evSoc.toFixed(1)}%)`}
            </span>
            <span className="text-slate-300">
              {evSessionKwh.toFixed(2)} kWh
            </span>
          </div>

          {/* Load Status Bar */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300 font-medium">Estado de Carga</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  isZeroLoad
                    ? 'text-slate-400'
                    : isHighLoad
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                }`}
              >
                {isZeroLoad ? 'Sin carga (0%)' : isHighLoad ? `Carga Alta (${loadPct}%)` : `Normal (${loadPct}%)`}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  isZeroLoad ? 'bg-slate-600' : isHighLoad ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${loadPct}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-x-2 gap-y-0.5 pt-1 text-[10px] font-mono text-slate-400 tabular-nums">
              <div>Viv: {residentialW}W</div>
              <div>Vial: {streetW}W</div>
              <div>Avíc: {barnW}W</div>
              <div>Canch: {pitchW}W</div>
              <div>SE01: {substationW}W</div>
              <div className="text-emerald-300">EV: {(evTotalW / 1000).toFixed(2)}kW</div>
            </div>
          </div>

          {/* Energy & Peruvian Billing */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5 space-y-2 text-xs">
            <div className="flex items-center justify-between text-[11px] font-medium text-sky-300">
              <span className="inline-flex items-center gap-1">
                <Zap className="h-3.5 w-3.5" />
                <span>Energía y Facturación (Perú)</span>
              </span>
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                {TYPICAL_DAILY_HOURS} h/día típ.
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono tabular-nums">
              <div className="rounded border border-slate-800/80 bg-slate-950/70 p-1.5">
                <div className="text-[10px] text-slate-400">Por hora</div>
                <div className="font-semibold text-white">{kwhPerHour.toFixed(2)} kWh</div>
                <div className="text-emerald-400 font-semibold">S/ {solesPerHour.toFixed(2)}/h</div>
              </div>
              <div className="rounded border border-slate-800/80 bg-slate-950/70 p-1.5">
                <div className="text-[10px] text-slate-400">Diario (8h)</div>
                <div className="font-semibold text-white">{kwhPerDay.toFixed(1)} kWh</div>
                <div className="text-emerald-400 font-semibold">S/ {solesPerDay.toFixed(2)}</div>
              </div>
              <div className="rounded border border-slate-800/80 bg-slate-950/70 p-1.5">
                <div className="text-[10px] text-slate-400">Mensual</div>
                <div className="font-semibold text-white">{kwhPerMonth.toFixed(0)} kWh</div>
                <div className="text-amber-300 font-semibold">S/ {solesPerMonth.toFixed(2)}</div>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 leading-snug">
              Tarifa referencial <strong className="text-slate-200">BT5B: S/ {TARIFA_BT5B_SOLES_KWH.toFixed(2)} / kWh</strong> (OSINERGMIN / Electro Oriente - San Martín).
            </p>
          </div>
        </section>
      )}

      {showLuxHeatmap && (
        <section
          aria-label="Leyenda del mapa de calor fotométrico en lux"
          className="pointer-events-auto rounded-xl border border-slate-700/90 bg-slate-950/90 text-slate-100 shadow-2xl p-3.5 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <Flame className="h-4 w-4 shrink-0" />
              <span>Mapa de Calor Fotométrico (Lux)</span>
            </div>
            <button
              type="button"
              onClick={onCloseHeatmap}
              aria-label="Cerrar leyenda mapa lux"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div
              className="h-3 w-full rounded border border-slate-700"
              style={{
                background:
                  'linear-gradient(90deg, #0b1938 0%, #1d4ed8 18%, #0ea5e9 34%, #22c55e 54%, #eab308 76%, #f97316 90%, #ef4444 100%)',
              }}
            />
            <div className="flex justify-between font-mono text-[10px] text-slate-300 tabular-nums">
              <span>0-20</span>
              <span>&lt;50</span>
              <span>100-200</span>
              <span>200-350</span>
              <span>&gt;400 lx</span>
            </div>
          </div>

          <div className="space-y-1 text-[10.5px] text-slate-300 border-t border-slate-800 pt-2">
            <div className="flex items-center gap-1 font-medium text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Normativa CNE - Utilización / RNE EM.010</span>
            </div>
            <div className="grid grid-cols-1 gap-0.5 font-mono text-[10px] tabular-nums text-slate-300">
              <div>· Viviendas (Dorm./Sala/Coc.): 100 - 300 lx</div>
              <div>· Vía pública residencial (DGE): 15 - 30 lx</div>
              <div>· Estación Carga EV (Sec. 080): 150 - 250 lx</div>
              <div>· Subestación SE-01 / Industrial: 200 - 300 lx</div>
              <div>· Cancha deportiva recreativa: 200 - 300 lx</div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
