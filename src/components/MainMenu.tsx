import React from 'react';
import {
  Compass,
  ScanEye,
  Calculator,
  ArrowRight,
  Zap,
  Sun,
  FileSpreadsheet,
  ExternalLink,
  Download,
  Cpu,
} from 'lucide-react';
import { LUMINAIRES } from '../data/lightingData';
import { OfflineIndicator, PWAInstallButton } from './PWAControls';

interface MainMenuProps {
  onEnterExplore: () => void;
  onEnterScan: () => void;
  onOpenCalculator: () => void;
  onOpenSchematic: () => void;
  fluidMode: boolean;
  onToggleFluidMode: () => void;
  gpuReason?: string;
  isOfflinePackage?: boolean;
  downloadingOffline?: boolean;
  offlineError?: string | null;
  onDownloadOffline: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  onEnterExplore,
  onEnterScan,
  onOpenCalculator,
  onOpenSchematic,
  fluidMode,
  onToggleFluidMode,
  gpuReason,
  isOfflinePackage = false,
  downloadingOffline = false,
  offlineError = null,
  onDownloadOffline,
}) => {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-slate-950 text-slate-100 flex flex-col justify-between">
      {/* Subtle architectural CAD blueprint background grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56, 189, 248, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.16) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-sky-950/35 via-slate-950/85 to-slate-950"
      />

      {/* Top Bar Contract (3 zones) */}
      <header className="relative z-10 mx-auto w-full max-w-6xl px-6 py-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Presentación de planos eléctricos
        </span>
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={onEnterExplore}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Exploración 3D
          </button>
          <button
            type="button"
            onClick={onEnterScan}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Inspección Orbital
          </button>
          <button
            type="button"
            onClick={onOpenCalculator}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Método de Lúmenes
          </button>
          <button
            type="button"
            onClick={onOpenSchematic}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Plano Eléctrico CNE
          </button>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <OfflineIndicator isOfflinePackage={isOfflinePackage} />
          {!isOfflinePackage && <PWAInstallButton compact />}
          {!isOfflinePackage && (
            <button
              type="button"
              onClick={onDownloadOffline}
              disabled={downloadingOffline}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              <span>{downloadingOffline ? 'Generando...' : 'Descargar App Offline'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSchematic}
            className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Ver Esquema PDF
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl px-6 py-10 md:py-14 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs font-mono text-amber-400 tracking-wide">
              RNE Norma EM.010 · Código Nacional de Electricidad (Utilización) · 220V / 60Hz
            </div>

            <h1
              className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]"
              style={{ textWrap: 'balance' }}
            >
              Presentación de planos eléctricos
            </h1>

            <p className="max-w-2xl text-base text-slate-300 leading-relaxed">
              Entorno educativo interactivo en 3D y planos técnicos 2D para analizar niveles de iluminancia (lux), distribución de luminarias LED residenciales, alumbrado público vial y esquemas eléctricos normalizados bajo estándares peruanos.
            </p>

            {/* Three Main Buttons */}
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={onEnterExplore}
                className="group flex flex-col items-start justify-between rounded-xl bg-amber-500 p-4 text-left text-slate-950 hover:bg-amber-400 transition-colors shadow-lg"
              >
                <div className="flex w-full items-center justify-between">
                  <Compass className="h-5 w-5" />
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
                <div className="mt-4">
                  <div className="font-display text-base font-bold leading-tight">
                    Entrar al Mundo
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-900/80">
                    Exploración libre sin colisiones
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onEnterScan}
                className="group flex flex-col items-start justify-between rounded-xl border border-slate-700 bg-slate-900 p-4 text-left text-white hover:border-sky-500/60 hover:bg-slate-800/90 transition-colors"
              >
                <div className="flex w-full items-center justify-between">
                  <ScanEye className="h-5 w-5 text-sky-400" />
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                </div>
                <div className="mt-4">
                  <div className="font-display text-base font-semibold leading-tight">
                    Escanear Mundo
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    Vista panorámica orbital y zoom
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenCalculator}
                className="group flex flex-col items-start justify-between rounded-xl border border-slate-700 bg-slate-900 p-4 text-left text-white hover:border-emerald-500/60 hover:bg-slate-800/90 transition-colors"
              >
                <div className="flex w-full items-center justify-between">
                  <Calculator className="h-5 w-5 text-emerald-400" />
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                </div>
                <div className="mt-4">
                  <div className="font-display text-base font-semibold leading-tight">
                    Calculadora y Esquemas
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    Método de lúmenes y plano PDF
                  </div>
                </div>
              </button>
            </div>

            {/* Fluid Mode & Offline Bar */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/85 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Cpu className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-white">
                    Rendimiento 3D y Uso Sin Internet
                  </div>
                  <div className="text-[11px] text-slate-400 leading-snug">
                    {gpuReason
                      ? `${gpuReason}. Ajustable en vivo sin recargar.`
                      : 'Optimización automática para PC de gama baja o dispositivos móviles.'}
                  </div>
                  {offlineError && (
                    <div className="mt-1 text-[11px] text-rose-400">{offlineError}</div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={fluidMode}
                  onClick={onToggleFluidMode}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    fluidMode
                      ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <span>Modo Fluido: {fluidMode ? 'Activado' : 'Desactivado'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Technical Overview Panel */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-base font-semibold text-white">
                Alcance Técnico del Barrio 3D
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {LUMINAIRES.length} Luminarias
              </span>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Sun className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-white">3 Viviendas en Corte Arquitectónico</div>
                  <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                    Muros semitransparentes con acabado estucado, sala-comedor, dormitorio y cocina equipados. Iluminación calibrada a 100–300 lux según RNE EM.010.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Zap className="h-5 w-5 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-white">Alumbrado Público Vial LED (Norma DGE)</div>
                  <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                    4 postes pastorales con luminarias LED de 70W (9,800 lm) sobre pista asfaltada y veredas, verificables en modo Día, Atardecer y Noche.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FileSpreadsheet className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-white">Plano Cenital CNE y Exportación PDF</div>
                  <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                    Documento multipágina con carátula, plano arquitectónico 2D acotado, diagrama unifilar y memoria de cálculo descargable en PDF.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-slate-800 pt-4 text-center font-mono">
              <div>
                <div className="text-lg font-semibold text-white tabular-nums">150 lx</div>
                <div className="text-[11px] text-slate-400">Dormitorios</div>
              </div>
              <div>
                <div className="text-lg font-semibold text-white tabular-nums">200–300 lx</div>
                <div className="text-[11px] text-slate-400">Salas / Cocinas</div>
              </div>
              <div>
                <div className="text-lg font-semibold text-white tabular-nums">220 V</div>
                <div className="text-[11px] text-slate-400">Red 60 Hz Perú</div>
              </div>
            </div>
          </div>
        </div>

        {/* Otras Apps Section */}
        <section className="border-t border-slate-800/80 pt-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Otras Apps</h2>
              <p className="text-xs text-slate-400">
                Herramientas complementarias de ingeniería eléctrica e iluminación de Mejía SAC
              </p>
            </div>
          </div>

          <a
            href="https://mejiasac.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-amber-500/40 bg-slate-900/95 p-5 hover:border-amber-400 hover:bg-slate-900 transition-colors"
          >
            <div className="flex items-start sm:items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-base font-semibold text-white group-hover:text-amber-300 transition-colors">
                  Calcular Luminarias Mejía SAC
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Aplicación web especializada para cálculo rápido de luminarias, presupuestos y dimensionamiento eléctrico en línea.
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 group-hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center">
              <span>Abrir aplicación</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </div>
          </a>
        </section>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-6xl px-6 py-4 border-t border-slate-900 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <span>Mundo 3D Mejía SAC — Simulador de Iluminación y Normativa Eléctrica del Perú</span>
        <span>Compatible con mouse, teclado (WASD / Flechas) y controles táctiles</span>
      </footer>
    </div>
  );
};
