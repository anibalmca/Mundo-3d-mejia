import React from 'react';
import { Power, ShieldCheck, X, Zap, RadioTower, Wind, Cpu } from 'lucide-react';
import {
  GENERATOR_SPEC,
  HV_TOWER_SPEC,
  SUBSTATION_SPEC,
  WIND_TURBINES,
} from '../data/lightingData';
import { EquipmentType } from './Neighborhood3D';

interface EquipmentInspectorProps {
  equipment: EquipmentType;
  generatorOn: boolean;
  onToggleGenerator: () => void;
  onClose: () => void;
}

export const EquipmentInspector: React.FC<EquipmentInspectorProps> = ({
  equipment,
  generatorOn,
  onToggleGenerator,
  onClose,
}) => {
  if (equipment === 'generator') {
    return (
      <aside
        aria-label="Ficha técnica del grupo electrógeno"
        className="w-full max-w-md rounded-xl border border-amber-500/40 bg-slate-950/95 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-amber-400 font-mono tabular-nums">
              <span>{GENERATOR_SPEC.code}</span>
              <span aria-hidden="true">·</span>
              <span>{GENERATOR_SPEC.model}</span>
              <span aria-hidden="true">·</span>
              <span>Casa de LEYDER</span>
            </div>
            <h3 className="mt-1 text-base font-semibold text-white leading-snug">
              {GENERATOR_SPEC.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Alimentación autónoma directa con acometida cableada hacia la vivienda de Leyder
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha del grupo electrógeno"
            className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          <button
            type="button"
            onClick={onToggleGenerator}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
              generatorOn
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-rose-600 text-white hover:bg-rose-500'
            }`}
          >
            <Power className="h-4 w-4" />
            <span>
              {generatorOn
                ? 'Grupo Electrógeno ENCENDIDO (Apagar suministro)'
                : 'Grupo Electrógeno APAGADO (Encender suministro)'}
            </span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Tensión de Salida</div>
              <div className="mt-0.5 font-mono font-semibold text-amber-300">
                {GENERATOR_SPEC.voltage}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Frecuencia Nominal</div>
              <div className="mt-0.5 font-mono font-semibold text-white">
                {GENERATOR_SPEC.frequency}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Velocidad de Giro</div>
              <div className="mt-0.5 font-mono font-semibold text-sky-300">
                {GENERATOR_SPEC.rpm}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Potencia Prime / Precio</div>
              <div className="mt-0.5 font-mono font-semibold text-emerald-400">
                {GENERATOR_SPEC.primePower} · S/ {GENERATOR_SPEC.priceSoles.toLocaleString('es-PE')}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-amber-300">
              <Zap className="h-3.5 w-3.5" />
              <span>Tipo de Motor y Generador (Alternador)</span>
            </div>
            <p className="text-slate-300 leading-relaxed">{GENERATOR_SPEC.engineType}</p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-emerald-400">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Función de Suministro a Casa de LEYDER</span>
            </div>
            <p className="text-slate-300 leading-relaxed">{GENERATOR_SPEC.functionDesc}</p>
            <p className="text-[11px] text-slate-400 font-mono">{GENERATOR_SPEC.normRef}</p>
          </div>
        </div>
      </aside>
    );
  }

  if (equipment === 'wind-turbine-1' || equipment === 'wind-turbine-2') {
    const turbine = WIND_TURBINES.find((t) => t.id === equipment) ?? WIND_TURBINES[0];
    return (
      <aside
        aria-label="Ficha técnica del aerogenerador eólico"
        className="w-full max-w-md rounded-xl border border-emerald-500/40 bg-slate-950/95 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-mono tabular-nums">
              <span>{turbine.code}</span>
              <span aria-hidden="true">·</span>
              <span>{turbine.model}</span>
              <span aria-hidden="true">·</span>
              <span>Parque Eólico</span>
            </div>
            <h3 className="mt-1 text-base font-semibold text-white leading-snug">
              {turbine.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Generación eólica renovable conectada mediante línea aérea hacia Subestación SE-01
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha del aerogenerador"
            className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Potencia Nominal</div>
              <div className="mt-0.5 font-mono font-semibold text-emerald-300">
                {turbine.ratedPower}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Frecuencia Perú</div>
              <div className="mt-0.5 font-mono font-semibold text-white">
                {turbine.frequency}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5 sm:col-span-2">
              <div className="text-slate-400">Tensión de Generación y Transformación</div>
              <div className="mt-0.5 font-mono font-semibold text-sky-300">
                {turbine.generationVoltage}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Velocidad del Viento</div>
              <div className="mt-0.5 font-mono font-semibold text-amber-300">
                {turbine.windSpeed}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Altura Buje / Diám. Rotor</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-100 tabular-nums">
                {turbine.hubHeightM.toFixed(1)} m / Ø {turbine.rotorDiameterM.toFixed(1)} m
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-medium text-emerald-400">
              <Wind className="h-4 w-4 shrink-0" />
              <span>Función en el Sistema Eléctrico del Barrio</span>
            </div>
            <p className="text-slate-300 leading-relaxed">{turbine.description}</p>
            <p className="text-[11px] text-slate-400 font-mono">{turbine.normRef}</p>
          </div>
        </div>
      </aside>
    );
  }

  if (equipment === 'substation') {
    return (
      <aside
        aria-label="Ficha técnica de la subestación eléctrica"
        className="w-full max-w-md rounded-xl border border-amber-400/45 bg-slate-950/95 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-amber-400 font-mono tabular-nums">
              <span>{SUBSTATION_SPEC.code}</span>
              <span aria-hidden="true">·</span>
              <span>Patio de Llaves AT/MT</span>
              <span aria-hidden="true">·</span>
              <span>{SUBSTATION_SPEC.areaSqm.toFixed(0)} m²</span>
            </div>
            <h3 className="mt-1 text-base font-semibold text-white leading-snug">
              {SUBSTATION_SPEC.name}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Transformación, maniobra en SF6 y distribución del Parque Eólico hacia el barrio
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha de la subestación eléctrica"
            className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5 sm:col-span-2">
              <div className="text-slate-400">Niveles de Transformación</div>
              <div className="mt-0.5 font-mono font-semibold text-amber-300">
                {SUBSTATION_SPEC.voltageLevels}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Potencia Instalada</div>
              <div className="mt-0.5 font-mono font-semibold text-emerald-300">
                {SUBSTATION_SPEC.installedCapacity}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="text-slate-400">Dimensiones del Patio</div>
              <div className="mt-0.5 font-mono font-semibold text-sky-300">
                {SUBSTATION_SPEC.dimensionsM}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-medium text-sky-300">
              <Zap className="h-3.5 w-3.5 shrink-0" />
              <span>Equipos de Maniobra y Protección</span>
            </div>
            <p className="text-slate-200 leading-relaxed">{SUBSTATION_SPEC.switchgearAndProtection}</p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-medium text-amber-300">
              <Cpu className="h-3.5 w-3.5 shrink-0" />
              <span>Sala de Control e Iluminación Interna</span>
            </div>
            <p className="text-slate-200 leading-relaxed">{SUBSTATION_SPEC.controlAndLighting}</p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 font-medium text-emerald-400">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Función de Suministro y Descripción Técnica</span>
            </div>
            <p className="text-slate-300 leading-relaxed">{SUBSTATION_SPEC.description}</p>
            <p className="text-[11px] text-slate-400 font-mono">{SUBSTATION_SPEC.normRef}</p>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Ficha técnica de torre de alta tensión"
      className="w-full max-w-md rounded-xl border border-sky-500/40 bg-slate-950/95 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-sky-400 font-mono tabular-nums">
            <span>{HV_TOWER_SPEC.code}</span>
            <span aria-hidden="true">·</span>
            <span>Línea de Transmisión SEIN</span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-white leading-snug">
            {HV_TOWER_SPEC.name}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Infraestructura aérea de alta tensión con aisladores y catenarias
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar ficha de torre de alta tensión"
          className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="overflow-y-auto px-5 py-4 space-y-3 text-xs">
        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 space-y-1">
          <div className="text-slate-400">Nivel de Tensión (SEIN Perú)</div>
          <div className="font-mono font-semibold text-sky-300">{HV_TOWER_SPEC.voltageLevel}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 space-y-1">
          <div className="text-slate-400">Estructura Metálica</div>
          <div className="text-slate-200">{HV_TOWER_SPEC.structureType}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 space-y-1">
          <div className="text-slate-400">Aisladores y Conductores</div>
          <div className="text-slate-200">{HV_TOWER_SPEC.insulators}</div>
          <div className="text-slate-300 pt-1">{HV_TOWER_SPEC.conductors}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 font-medium text-emerald-400">
            <RadioTower className="h-4 w-4 shrink-0" />
            <span>Descripción y Normativa Peruana</span>
          </div>
          <p className="text-slate-300 leading-relaxed">{HV_TOWER_SPEC.description}</p>
          <p className="text-[11px] text-slate-400 font-mono">{HV_TOWER_SPEC.normRef}</p>
        </div>
      </div>
    </aside>
  );
};
