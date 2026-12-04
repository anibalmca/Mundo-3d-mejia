import React from 'react';
import { Building2, Layers, Lightbulb, Ruler, ShieldCheck, X, Zap } from 'lucide-react';
import { BuildingSpec } from '../data/lightingData';

interface BuildingInspectorProps {
  building: BuildingSpec;
  onClose: () => void;
}

export const BuildingInspector: React.FC<BuildingInspectorProps> = ({ building, onClose }) => {
  return (
    <aside
      aria-label="Ficha técnica de edificación"
      className="w-full max-w-md rounded-xl border border-sky-500/40 bg-slate-950/95 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-sky-400 font-mono tabular-nums">
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            <span>{building.widthM.toFixed(2)} m × {building.lengthM.toFixed(2)} m</span>
            <span aria-hidden="true">·</span>
            <span>{building.areaSqm.toFixed(2)} m²</span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-white leading-snug">
            {building.name}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">{building.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar ficha de edificación"
          className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="overflow-y-auto px-5 py-4 space-y-3 text-xs">
        {/* Dimensions Grid */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Ruler className="h-3.5 w-3.5 text-sky-400" />
              <span>Dimensiones Planta</span>
            </div>
            <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
              {building.widthM.toFixed(2)} m × {building.lengthM.toFixed(2)} m
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Layers className="h-3.5 w-3.5 text-sky-400" />
              <span>Área / Alturas</span>
            </div>
            <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
              {building.areaSqm.toFixed(2)} m² · H: {building.wallHeightM.toFixed(2)} m
              {building.ridgeHeightM ? ` (Cumbrera ${building.ridgeHeightM.toFixed(2)} m)` : ''}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              <span>Potencia Instalada</span>
            </div>
            <div className="mt-0.5 font-mono font-semibold text-amber-300 tabular-nums">
              {building.installedPowerW} W Total
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              <span>Tensión / Sistema</span>
            </div>
            <div className="mt-0.5 font-mono font-semibold text-emerald-300">
              220 V ~ 60 Hz
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-1">
          <div className="font-medium text-slate-200">Ambientes y Distribución</div>
          <p className="text-slate-300 leading-relaxed">{building.roomsSummary}</p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-1">
          <div className="flex items-center gap-1.5 font-medium text-amber-300">
            <Lightbulb className="h-3.5 w-3.5 shrink-0" />
            <span>Sistema de Iluminación y Alimentación</span>
          </div>
          <p className="text-slate-300 leading-relaxed">{building.lightingSystem}</p>
          <p className="text-[11px] font-mono text-sky-300 pt-0.5">{building.voltageSystem}</p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 font-medium text-emerald-400">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Iluminancia y Normativa Peruana</span>
          </div>
          <p className="text-slate-200 leading-relaxed">{building.luxNormative}</p>
          <p className="text-[11px] font-mono text-slate-400">{building.normRef}</p>
        </div>
      </div>
    </aside>
  );
};
