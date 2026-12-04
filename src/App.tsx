import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  FileText,
  Flame,
  Gauge,
  Home,
  Lightbulb,
  Moon,
  RotateCcw,
  ScanEye,
  Sun,
  Sunrise,
  ZoomIn,
  ZoomOut,
  Cpu,
} from 'lucide-react';
import { BuildingSpec, EV_STATION_SPEC, LUMINAIRES, LuminaireSpec } from './data/lightingData';
import { calculateLumenMethod, LumenCalcInput } from './utils/lumenCalculator';
import { exportNeighborhoodPdf } from './utils/pdfExporter';
import { detectLowEndDevice } from './utils/gpuProfiler';
import { downloadOfflineHtmlApp } from './utils/offlineDownloader';
import { MainMenu } from './components/MainMenu';
import {
  EquipmentType,
  NavInputState,
  Neighborhood3D,
  TimeOfDay,
  WorldCameraMode,
} from './components/Neighborhood3D';
import { LuminaireInspector } from './components/LuminaireInspector';
import { EquipmentInspector } from './components/EquipmentInspector';
import { BuildingInspector } from './components/BuildingInspector';
import { LumenCalculator } from './components/LumenCalculator';
import { ElectricalSchematic2D } from './components/ElectricalSchematic2D';
import { WorldTelemetryHud } from './components/WorldTelemetryHud';
import { OfflineIndicator } from './components/PWAControls';

type AppScreen = 'menu' | 'world' | 'calculator' | 'schematic';

const INITIAL_LUMINAIRE_STATES: Record<string, boolean> = Object.fromEntries(
  LUMINAIRES.map((l) => [l.id, true])
);

