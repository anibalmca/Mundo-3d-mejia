import React from 'react';
import { CheckCircle2, AlertTriangle, FileText, RotateCcw } from 'lucide-react';
import {
  CalcEnvironmentId,
  FIXTURE_PRESETS,
  FixturePreset,
  ROOM_PRESETS,
} from '../data/lightingData';
import { LumenCalcInput, LumenCalcResult } from '../utils/lumenCalculator';

interface LumenCalculatorProps {
  input: LumenCalcInput;
  result: LumenCalcResult;
  onChangeInput: (next: LumenCalcInput) => void;
  onOpenSchematic: () => void;
  onExportPdf: () => void;
}

export const LumenCalculator: React.FC<LumenCalculatorProps> = ({
  input,
  result,
  onChangeInput,
  onOpenSchematic,
  onExportPdf,
}) => {
  const svgW = 540;
  const svgH = 380;
  const pad = 54;
  const availW = svgW - pad * 2;
  const availH = svgH - pad * 2;
  const scale = Math.min(availW / result.input.width, availH / result.input.length);
  const drawW = result.input.width * scale;
  const drawH = result.input.length * scale;
  const originX = (svgW - drawW) / 2;
  const originY = (svgH - drawH) / 2;

  const handleEnvironmentChange = (envId: CalcEnvironmentId) => {
    const preset = ROOM_PRESETS[envId];
    onChangeInput({
      ...input,
      roomType: envId,
      requiredLux: preset.requiredLux,
      maintenanceFactor: preset.maintenanceFactor,
      mountingHeight: preset.defaultMountingHeight,
      fixtureType: envId === 'via_publica' ? 'reflector' : input.fixtureType,
      lumensPerUnit:
        envId === 'via_publica'
          ? FIXTURE_PRESETS.reflector.lumensPerUnit
          : input.lumensPerUnit,
    });
  };

  const handleFixtureChange = (fixId: FixturePreset['id']) => {
    const fix = FIXTURE_PRESETS[fixId];
    onChangeInput({
      ...input,
      fixtureType: fixId,
      lumensPerUnit: fix.lumensPerUnit,
    });
  };

  const handleReset = () => {
    onChangeInput({
      width: 4.5,
      length: 5.5,
      mountingHeight: 1.9,
      requiredLux: 200,
      maintenanceFactor: 0.8,
      lumensPerUnit: 1800,
      roomType: 'sala',
      fixtureType: 'empotrable',
    });
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Calculadora Lumínica Interactiva — Método de los Lúmenes
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Campos 100% editables bajo Norma RNE EM.010, CNE-Utilización y Norma DGE Vías Públicas
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restablecer</span>
          </button>
          <button
            type="button"
            onClick={onOpenSchematic}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-medium text-sky-300 hover:bg-sky-500/25 transition-colors whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Ver Esquema / Exportar PDF</span>
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
          >
            <span>Descargar PDF</span>
          </button>
        </div>
      </div>

      {/* Main Two-Zone Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Editable Form Controls (5 cols) */}
        <section className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
          <h3 className="font-display text-base font-semibold text-white border-b border-slate-800 pb-2.5">
            Parámetros Editables del Proyecto
          </h3>

          {/* Environment Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="calc-room-type" className="block text-xs font-medium text-slate-300">
                Ambiente
              </label>
              <select
                id="calc-room-type"
                value={input.roomType}
                onChange={(e) => handleEnvironmentChange(e.target.value as CalcEnvironmentId)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
              >
                {Object.values(ROOM_PRESETS).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="calc-fixture-type" className="block text-xs font-medium text-slate-300">
                Tipo de luminaria
              </label>
              <select
                id="calc-fixture-type"
                value={input.fixtureType}
                onChange={(e) => handleFixtureChange(e.target.value as FixturePreset['id'])}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
              >
                {Object.values(FIXTURE_PRESETS).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Largo (m) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="calc-length" className="font-medium text-slate-300">
                Largo (m)
              </label>
              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                {input.length.toFixed(2)} m
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                id="calc-length"
                type="range"
                min={2}
                max={40}
                step={0.5}
                value={input.length}
                onChange={(e) => onChangeInput({ ...input, length: Number(e.target.value) })}
                className="flex-1 accent-amber-500"
              />
              <input
                type="number"
                min={1.5}
                max={80}
                step={0.1}
                aria-label="Largo en metros"
                value={input.length}
                onChange={(e) => onChangeInput({ ...input, length: Number(e.target.value) || 2 })}
                className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-right font-mono text-xs text-white tabular-nums"
              />
            </div>
          </div>

          {/* Ancho (m) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="calc-width" className="font-medium text-slate-300">
                Ancho (m)
              </label>
              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                {input.width.toFixed(2)} m
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                id="calc-width"
                type="range"
                min={2}
                max={30}
                step={0.5}
                value={input.width}
                onChange={(e) => onChangeInput({ ...input, width: Number(e.target.value) })}
                className="flex-1 accent-amber-500"
              />
              <input
                type="number"
                min={1.5}
                max={60}
                step={0.1}
                aria-label="Ancho en metros"
                value={input.width}
                onChange={(e) => onChangeInput({ ...input, width: Number(e.target.value) || 2 })}
                className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-right font-mono text-xs text-white tabular-nums"
              />
            </div>
          </div>

          {/* Altura de montaje (m) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="calc-mounting" className="font-medium text-slate-300">
                Altura de montaje útil h (m)
              </label>
              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                {input.mountingHeight.toFixed(2)} m
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                id="calc-mounting"
                type="range"
                min={1.0}
                max={12.0}
                step={0.1}
                value={input.mountingHeight}
                onChange={(e) =>
                  onChangeInput({ ...input, mountingHeight: Number(e.target.value) })
                }
                className="flex-1 accent-amber-500"
              />
              <input
                type="number"
                min={0.8}
                max={18}
                step={0.1}
                aria-label="Altura de montaje en metros"
                value={input.mountingHeight}
                onChange={(e) =>
                  onChangeInput({ ...input, mountingHeight: Number(e.target.value) || 1.8 })
                }
                className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-right font-mono text-xs text-white tabular-nums"
              />
            </div>
          </div>

          {/* Editable Photometric Fields: Lux requerido, Factor Fm, Flujo lm */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="space-y-1">
              <label htmlFor="calc-lux" className="block text-[11px] font-medium text-slate-300">
                Lux requerido (lx)
              </label>
              <input
                id="calc-lux"
                type="number"
                min={5}
                max={2000}
                step={5}
                value={input.requiredLux}
                onChange={(e) =>
                  onChangeInput({
                    ...input,
                    roomType: 'personalizado',
                    requiredLux: Number(e.target.value) || 50,
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="calc-fm" className="block text-[11px] font-medium text-slate-300">
                Factor Mant. (Fm)
              </label>
              <input
                id="calc-fm"
                type="number"
                min={0.4}
                max={0.95}
                step={0.05}
                value={input.maintenanceFactor}
                onChange={(e) =>
                  onChangeInput({
                    ...input,
                    maintenanceFactor: Number(e.target.value) || 0.8,
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="calc-lumens" className="block text-[11px] font-medium text-slate-300">
                Flujo / lum. (lm)
              </label>
              <input
                id="calc-lumens"
                type="number"
                min={200}
                max={50000}
                step={100}
                value={input.lumensPerUnit}
                onChange={(e) =>
                  onChangeInput({
                    ...input,
                    lumensPerUnit: Number(e.target.value) || 1000,
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Engineering Formulas & Intermediate Factors */}
          <div className="border-t border-slate-800 pt-3.5 space-y-2 text-xs">
            <div className="font-medium text-slate-200">Resultados del Método de los Lúmenes</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-slate-400 tabular-nums">
              <div>Área (S): <span className="text-white">{result.areaSqm} m²</span></div>
              <div>Altura montaje (h): <span className="text-white">{result.mountingHeight} m</span></div>
              <div>Índice local (K): <span className="text-amber-300 font-semibold">{result.roomIndexK}</span></div>
              <div>Factor Util. (Fu): <span className="text-white">{result.utilizationFactor}</span></div>
              <div>Factor Mant. (Fm): <span className="text-white">{result.maintenanceFactor}</span></div>
              <div>Flujo total (ΦT): <span className="text-amber-300 font-semibold">{result.totalLumensRequired.toLocaleString('es-PE')} lm</span></div>
            </div>
          </div>
        </section>

        {/* Right Diagram & Results (7 cols) */}
        <section className="lg:col-span-7 space-y-5">
          {/* Dynamic 2D Distribution Diagram */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Diagrama 2D de Distribución Simétrica
                </h3>
                <p className="text-xs text-slate-400">
                  Malla {result.cols} × {result.rows} · Espaciamiento: {result.spacingX} m (X) × {result.spacingY} m (Y)
                </p>
              </div>
              <div className="font-mono text-xs text-amber-400 tabular-nums">
                {result.finalCount} luminarias · {result.lumensPerUnit} lm c/u
              </div>
            </div>

            <div className="w-full rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto block"
                role="img"
                aria-label="Diagrama 2D proporcional de distribución de luminarias"
              >
                <defs>
                  <pattern id="calcGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
                  </pattern>
                  <radialGradient id="luxHalo" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.34" />
                    <stop offset="65%" stopColor="#f59e0b" stopOpacity="0.1" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width={svgW} height={svgH} fill="url(#calcGrid)" />

                <rect
                  x={originX}
                  y={originY}
                  width={drawW}
                  height={drawH}
                  fill="#0f172a"
                  stroke="#e2e8f0"
                  strokeWidth={2.5}
                />

                {Array.from({ length: result.cols }).map((_, c) => {
                  const cx = originX + (result.wallOffsetX + c * result.spacingX) * scale;
                  return (
                    <line
                      key={`vx-${c}`}
                      x1={cx}
                      y1={originY}
                      x2={cx}
                      y2={originY + drawH}
                      stroke="rgba(56, 189, 248, 0.28)"
                      strokeDasharray="4 4"
                      strokeWidth={1}
                    />
                  );
                })}
                {Array.from({ length: result.rows }).map((_, r) => {
                  const ry = originY + (result.wallOffsetY + r * result.spacingY) * scale;
                  return (
                    <line
                      key={`hy-${r}`}
                      x1={originX}
                      y1={ry}
                      x2={originX + drawW}
                      y2={ry}
                      stroke="rgba(56, 189, 248, 0.28)"
                      strokeDasharray="4 4"
                      strokeWidth={1}
                    />
                  );
                })}

                {result.positions.map((pos, idx) => {
                  const px = originX + pos.x * scale;
                  const py = originY + pos.y * scale;
                  const haloR = Math.max(20, Math.min(result.spacingX, result.spacingY) * scale * 0.6);
                  return (
                    <g key={`pt-${idx}`}>
                      <circle cx={px} cy={py} r={haloR} fill="url(#luxHalo)" />
                      {input.fixtureType === 'empotrable' || input.fixtureType === 'adosada' ? (
                        <rect
                          x={px - 6}
                          y={py - 6}
                          width={12}
                          height={12}
                          rx={input.fixtureType === 'adosada' ? 6 : 2}
                          fill="#f59e0b"
                          stroke="#fffbeb"
                          strokeWidth={1.5}
                        />
                      ) : (
                        <circle
                          cx={px}
                          cy={py}
                          r={6}
                          fill="#38bdf8"
                          stroke="#f8fafc"
                          strokeWidth={1.5}
                        />
                      )}
                      {result.finalCount <= 32 && (
                        <text
                          x={px}
                          y={py + 17}
                          textAnchor="middle"
                          fill="#cbd5e1"
                          fontSize="9.5"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          L{idx + 1}
                        </text>
                      )}
                    </g>
                  );
                })}

                <line x1={originX} y1={originY - 18} x2={originX + drawW} y2={originY - 18} stroke="#38bdf8" strokeWidth={1.2} />
                <line x1={originX} y1={originY - 24} x2={originX} y2={originY - 12} stroke="#38bdf8" strokeWidth={1.2} />
                <line x1={originX + drawW} y1={originY - 24} x2={originX + drawW} y2={originY - 12} stroke="#38bdf8" strokeWidth={1.2} />
                <text
                  x={originX + drawW / 2}
                  y={originY - 25}
                  textAnchor="middle"
                  fill="#7dd3fc"
                  fontSize="12"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  Ancho: {result.input.width.toFixed(1)} m (dx = {result.spacingX} m | borde = {result.wallOffsetX} m)
                </text>

                <line x1={originX - 18} y1={originY} x2={originX - 18} y2={originY + drawH} stroke="#38bdf8" strokeWidth={1.2} />
                <line x1={originX - 24} y1={originY} x2={originX - 12} y2={originY} stroke="#38bdf8" strokeWidth={1.2} />
                <line x1={originX - 24} y1={originY + drawH} x2={originX - 12} y2={originY + drawH} stroke="#38bdf8" strokeWidth={1.2} />
                <text
                  x={originX - 28}
                  y={originY + drawH / 2}
                  textAnchor="middle"
                  fill="#7dd3fc"
                  fontSize="12"
                  fontFamily="IBM Plex Mono, monospace"
                  transform={`rotate(-90 ${originX - 28} ${originY + drawH / 2})`}
                >
                  Largo: {result.input.length.toFixed(1)} m (dy = {result.spacingY} m)
                </text>
              </svg>
            </div>
          </div>

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
              <div className="text-xs text-slate-400">Luminarias Exactas</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {result.finalCount} und.
              </div>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                Teórico: {result.theoreticalCount}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
              <div className="text-xs text-slate-400">Iluminancia Lograda</div>
              <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {result.achievedLux} lx
              </div>
              <div className="text-[11px] text-emerald-400 font-mono tabular-nums">
                Objetivo: {result.requiredLux} lx
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
              <div className="text-xs text-slate-400">Carga Eléctrica</div>
              <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {result.totalWatts} W
              </div>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                {result.powerDensity} W/m² (Lím. {result.maxWattsPerSqm})
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
              <div className="text-xs text-slate-400">Costo Referencial</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                S/ {result.estimatedCostSoles}
              </div>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                ITM {result.recommendedBreakerAmps}A · {result.wireGaugeMm2.split(' ')[2]}mm²
              </div>
            </div>
          </div>

          {/* Normative Verification Banner */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              {result.compliantLux && result.compliantEfficiency ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-0.5">
                <div className="font-semibold text-white">{result.normArticle}</div>
                <div className="text-slate-300">
                  {result.compliantLux
                    ? `Cumple nivel de iluminancia (${result.achievedLux} lx ≥ ${result.requiredLux} lx). `
                    : `Por debajo del objetivo (${result.achievedLux} lx < ${result.requiredLux} lx). `}
                  {result.compliantEfficiency
                    ? `Eficiencia energética aprobada (${result.powerDensity} W/m² ≤ ${result.maxWattsPerSqm} W/m²).`
                    : `Densidad de potencia elevada (${result.powerDensity} W/m² > ${result.maxWattsPerSqm} W/m²).`}
                </div>
              </div>
            </div>
            <div className="font-mono text-xs text-slate-300 tabular-nums">
              Cable CNE: {result.wireGaugeMm2}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
