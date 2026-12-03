import React from 'react';
import { Lightbulb, Power, Crosshair, X, ShieldCheck } from 'lucide-react';
import { LuminaireSpec } from '../data/lightingData';

interface LuminaireInspectorProps {
  luminaire: LuminaireSpec;
  isOn: boolean;
  powerCutByGenerator?: boolean;
  onToggle: (id: string) => void;
  onFocus: (id: string) => void;
  onClose: () => void;
}

export const LuminaireInspector: React.FC<LuminaireInspectorProps> = ({
  luminaire,
  isOn,
  powerCutByGenerator = false,
  onToggle,
  onFocus,
  onClose,
}) => {
  const efficacy = Math.round(luminaire.lumens / luminaire.watts);

  return (
    <aside
      aria-label="Ficha técnica de luminaria"
      className="w-full max-w-md rounded-xl border border-slate-700/80 bg-slate-950/95 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-amber-400 font-mono tabular-nums">
            <span>{luminaire.code}</span>
            <span aria-hidden="true">·</span>
            <span>{luminaire.model}</span>
            <span aria-hidden="true">·</span>
            <span>{luminaire.circuitId}</span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-white leading-snug">
            {luminaire.name}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            {luminaire.type} · {luminaire.houseLabel} ({luminaire.roomLabel})
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar ficha técnica"
          className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Technical Content */}
      <div className="overflow-y-auto px-5 py-4 space-y-4">
        {powerCutByGenerator && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/70 px-3 py-2 text-xs text-rose-200">
            Sin energía: el Grupo Electrógeno GE-01 está apagado. Enciéndelo haciendo clic en el generador junto a la casa de Leyder.
          </div>
        )}

        {/* Individual Power & Focus Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggle(luminaire.id)}
            className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
              isOn
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Power className="h-4 w-4" />
            <span>{isOn ? 'Apagar Luminaria' : 'Encender Luminaria'}</span>
          </button>
          <button
            type="button"
            onClick={() => onFocus(luminaire.id)}
            title="Acercar cámara"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Crosshair className="h-4 w-4 text-sky-400" />
            <span>Enfocar</span>
          </button>
        </div>

        {/* Photometric & Electrical Parameters */}
        <div>
          <div className="text-[11px] font-medium text-slate-400 mb-2">
            Parámetros Fotométricos y Eléctricos
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Potencia / Eficacia</div>
              <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                {luminaire.watts} W · {efficacy} lm/W
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Flujo Luminoso</div>
              <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                {luminaire.lumens.toLocaleString('es-PE')} lm
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Temperatura / IRC</div>
              <div className="mt-0.5 font-mono font-semibold text-amber-300 tabular-nums">
                {luminaire.kelvin} K · IRC {luminaire.cri}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Grado Protección</div>
              <div className="mt-0.5 font-mono font-semibold text-sky-300 tabular-nums">
                {luminaire.ipIk}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Factor de Potencia</div>
              <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                FP ≥ {luminaire.powerFactor.toFixed(2)} (220V)
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Precio Referencial Perú</div>
              <div className="mt-0.5 font-mono font-semibold text-emerald-400 tabular-nums">
                S/ {luminaire.priceSoles.toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        {/* Normative Compliance (Peru) */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Cumplimiento Normativo (Perú)</span>
            </span>
            <span className="font-mono text-xs font-semibold text-white tabular-nums">
              {luminaire.achievedLux} lx logrados
            </span>
          </div>
          <div className="text-xs text-white font-medium leading-snug">
            {luminaire.normBody}
          </div>
          <div className="text-xs text-slate-300">
            Nivel recomendado: <span className="font-mono font-semibold text-amber-300">{luminaire.requiredLux}</span>
          </div>
          <div className="text-[11px] text-slate-400 leading-relaxed">
            {luminaire.normRef}
          </div>
        </div>

        {/* Detailed Engineering Description */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
            <span>Descripción Técnica y Aplicación</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed text-pretty">
            {luminaire.description}
          </p>
        </div>

        {/* Electrical Wiring Reference */}
        <div className="border-t border-slate-800 pt-3 flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
          <span>Montaje: {luminaire.mountingHeightM.toFixed(2)} m</span>
          <span>Cto: {luminaire.circuitId} · Mando: {luminaire.switchLabel} ({luminaire.switchType})</span>
        </div>
      </div>
    </aside>
  );
};