export default function App({ isOfflinePackage = false }: { isOfflinePackage?: boolean }) {
  const gpuProfile = useMemo(() => detectLowEndDevice(), []);
  const offlineEnv =
    isOfflinePackage || (typeof window !== 'undefined' && window.location.protocol === 'file:');

  const [screen, setScreen] = useState<AppScreen>('menu');
  const [cameraMode, setCameraMode] = useState<WorldCameraMode>('explore');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('night');
  const [fluidMode, setFluidMode] = useState<boolean>(() => gpuProfile.isLowEnd);
  const [downloadingOffline, setDownloadingOffline] = useState(false);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const [luminaireStates, setLuminaireStates] = useState<Record<string, boolean>>(
    INITIAL_LUMINAIRE_STATES
  );
  const [generatorOn, setGeneratorOn] = useState(true);
  const [evChargingOn, setEvChargingOn] = useState(true);
  const [evSoc, setEvSoc] = useState(64.0);
  const [evSessionKwh, setEvSessionKwh] = useState(0.0);
  const [selectedLuminaire, setSelectedLuminaire] = useState<LuminaireSpec | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentType | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingSpec | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showLuxHeatmap, setShowLuxHeatmap] = useState(false);
  const [showPowerMeter, setShowPowerMeter] = useState(false);
  const [focusTargetRequest, setFocusTargetRequest] = useState<{ id: string; seq: number } | null>(
    null
  );
  const [resetCameraSeq, setResetCameraSeq] = useState(0);

  const handleDownloadOffline = async () => {
    if (downloadingOffline) return;
    setOfflineError(null);
    setDownloadingOffline(true);
    const res = await downloadOfflineHtmlApp();
    setDownloadingOffline(false);
    if (!res.ok) {
      setOfflineError(res.error ?? 'Error al descargar paquete offline.');
    }
  };

  useEffect(() => {
    if (!evChargingOn) return;
    const timer = window.setInterval(() => {
      setEvSoc((prev) => (prev >= 100 ? 100 : Math.min(100, prev + 0.08)));
      setEvSessionKwh((prev) => prev + EV_STATION_SPEC.fastDcKw / 3600);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [evChargingOn]);

  const [calcInput, setCalcInput] = useState<LumenCalcInput>({
    width: 4.5,
    length: 5.5,
    mountingHeight: 1.9,
    requiredLux: 200,
    maintenanceFactor: 0.8,
    lumensPerUnit: 1800,
    roomType: 'sala',
    fixtureType: 'empotrable',
  });

  const calcResult = useMemo(() => calculateLumenMethod(calcInput), [calcInput]);

  const navInputRef = useRef<NavInputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    zoomIn: false,
    zoomOut: false,
  });

  const activeCount = useMemo(
    () => Object.values(luminaireStates).filter(Boolean).length,
    [luminaireStates]
  );
  const allOn = activeCount === LUMINAIRES.length;

  const toggleAllLights = () => {
    const nextVal = activeCount === 0;
    setLuminaireStates(Object.fromEntries(LUMINAIRES.map((l) => [l.id, nextVal])));
    setEvChargingOn(nextVal);
  };

  const toggleSingleLight = (id: string) => {
    setLuminaireStates((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  const handleEnterExplore = () => {
    setCameraMode('explore');
    setScreen('world');
  };

  const handleEnterScan = () => {
    setCameraMode('scan');
    setScreen('world');
  };

  const bindNavButton = (key: keyof NavInputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      navInputRef.current[key] = true;
    },
    onPointerUp: () => {
      navInputRef.current[key] = false;
    },
    onPointerLeave: () => {
      navInputRef.current[key] = false;
    },
    onPointerCancel: () => {
      navInputRef.current[key] = false;
    },
  });

  if (screen === 'menu') {
    return (
      <MainMenu
        onEnterExplore={handleEnterExplore}
        onEnterScan={handleEnterScan}
        onOpenCalculator={() => setScreen('calculator')}
        onOpenSchematic={() => setScreen('schematic')}
        fluidMode={fluidMode}
        onToggleFluidMode={() => setFluidMode((v) => !v)}
        gpuReason={gpuProfile.reason}
        isOfflinePackage={offlineEnv}
        downloadingOffline={downloadingOffline}
        offlineError={offlineError}
        onDownloadOffline={handleDownloadOffline}
      />
    );
  }

  if (screen === 'calculator' || screen === 'schematic') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        {/* Top Bar Contract (hidden in print) */}
        <header className="no-print sticky top-0 z-20 border-b border-slate-800 bg-slate-950/95 px-4 sm:px-6 py-3 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setScreen('menu')}
            className="inline-flex items-center gap-2 font-display text-base font-bold text-white hover:text-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Presentación de planos eléctricos</span>
          </button>

          <nav className="flex items-center gap-4 text-xs sm:text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => setScreen('world')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Mundo 3D
            </button>
            <button
              type="button"
              onClick={() => setScreen('calculator')}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                screen === 'calculator' ? 'text-amber-400 font-semibold' : 'hover:text-white'
              }`}
            >
              Calculadora
            </button>
            <button
              type="button"
              onClick={() => setScreen('schematic')}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                screen === 'schematic' ? 'text-amber-400 font-semibold' : 'hover:text-white'
              }`}
            >
              Esquema CNE / PDF
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setScreen('world')}
            className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            Ir al Barrio 3D
          </button>
        </header>

        <main className="flex-1">
          {screen === 'calculator' ? (
            <LumenCalculator
              input={calcInput}
              result={calcResult}
              onChangeInput={setCalcInput}
              onOpenSchematic={() => setScreen('schematic')}
              onExportPdf={() => exportNeighborhoodPdf(null, null, calcResult)}
            />
          ) : (
            <ElectricalSchematic2D calcResult={calcResult} luminaireStates={luminaireStates} />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 select-none">
      <Neighborhood3D
        cameraMode={cameraMode}
        timeOfDay={timeOfDay}
        luminaireStates={luminaireStates}
        generatorOn={generatorOn}
        evChargingOn={evChargingOn}
        showLuxHeatmap={showLuxHeatmap}
        fluidMode={fluidMode}
        selectedLuminaireId={selectedLuminaire?.id ?? null}
        selectedEquipment={selectedEquipment}
        selectedBuildingId={selectedBuilding?.id ?? null}
        onSelectLuminaire={(lum) => setSelectedLuminaire(lum)}
        onSelectEquipment={(eq) => setSelectedEquipment(eq)}
        onSelectBuilding={(bld) => setSelectedBuilding(bld)}
        navInputRef={navInputRef}
        focusTargetRequest={focusTargetRequest}
        resetCameraSeq={resetCameraSeq}
      />

      <WorldTelemetryHud
        showLuxHeatmap={showLuxHeatmap}
        showPowerMeter={showPowerMeter}
        luminaireStates={luminaireStates}
        generatorOn={generatorOn}
        evChargingOn={evChargingOn}
        evSoc={evSoc}
        evSessionKwh={evSessionKwh}
        onCloseHeatmap={() => setShowLuxHeatmap(false)}
        onClosePowerMeter={() => setShowPowerMeter(false)}
      />

      <header className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/92 p-1.5 shadow-lg">
          <button
            type="button"
            onClick={() => setScreen('menu')}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Menú</span>
          </button>

          <div className="h-4 w-px bg-slate-800" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setCameraMode('explore')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              cameraMode === 'explore'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Explorar</span>
          </button>

          <button
            type="button"
            onClick={() => setCameraMode('scan')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              cameraMode === 'scan'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <ScanEye className="h-3.5 w-3.5" />
            <span>Escanear</span>
          </button>

          <div className="h-4 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setScreen('calculator')}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Calculator className="h-3.5 w-3.5 text-emerald-400" />
            <span>Calculadora</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('schematic')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5 text-amber-400" />
            <span>Ver Esquema / Exportar PDF</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={fluidMode}
            onClick={() => setFluidMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              fluidMode
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>Modo Fluido: {fluidMode ? 'Activado' : 'Desactivado'}</span>
          </button>

          <OfflineIndicator isOfflinePackage={offlineEnv} />
        </div>

        <div className="pointer-events-auto hidden xl:flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2 text-xs text-slate-300">
          <span>
            {cameraMode === 'explore'
              ? 'Arrastra para mirar · WASD / Flechas para mover · Rueda para zoom · Clic en foco, equipo o vivienda'
              : 'Arrastra para rotar · Rueda / Pellizco para zoom · Clic en luminaria, equipo o vivienda'}
          </span>
        </div>
      </header>

      {selectedLuminaire && (
        <div className="pointer-events-auto fixed top-16 right-3 z-30 w-[calc(100vw-24px)] sm:w-auto">
          <LuminaireInspector
            luminaire={selectedLuminaire}
            isOn={luminaireStates[selectedLuminaire.id] ?? true}
            powerCutByGenerator={selectedLuminaire.houseId === 'leyder' && !generatorOn}
            onToggle={toggleSingleLight}
            onFocus={(id) =>
              setFocusTargetRequest((prev) => ({ id, seq: (prev?.seq ?? 0) + 1 }))
            }
            onClose={() => setSelectedLuminaire(null)}
          />
        </div>
      )}

      {selectedEquipment && (
        <div className="pointer-events-auto fixed top-16 right-3 z-30 w-[calc(100vw-24px)] sm:w-auto">
          <EquipmentInspector
            equipment={selectedEquipment}
            generatorOn={generatorOn}
            onToggleGenerator={() => setGeneratorOn((v) => !v)}
            evChargingOn={evChargingOn}
            evSoc={evSoc}
            evSessionKwh={evSessionKwh}
            onToggleEvCharging={() => setEvChargingOn((v) => !v)}
            onClose={() => setSelectedEquipment(null)}
          />
        </div>
      )}

      {selectedBuilding && (
        <div className="pointer-events-auto fixed top-16 right-3 z-30 w-[calc(100vw-24px)] sm:w-auto">
          <BuildingInspector
            building={selectedBuilding}
            onClose={() => setSelectedBuilding(null)}
          />
        </div>
      )}

      <div className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/92 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Mostrar controles</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Ocultar controles</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-slate-700/80 bg-slate-950/92 px-3.5 py-2.5 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowLuxHeatmap((v) => !v)}
              aria-pressed={showLuxHeatmap}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                showLuxHeatmap
                  ? 'bg-orange-500 text-slate-950 hover:bg-orange-400'
                  : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>Mapa Lux</span>
            </button>

            <div className="flex items-center rounded-lg border border-slate-800 bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => setTimeOfDay('day')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  timeOfDay === 'day'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Día</span>
              </button>
              <button
                type="button"
                onClick={() => setTimeOfDay('sunset')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  timeOfDay === 'sunset'
                    ? 'bg-orange-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sunrise className="h-3.5 w-3.5" />
                <span>Atardecer</span>
              </button>
              <button
                type="button"
                onClick={() => setTimeOfDay('night')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  timeOfDay === 'night'
                    ? 'bg-indigo-500 text-white font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Noche</span>
              </button>
            </div>

            <button
              type="button"
              onClick={toggleAllLights}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                allOn || activeCount > 0
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>
                {activeCount > 0
                  ? `Apagar Todo (${activeCount}/${LUMINAIRES.length})`
                  : `Prender Todo (0/${LUMINAIRES.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowPowerMeter((v) => !v)}
              aria-pressed={showPowerMeter}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                showPowerMeter
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>Medidor kW</span>
            </button>

            <div className="h-6 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Mover izquierda"
                {...bindNavButton('left')}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 active:bg-amber-500 active:text-slate-950 hover:bg-slate-800 transition-colors touch-none"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Avanzar o subir"
                {...bindNavButton('forward')}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 active:bg-amber-500 active:text-slate-950 hover:bg-slate-800 transition-colors touch-none"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Retroceder o bajar"
                {...bindNavButton('backward')}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 active:bg-amber-500 active:text-slate-950 hover:bg-slate-800 transition-colors touch-none"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Mover derecha"
                {...bindNavButton('right')}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 active:bg-amber-500 active:text-slate-950 hover:bg-slate-800 transition-colors touch-none"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="h-6 w-px bg-slate-800 mx-0.5" aria-hidden="true" />

              <button
                type="button"
                aria-label="Acercar zoom"
                {...bindNavButton('zoomIn')}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 active:bg-sky-500 active:text-slate-950 hover:bg-slate-800 transition-colors touch-none"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Alejar zoom"
                {...bindNavButton('zoomOut')}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 active:bg-sky-500 active:text-slate-950 hover:bg-slate-800 transition-colors touch-none"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Restablecer vista"
                onClick={() => setResetCameraSeq((s) => s + 1)}
                title="Restablecer cámara"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
