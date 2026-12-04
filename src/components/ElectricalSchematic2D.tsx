import React, { useRef, useState } from 'react';
import { Download, Printer, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import {
  CANCHA_SPEC,
  EV_STATION_SPEC,
  HOUSES,
  LUMINAIRES,
  SUBSTATION_SPEC,
  WIND_TURBINES,
} from '../data/lightingData';
import { LumenCalcResult } from '../utils/lumenCalculator';
import { exportNeighborhoodPdf } from '../utils/pdfExporter';

interface ElectricalSchematic2DProps {
  calcResult: LumenCalcResult;
  luminaireStates: Record<string, boolean>;
}

const SCALE = 6.7;
const WORLD_Z_MIN = -20.5;

function toSvgX(wx: number): number {
  return 420 + wx * SCALE;
}

function toSvgY(wz: number): number {
  return 36 + (wz - WORLD_Z_MIN) * SCALE;
}

export const ElectricalSchematic2D: React.FC<ElectricalSchematic2DProps> = ({
  calcResult,
  luminaireStates,
}) => {
  const planSvgRef = useRef<SVGSVGElement | null>(null);
  const unifilarSvgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [exporting, setExporting] = useState(false);

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      await exportNeighborhoodPdf(planSvgRef.current, unifilarSvgRef.current, calcResult);
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const renderArcConduit = (x1: number, y1: number, x2: number, y2: number, bulge = -18) => {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * bulge;
    const ny = (dx / len) * bulge;
    return `M ${x1} ${y1} Q ${mx + nx} ${my + ny} ${x2} ${y2}`;
  };

  const c1Watts = LUMINAIRES.filter((l) => l.houseId === 'casa1').reduce((s, l) => s + l.watts, 0);
  const c2Watts = LUMINAIRES.filter((l) => l.houseId === 'casa2').reduce((s, l) => s + l.watts, 0);
  const c3Watts = LUMINAIRES.filter((l) => l.houseId === 'casa3').reduce((s, l) => s + l.watts, 0);
  const leyWatts = LUMINAIRES.filter((l) => l.houseId === 'leyder').reduce((s, l) => s + l.watts, 0);
  const avLums = LUMINAIRES.filter((l) => l.houseId === 'galpon');
  const avWatts = avLums.reduce((s, l) => s + l.watts, 0);
  const apLums = LUMINAIRES.filter((l) => l.houseId === 'calle');
  const apWatts = apLums.reduce((s, l) => s + l.watts, 0);
  const canchaLums = LUMINAIRES.filter((l) => l.houseId === 'cancha');
  const canchaWatts = canchaLums.reduce((s, l) => s + l.watts, 0);
  const evLums = LUMINAIRES.filter((l) => l.houseId === 'ev');
  const evLightWatts = evLums.reduce((s, l) => s + l.watts, 0);
  const evChargerWatts = EV_STATION_SPEC.fastDcKw * 1000;
  const evTotalWatts = evChargerWatts + evLightWatts;

  const circuitSummary = [
    {
      circuit: 'C-1 (TD-1)',
      desc: 'Alumbrado Interior + Ingreso Casa 01',
      count: 4,
      watts: c1Watts,
      demandFactor: 1.0,
      maxDemandW: c1Watts,
      amps: (c1Watts / (220 * 0.92)).toFixed(2),
      itm: '2×15 A + ID 2×25A 30mA',
      cable: '2×2.5 mm² TW-80 + 1×2.5 mm² (T)',
    },
    {
      circuit: 'C-2 (TD-2)',
      desc: 'Alumbrado Interior + Ingreso Casa 02',
      count: 4,
      watts: c2Watts,
      demandFactor: 1.0,
      maxDemandW: c2Watts,
      amps: (c2Watts / (220 * 0.92)).toFixed(2),
      itm: '2×15 A + ID 2×25A 30mA',
      cable: '2×2.5 mm² TW-80 + 1×2.5 mm² (T)',
    },
    {
      circuit: 'C-3 (TD-3)',
      desc: 'Alumbrado Interior + Ingreso Casa 03',
      count: 4,
      watts: c3Watts,
      demandFactor: 1.0,
      maxDemandW: c3Watts,
      amps: (c3Watts / (220 * 0.92)).toFixed(2),
      itm: '2×15 A + ID 2×25A 30mA',
      cable: '2×2.5 mm² TW-80 + 1×2.5 mm² (T)',
    },
    {
      circuit: 'C-GEN (GE-01)',
      desc: 'Casa Techo Calamina (Incandescentes vía Grupo Electrógeno)',
      count: 2,
      watts: leyWatts,
      demandFactor: 1.0,
      maxDemandW: leyWatts,
      amps: (leyWatts / (220 * 1.0)).toFixed(2),
      itm: '2×15 A + AVR 1800 RPM',
      cable: 'Acometida 2×4.0 mm² NYY desde GE-01',
    },
    {
      circuit: 'C-AV (T-AV)',
      desc: `Galpón Avícola (${avLums.length} Focos Incandescentes Crianza 150W)`,
      count: avLums.length,
      watts: avWatts,
      demandFactor: 1.0,
      maxDemandW: avWatts,
      amps: (avWatts / (220 * 1.0)).toFixed(2),
      itm: '2×20 A + ID 2×25A 30mA',
      cable: '2×4.0 mm² NYY + T (CNE Sec. 120)',
    },
    {
      circuit: 'C-AP (Vial)',
      desc: `Alumbrado Público Vial ${apLums.length} Postes LED`,
      count: apLums.length,
      watts: apWatts,
      demandFactor: 1.0,
      maxDemandW: apWatts,
      amps: (apWatts / (220 * 0.96)).toFixed(2),
      itm: '2×20 A + Fotocelda NEMA',
      cable: '2×4.0 mm² NYY + T (Ducto HDPE)',
    },
    {
      circuit: 'C-DEP (T-CD)',
      desc: `Cancha Sintética ${CANCHA_SPEC.code} (${canchaLums.length} Reflectores LED 200W)`,
      count: canchaLums.length,
      watts: canchaWatts,
      demandFactor: 1.0,
      maxDemandW: canchaWatts,
      amps: (canchaWatts / (220 * 0.96)).toFixed(2),
      itm: '2×20 A + ID 2×25A 30mA',
      cable: '2×4.0 mm² NYY + T (CNE)',
    },
    {
      circuit: 'C-EV (T-EV)',
      desc: `Estación Carga Rápida Tesla (${EV_STATION_SPEC.fastDcKw} kW DC + ${evLums.length} LED Marquesina)`,
      count: evLums.length,
      watts: evTotalWatts,
      demandFactor: 1.0,
      maxDemandW: evTotalWatts,
      amps: (evTotalWatts / (Math.sqrt(3) * 380 * 0.96)).toFixed(2),
      itm: '3×100 A + Dif. Tipo B 30mA',
      cable: '3×16 mm² N2XOH + T (CNE Sec. 080)',
    },
  ];

  const totalInstalledW = circuitSummary.reduce((acc, c) => acc + c.watts, 0);
  const totalLightingW = totalInstalledW - evChargerWatts;
  const totalPoints = LUMINAIRES.length;
  const totalAmps = (
    totalLightingW / (220 * 0.96) +
    evTotalWatts / (Math.sqrt(3) * 380 * 0.96)
  ).toFixed(2);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-5 space-y-5">
      {/* Toolbar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Expediente Técnico Eléctrico Multipágina (CNE - Perú)
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Documento estructurado en 3 páginas: Carátula y Cargas · Plano Acotado 2D · Cuadro de Luminarias y Unifilar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-700 bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(2))))}
              aria-label="Alejar documento"
              className="rounded p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-xs text-slate-200 tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
              aria-label="Acercar documento"
              className="rounded p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Restablecer zoom"
              className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>Imprimir (3 Págs.)</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? 'Generando PDF...' : 'Descargar PDF Multipágina'}</span>
          </button>
        </div>
      </div>

      {/* Multi-page White Engineering Dossier */}
      <div className="print-only-full space-y-6 overflow-auto max-h-[78vh] rounded-xl bg-slate-900/60 p-3 sm:p-5 border border-slate-800">
        <div
          className="space-y-6"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
            width: `${100 / zoom}%`,
          }}
        >
          {/* ================= PÁGINA 1: CARÁTULA / MEMORIA DESCRIPTIVA Y CUADRO DE DEMANDA ================= */}
          <article className="print-page mx-auto w-full max-w-[1180px] bg-white text-slate-900 border border-slate-300 shadow-lg p-8 sm:p-10 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
              <div>
                <div className="font-mono text-xs font-semibold text-red-700">
                  EXPEDIENTE TÉCNICO DE INSTALACIONES ELÉCTRICAS E ILUMINACIÓN — PÁGINA 1 DE 3
                </div>
                <h3 className="mt-1 font-display text-3xl font-bold text-slate-950">
                  Presentación de planos eléctricos
                </h3>
                <p className="mt-1 text-sm text-slate-700">
                  Memoria Descriptiva, Cuadro General de Cargas y Cumplimiento Normativo (Perú)
                </p>
              </div>
              <div className="border border-slate-900 px-4 py-2.5 text-right font-mono text-xs">
                <div className="font-bold text-slate-950">LÁMINA: IE-01 / MD-01</div>
                <div>SISTEMA: 220 V ~ 60 Hz 1Φ</div>
                <div>PUESTA A TIERRA: R &lt; 25 Ω</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs leading-relaxed">
              <div className="border border-slate-300 p-4 space-y-2 bg-slate-50">
                <h4 className="font-mono font-bold text-slate-950 text-sm">
                  1. MEMORIA DESCRIPTIVA DEL PROYECTO
                </h4>
                <p>
                  El proyecto <strong>Presentación de planos eléctricos (Colaboraciones Mejía / Leyder)</strong> comprende el diseño luminotécnico y eléctrico en baja tensión (220V 1Φ / 380V 3Φ, 60Hz) de tres viviendas norte (5.20 m × 5.20 m), vivienda sur con techo a dos aguas (4.80 m × 4.80 m) respaldada por GE-01, galpón avícola (20.00 m × 20.00 m), cancha deportiva sintética ({CANCHA_SPEC.dimensionsM} = {CANCHA_SPEC.areaSqm} m², 4×200 W LED), alumbrado vial y <strong>Mini Estación de Carga Rápida Tesla EV-01 ({EV_STATION_SPEC.bayDimensionsM} = {EV_STATION_SPEC.bayAreaSqm} m², 50.0 kW DC)</strong>.
                </p>
                <p>
                  En generación y transformación, incorpora el <strong>Parque Eólico (AE-01 y AE-02, 2 × 2.0 MW · 690 V AC)</strong> conectado mediante líneas aéreas hacia la <strong>Subestación Eléctrica SE-01 (28.00 m × 29.00 m = 812.00 m², 60 / 22.9 / 10 kV · 10/12.5 MVA)</strong>, desde donde se interconecta al corredor de Alta Tensión del barrio y tableros <strong>TG, TD-1..3, T-AV, T-CD y T-EV</strong>.
                </p>
              </div>

              <div className="border border-slate-300 p-4 space-y-2 bg-slate-50">
                <h4 className="font-mono font-bold text-slate-950 text-sm">
                  2. BASE NORMATIVA APLICADA (PERÚ)
                </h4>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong>Código Nacional de Electricidad - Utilización &amp; Suministro (CNE):</strong> Circuitos derivados 2×2.5 mm² TW-80, caída de tensión ≤ 2.5%, puesta a tierra (Sec. 060) y distancias mínimas de seguridad AT/MT en subestación SE-01.
                  </li>
                  <li>
                    <strong>Reglamento Nacional de Edificaciones — Norma EM.010:</strong> Iluminancias mínimas en interiores (Dormitorios 100–150 lx, Salas 200 lx, Cocinas 200–300 lx) y densidad máxima de potencia.
                  </li>
                  <li>
                    <strong>Norma Técnica DGE/MEM Alumbrado de Vías Públicas:</strong> Iluminancia media de 10–15 lx y uniformidad ≥ 0.40 con luminarias LED viales de 70 W, más 4 reflectores LED internos exclusivos en SE-01.
                  </li>
                </ul>
              </div>
            </div>

            <div className="border border-sky-300 bg-sky-50/70 p-3 text-[11px] font-mono text-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>SISTEMA EÓLICO Y AT/MT:</strong> {WIND_TURBINES.length} Aerogeneradores (2 × 2.0 MW = 4.0 MW · 690V→22.9kV · 60Hz) → Tramo 1 Aéreo → <strong>{SUBSTATION_SPEC.code} ({SUBSTATION_SPEC.dimensionsM} = {SUBSTATION_SPEC.areaSqm} m²)</strong>
              </span>
              <span className="font-bold text-sky-900">
                {SUBSTATION_SPEC.voltageLevels} · {SUBSTATION_SPEC.installedCapacity} → Tramo 2 Corredor AT
              </span>
            </div>

            {/* Cuadro de Demanda y Resumen de Cargas */}
            <div className="space-y-2">
              <h4 className="font-mono font-bold text-slate-950 text-sm">
                3. RESUMEN GENERAL DE CARGAS Y CUADRO DE DEMANDA MÁXIMA (TG — 220V / 60Hz)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-400 text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="bg-slate-900 text-white text-left">
                      <th className="border border-slate-400 px-3 py-2">Circuito</th>
                      <th className="border border-slate-400 px-3 py-2">Descripción</th>
                      <th className="border border-slate-400 px-3 py-2 text-center">Pts.</th>
                      <th className="border border-slate-400 px-3 py-2 text-right">Pot. Inst.</th>
                      <th className="border border-slate-400 px-3 py-2 text-right">F.D.</th>
                      <th className="border border-slate-400 px-3 py-2 text-right">Máx. Dem.</th>
                      <th className="border border-slate-400 px-3 py-2 text-right">In (A)</th>
                      <th className="border border-slate-400 px-3 py-2">Protección / Conductor CNE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {circuitSummary.map((row) => (
                      <tr key={row.circuit} className="odd:bg-white even:bg-slate-50">
                        <td className="border border-slate-300 px-3 py-2 font-bold text-red-700">{row.circuit}</td>
                        <td className="border border-slate-300 px-3 py-2 font-sans">{row.desc}</td>
                        <td className="border border-slate-300 px-3 py-2 text-center">{row.count}</td>
                        <td className="border border-slate-300 px-3 py-2 text-right">{row.watts} W</td>
                        <td className="border border-slate-300 px-3 py-2 text-right">{row.demandFactor.toFixed(2)}</td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-bold">{row.maxDemandW} W</td>
                        <td className="border border-slate-300 px-3 py-2 text-right">{row.amps} A</td>
                        <td className="border border-slate-300 px-3 py-2">{row.itm} · {row.cable}</td>
                      </tr>
                    ))}
                    <tr className="bg-slate-200 font-bold text-slate-950">
                      <td className="border border-slate-400 px-3 py-2" colSpan={2}>
                        TOTAL GENERAL DEL BARRIO (ITM GENERAL 2×40 A)
                      </td>
                      <td className="border border-slate-400 px-3 py-2 text-center">{totalPoints}</td>
                      <td className="border border-slate-400 px-3 py-2 text-right">{totalInstalledW} W</td>
                      <td className="border border-slate-400 px-3 py-2 text-right">1.00</td>
                      <td className="border border-slate-400 px-3 py-2 text-right">{totalInstalledW} W</td>
                      <td className="border border-slate-400 px-3 py-2 text-right">{totalAmps} A</td>
                      <td className="border border-slate-400 px-3 py-2">Acometida 2×10 mm² NHX-90 + GE-01 + Pozo a Tierra</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </article>

          {/* ================= PÁGINA 2: PLANO ARQUITECTÓNICO Y DISTRIBUCIÓN 2D ACOTADA ================= */}
          <article className="print-page mx-auto w-full max-w-[1180px] bg-white text-slate-900 border border-slate-300 shadow-lg p-4">
            <div className="mb-2 flex items-center justify-between font-mono text-[11px] font-semibold text-slate-800 px-2">
              <span>PÁGINA 2 DE 3 — PLANO ARQUITECTÓNICO Y DISTRIBUCIÓN ELÉCTRICA 2D ACOTADA (VISTA CENITAL)</span>
              <span>PROYECTO: PRESENTACIÓN DE PLANOS ELÉCTRICOS</span>
            </div>

            <svg
              ref={planSvgRef}
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 1180 860"
              className="w-full h-auto block bg-white"
              role="img"
              aria-label="Plano arquitectónico y distribución 2D acotada de luminarias CNE Perú"
            >
              <rect x="0" y="0" width="1180" height="860" fill="#ffffff" />
              <rect x="14" y="14" width="1152" height="832" fill="none" stroke="#111827" strokeWidth="2" />
              <rect x="20" y="20" width="1140" height="820" fill="none" stroke="#111827" strokeWidth="0.8" />

              <defs>
                <pattern id="cadPaperGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#f1f5f9" strokeWidth="0.8" />
                </pattern>
              </defs>
              <rect x="20" y="20" width="1140" height="655" fill="url(#cadPaperGrid)" />

              {/* Side Reference Annotations in outer margins (outside world bounds x: 288..868) */}
              <g fontFamily="IBM Plex Mono, monospace" fill="#334155">
                <rect x="28" y="42" width="244" height="142" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
                <text x="36" y="59" fontSize="8.5" fontWeight="700" fill="#0f172a">
                  CUADRO DE ÁREAS Y CARGAS
                </text>
                <text x="36" y="75" fontSize="7.2">· Viviendas 1-3: 5.2×5.2 m (27.0 m²)</text>
                <text x="36" y="89" fontSize="7.2">· Viv. Calamina: 4.8×4.8 m (23.0 m²)</text>
                <text x="36" y="103" fontSize="7.2">· Grupo GE-01: 220V · 60Hz · 1800 RPM</text>
                <text x="36" y="117" fontSize="7.2">· Galpón Avícola: 20×20 m (400 m²)</text>
                <text x="36" y="131" fontSize="7.2">· Cancha CD-01: 28×18 m (504 m²)</text>
                <text x="36" y="145" fontSize="7.2">· Parque Eólico: 2 × 2.0 MW (4.0 MW)</text>
                <text x="36" y="159" fontSize="7.2">· Subestación SE-01: 28×29 m (812 m²)</text>
                <text x="36" y="173" fontSize="7.2">· Alumbrado Vial: 5 Postes LED 70 W</text>

                <rect x="28" y="196" width="244" height="110" fill="#fffbeb" stroke="#d97706" strokeWidth="1" />
                <text x="36" y="213" fontSize="8.5" fontWeight="700" fill="#92400e">
                  SECTOR AVÍCOLA Y DEPORTIVO
                </text>
                <text x="36" y="229" fontSize="7.2">· Galpón C-AV: 6 Focos Incand. 150 W</text>
                <text x="36" y="243" fontSize="7.2">· Calefacción e iluminación de nidos</text>
                <text x="36" y="257" fontSize="7.2">· Cancha CD-01 (C-DEP): 4×200W LED</text>
                <text x="36" y="271" fontSize="7.2">· REF-C1..4: 26,000 lm · 5700K · IP66</text>
                <text x="36" y="285" fontSize="7.2">· Postes 8.2m · 200-300 lx (EM.010)</text>
                <text x="36" y="299" fontSize="7.2">· Prolongación vial hasta portón CD-01</text>

                <rect x="826" y="42" width="324" height="142" fill="#f0f9ff" stroke="#0284c7" strokeWidth="1" />
                <text x="836" y="59" fontSize="8.5" fontWeight="700" fill="#0369a1">
                  GENERACIÓN EÓLICA Y SE-01
                </text>
                <text x="836" y="75" fontSize="7.2">· AE-01 / AE-02: 2.0 MW c/u · 690V AC</text>
                <text x="836" y="89" fontSize="7.2">· Trafo Elevador en base → Línea MT</text>
                <text x="836" y="103" fontSize="7.2">· Tramo 1: Postes Eólicos → Pórtico Sur</text>
                <text x="836" y="117" fontSize="7.2">· SE-01: Trafo 10/12.5 MVA (60/22.9kV)</text>
                <text x="836" y="131" fontSize="7.2">· Patio: Interruptores SF6 + Secc. 89</text>
                <text x="836" y="145" fontSize="7.2">· Sala SCADA + 4 Reflectores LED int.</text>
                <text x="836" y="159" fontSize="7.2">· Tramo 2: Pórtico N → Red AT Barrio</text>
                <text x="836" y="173" fontSize="7.2">· Prolongación Vial: Acceso SE-01 y CD-01</text>

                <rect x="826" y="196" width="324" height="110" fill="#ecfdf5" stroke="#059669" strokeWidth="1" />
                <text x="836" y="213" fontSize="8.5" fontWeight="700" fill="#047857">
                  ESTACIÓN DE CARGA EV (TESLA EV-01)
                </text>
                <text x="836" y="229" fontSize="7.2">· Bahía: {EV_STATION_SPEC.bayDimensionsM} ({EV_STATION_SPEC.bayAreaSqm} m²)</text>
                <text x="836" y="243" fontSize="7.2">· Potencia DC: 50.0 kW (400V DC · 125 A)</text>
                <text x="836" y="257" fontSize="7.2">· Tablero T-EV: 380V 3Φ ~ 60Hz (N2XOH)</text>
                <text x="836" y="271" fontSize="7.2">· Protección: ITM 3×100A + Dif. Tipo B</text>
                <text x="836" y="285" fontSize="7.2">· Marquesina 2 apoyos + 2×40W LED (EV-L1/2)</text>
                <text x="836" y="299" fontSize="7.2">· Normativa CNE-Utilización Sec. 080</text>
              </g>

              {/* Outer Overall Dimension Line (Above North Houses) */}
              <line x1={toSvgX(-10.8)} y1={toSvgY(-6.8)} x2={toSvgX(10.8)} y2={toSvgY(-6.8)} stroke="#0369a1" strokeWidth="1.1" />
              <line x1={toSvgX(-10.8)} y1={toSvgY(-7.4)} x2={toSvgX(-10.8)} y2={toSvgY(-6.2)} stroke="#0369a1" strokeWidth="1.1" />
              <line x1={toSvgX(10.8)} y1={toSvgY(-7.4)} x2={toSvgX(10.8)} y2={toSvgY(-6.2)} stroke="#0369a1" strokeWidth="1.1" />
              <text x={toSvgX(0)} y={toSvgY(-7.6)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.8" fontWeight="700" fill="#0369a1">
                FRENTE CONJUNTO NORTE: 21.60 m (3 LOTES 5.20 m × 5.20 m)
              </text>

              {/* Street & Sidewalks + Road Extension to Substation SE-01 & Football Pitch CD-01 */}
              <rect x={toSvgX(-16.5)} y={toSvgY(1.4)} width={35.5 * SCALE} height={1.6 * SCALE} fill="#f8fafc" stroke="#475569" strokeWidth="1" />
              <text x={toSvgX(-16.2)} y={toSvgY(2.45)} fontFamily="IBM Plex Mono, monospace" fontSize="5.5" fill="#475569">
                VEREDA NORTE (1.60 m)
              </text>

              {/* Main Street + Curved Extension + Southbound Access Road to SE-01 & Cancha CD-01 */}
              <path
                d={`M ${toSvgX(-16.5)} ${toSvgY(3.0)} L ${toSvgX(19.8)} ${toSvgY(3.0)} A ${6.4 * SCALE} ${6.4 * SCALE} 0 0 1 ${toSvgX(26.2)} ${toSvgY(9.4)} L ${toSvgX(26.2)} ${toSvgY(28.2)} L ${toSvgX(28.0)} ${toSvgY(28.2)} L ${toSvgX(28.0)} ${toSvgY(33.8)} L ${toSvgX(26.2)} ${toSvgY(33.8)} L ${toSvgX(26.2)} ${toSvgY(58.7)} L ${toSvgX(27.5)} ${toSvgY(58.7)} L ${toSvgX(27.5)} ${toSvgY(64.3)} L ${toSvgX(20.6)} ${toSvgY(64.3)} L ${toSvgX(20.6)} ${toSvgY(9.4)} A ${0.8 * SCALE} ${0.8 * SCALE} 0 0 0 ${toSvgX(19.8)} ${toSvgY(8.6)} L ${toSvgX(-16.5)} ${toSvgY(8.6)} Z`}
                fill="#f1f5f9"
                stroke="#111827"
                strokeWidth="1.3"
              />
              <path
                d={`M ${toSvgX(-16.2)} ${toSvgY(5.8)} L ${toSvgX(19.8)} ${toSvgY(5.8)} A ${3.6 * SCALE} ${3.6 * SCALE} 0 0 1 ${toSvgX(23.4)} ${toSvgY(9.4)} L ${toSvgX(23.4)} ${toSvgY(61.5)} L ${toSvgX(27.4)} ${toSvgY(61.5)} M ${toSvgX(23.4)} ${toSvgY(31.0)} L ${toSvgX(27.8)} ${toSvgY(31.0)}`}
                fill="none"
                stroke="#64748b"
                strokeWidth="1.1"
                strokeDasharray="8 6"
              />
              <text x={toSvgX(0)} y={toSvgY(5.3)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fontWeight="600" fill="#334155">
                PISTA ASFALTADA (5.60 m) — POSTES C/7.00 m
              </text>
              <text
                x={toSvgX(23.4)}
                y={toSvgY(22.0)}
                textAnchor="middle"
                transform={`rotate(-90 ${toSvgX(23.4)} ${toSvgY(22.0)})`}
                fontFamily="IBM Plex Mono, monospace"
                fontSize="5.8"
                fontWeight="700"
                fill="#475569"
              >
                ACCESO SE-01
              </text>
              <text
                x={toSvgX(23.4)}
                y={toSvgY(53.0)}
                textAnchor="middle"
                transform={`rotate(-90 ${toSvgX(23.4)} ${toSvgY(53.0)})`}
                fontFamily="IBM Plex Mono, monospace"
                fontSize="5.8"
                fontWeight="700"
                fill="#475569"
              >
                ACCESO CANCHA CD-01
              </text>

              {/* Prolongación Vial Norte (Curva 90°) + Bahía EV 6.40×9.20m + Marquesina + Tesla + Cargador */}
              <g>
                {/* Northbound asphalt spur + 90° curve connecting main road (z=3..8.6) -> x:20.6..26.2, z:-10.5..2.2 */}
                <path
                  d={`M ${toSvgX(19.8)} ${toSvgY(8.6)} A ${6.4 * SCALE} ${6.4 * SCALE} 0 0 0 ${toSvgX(26.2)} ${toSvgY(2.2)} L ${toSvgX(26.2)} ${toSvgY(-10.5)} L ${toSvgX(20.6)} ${toSvgY(-10.5)} L ${toSvgX(20.6)} ${toSvgY(2.2)} A ${0.8 * SCALE} ${0.8 * SCALE} 0 0 1 ${toSvgX(19.8)} ${toSvgY(3.0)} Z`}
                  fill="#f1f5f9"
                  stroke="#111827"
                  strokeWidth="1.2"
                />
                {/* EV Bay Rectangle 6.40m x 9.20m (x:20.2..26.6, z:-19.7..-10.5) */}
                <rect
                  x={toSvgX(20.2)}
                  y={toSvgY(-19.7)}
                  width={6.4 * SCALE}
                  height={9.2 * SCALE}
                  fill="#ecfdf5"
                  stroke="#059669"
                  strokeWidth="1.8"
                />
                {/* Centerline curve to EV bay */}
                <path
                  d={`M ${toSvgX(19.8)} ${toSvgY(5.8)} A ${3.6 * SCALE} ${3.6 * SCALE} 0 0 0 ${toSvgX(23.4)} ${toSvgY(2.2)} L ${toSvgX(23.4)} ${toSvgY(-10.5)}`}
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="1.1"
                  strokeDasharray="6 4"
                />
                <text
                  x={toSvgX(23.4)}
                  y={toSvgY(-4.5)}
                  textAnchor="middle"
                  transform={`rotate(-90 ${toSvgX(23.4)} ${toSvgY(-4.5)})`}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="5.2"
                  fontWeight="700"
                  fill="#047857"
                >
                  PROLONGACIÓN EV
                </text>

                {/* Two-legged metallic canopy dashed outline + H-beam columns at (20.0,-15.1) and (26.8,-15.1) */}
                <rect
                  x={toSvgX(19.6)}
                  y={toSvgY(-18.2)}
                  width={7.6 * SCALE}
                  height={6.2 * SCALE}
                  fill="none"
                  stroke="#334155"
                  strokeWidth="1.0"
                  strokeDasharray="4 3"
                />
                <rect x={toSvgX(20.0) - 2.5} y={toSvgY(-15.1) - 2.5} width="5" height="5" fill="#0f172a" />
                <rect x={toSvgX(26.8) - 2.5} y={toSvgY(-15.1) - 2.5} width="5" height="5" fill="#0f172a" />

                {/* Parked Tesla Sedan schematic centered at (23.25, -15.05) */}
                <rect
                  x={toSvgX(22.3)}
                  y={toSvgY(-17.25)}
                  width={1.9 * SCALE}
                  height={4.4 * SCALE}
                  rx="3"
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
                <rect
                  x={toSvgX(22.55)}
                  y={toSvgY(-16.1)}
                  width={1.4 * SCALE}
                  height={2.1 * SCALE}
                  rx="1.5"
                  fill="#cbd5e1"
                  stroke="#475569"
                  strokeWidth="0.7"
                />

                {/* Tesla Supercharger + NEMA 3R T-EV Cabinet + Charging Cable */}
                <rect x={toSvgX(25.65)} y={toSvgY(-16.7)} width={0.6 * SCALE} height={0.5 * SCALE} fill="#10b981" stroke="#0f172a" strokeWidth="1.0" />
                <rect x={toSvgX(25.65)} y={toSvgY(-15.6)} width={0.6 * SCALE} height={0.55 * SCALE} fill="#111827" />
                <path
                  d={`M ${toSvgX(25.65)} ${toSvgY(-16.45)} Q ${toSvgX(24.9)} ${toSvgY(-16.65)} ${toSvgX(24.2)} ${toSvgY(-16.83)}`}
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="1.4"
                />
                <text x={toSvgX(27.2)} y={toSvgY(-16.4)} fontFamily="IBM Plex Mono, monospace" fontSize="5.4" fontWeight="700" fill="#047857">
                  EV-01 (50kW)
                </text>
                <text x={toSvgX(27.2)} y={toSvgY(-15.1)} fontFamily="IBM Plex Mono, monospace" fontSize="5.2" fontWeight="700" fill="#dc2626">
                  T-EV
                </text>

                {/* EV Pavement Icon Badge */}
                <rect x={toSvgX(22.6)} y={toSvgY(-11.8)} width={1.6 * SCALE} height={0.9 * SCALE} rx="2" fill="#10b981" />
                <text x={toSvgX(23.4)} y={toSvgY(-11.15)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.0" fontWeight="700" fill="#ffffff">
                  ⚡ EV
                </text>

                <text x={toSvgX(23.4)} y={toSvgY(-20.1)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.8" fontWeight="700" fill="#047857">
                  BAHÍA EV 6.40×9.20m (TESLA)
                </text>

                {/* Sub-feeder C-EV from TG (-12.5, 1.75) -> T-EV (25.95, -15.35) */}
                <path
                  d={`M ${toSvgX(-12.5)} ${toSvgY(1.75)} L ${toSvgX(19.6)} ${toSvgY(1.75)} L ${toSvgX(25.95)} ${toSvgY(-15.35)}`}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="1.2"
                  strokeDasharray="5 3"
                />
              </g>

              {/* Crosswalk */}
              {Array.from({ length: 6 }).map((_, i) => (
                <rect key={`cw-${i}`} x={toSvgX(-4.6)} y={toSvgY(3.3 + i * 0.85)} width={1.0 * SCALE} height={0.45 * SCALE} fill="none" stroke="#64748b" strokeWidth="0.7" />
              ))}

              <rect x={toSvgX(-16.5)} y={toSvgY(8.6)} width={33 * SCALE} height={1.6 * SCALE} fill="#f8fafc" stroke="#475569" strokeWidth="1" />
              <text x={toSvgX(-16.2)} y={toSvgY(9.6)} fontFamily="IBM Plex Mono, monospace" fontSize="5.8" fill="#475569">
                VEREDA SUR + LÍNEA ALTA TENSIÓN (TRAMO 2 DESDE SE-01)
              </text>

              {/* HV Lattice Towers & Overhead Line (Street Corridor + Transition to SE-01 North Gantry) */}
              <polyline
                points={`${toSvgX(-16.5)},${toSvgY(9.65)} ${toSvgX(27.6)},${toSvgY(9.65)} ${toSvgX(37.2)},${toSvgY(13.4)} ${toSvgX(42.0)},${toSvgY(19.5)}`}
                fill="none"
                stroke="#0284c7"
                strokeWidth="1.2"
                strokeDasharray="6 3"
              />
              {[-15.5, -5.2, 5.2, 15.5, 27.6].map((tx, idx) => (
                <g key={`hv-${idx}`}>
                  <rect x={toSvgX(tx) - 4.5} y={toSvgY(9.65) - 4.5} width="9" height="9" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.1" />
                  <line x1={toSvgX(tx) - 4.5} y1={toSvgY(9.65) - 4.5} x2={toSvgX(tx) + 4.5} y2={toSvgY(9.65) + 4.5} stroke="#0284c7" strokeWidth="0.7" />
                  <line x1={toSvgX(tx) + 4.5} y1={toSvgY(9.65) - 4.5} x2={toSvgX(tx) - 4.5} y2={toSvgY(9.65) + 4.5} stroke="#0284c7" strokeWidth="0.7" />
                  <text x={toSvgX(tx)} y={toSvgY(9.65) + 12} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.5" fontWeight="700" fill="#0369a1">
                    AT
                  </text>
                </g>
              ))}
              {/* Transition HV Tower (37.2, 13.4) */}
              <g>
                <rect x={toSvgX(37.2) - 4.5} y={toSvgY(13.4) - 4.5} width="9" height="9" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.1" />
                <line x1={toSvgX(37.2) - 4.5} y1={toSvgY(13.4) - 4.5} x2={toSvgX(37.2) + 4.5} y2={toSvgY(13.4) + 4.5} stroke="#0284c7" strokeWidth="0.7" />
                <line x1={toSvgX(37.2) + 4.5} y1={toSvgY(13.4) - 4.5} x2={toSvgX(37.2) - 4.5} y2={toSvgY(13.4) + 4.5} stroke="#0284c7" strokeWidth="0.7" />
                <text x={toSvgX(37.2) + 8} y={toSvgY(13.4) + 2} fontFamily="IBM Plex Mono, monospace" fontSize="5.5" fontWeight="700" fill="#0369a1">
                  TORRE DERIV. AT
                </text>
              </g>

              {/* Dedicated Pathway to Poultry Barn */}
              <g>
                <rect x={toSvgX(-4.0)} y={toSvgY(10.2)} width={1.3 * SCALE} height={8.2 * SCALE} fill="#e2e8f0" stroke="#64748b" strokeWidth="0.8" />
                <rect x={toSvgX(-4.0)} y={toSvgY(16.9)} width={4.6 * SCALE} height={1.5 * SCALE} fill="#e2e8f0" stroke="#64748b" strokeWidth="0.8" />
                <rect x={toSvgX(-0.95)} y={toSvgY(16.2)} width={1.9 * SCALE} height={5.5 * SCALE} fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
                <text x={toSvgX(1.3)} y={toSvgY(19.2)} fontFamily="IBM Plex Mono, monospace" fontSize="7" fontWeight="600" fill="#475569">
                  SENDERO AL CORRAL
                </text>
              </g>

              {/* Casa Calamina 2 Aguas (South side across street) + Grupo Electrógeno GE-01 */}
              <g>
                <rect x={toSvgX(-2.4)} y={toSvgY(11.4)} width={4.8 * SCALE} height={4.8 * SCALE} fill="#ffffff" stroke="#111827" strokeWidth="2.2" />
                <line x1={toSvgX(0.3)} y1={toSvgY(11.4)} x2={toSvgX(0.3)} y2={toSvgY(12.4)} stroke="#111827" strokeWidth="1.5" />
                <line x1={toSvgX(0.3)} y1={toSvgY(13.5)} x2={toSvgX(0.3)} y2={toSvgY(16.2)} stroke="#111827" strokeWidth="1.5" />
                <text x={toSvgX(-1.05)} y={toSvgY(12.3)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.2" fontWeight="600" fill="#475569">
                  DORM
                </text>
                <text x={toSvgX(1.35)} y={toSvgY(12.3)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.2" fontWeight="600" fill="#475569">
                  BAÑO
                </text>
                <text x={toSvgX(-2.7)} y={toSvgY(13.9)} textAnchor="end" fontFamily="IBM Plex Mono, monospace" fontSize="7" fontWeight="700" fill="#0369a1">
                  VIVIENDA CALAMINA (4.80×4.80 m)
                </text>
                {/* Bed & Bath schematic outlines */}
                <rect x={toSvgX(-1.8)} y={toSvgY(13.4)} width={1.3 * SCALE} height={1.85 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.7" />
                <rect x={toSvgX(1.35)} y={toSvgY(14.5)} width={0.45 * SCALE} height={0.55 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.7" />
                <rect x={toSvgX(0.65)} y={toSvgY(14.6)} width={0.45 * SCALE} height={0.4 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.7" />

                {/* Grupo Electrógeno GE-01 + feeder cable */}
                <rect x={toSvgX(3.05)} y={toSvgY(12.85)} width={1.5 * SCALE} height={1.1 * SCALE} fill="#fef3c7" stroke="#b45309" strokeWidth="1.5" />
                <text x={toSvgX(3.8)} y={toSvgY(13.55)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fontWeight="700" fill="#92400e">
                  GE-01
                </text>
                <text x={toSvgX(5.0)} y={toSvgY(13.6)} fontFamily="IBM Plex Mono, monospace" fontSize="7" fontWeight="600" fill="#92400e">
                  220V · 60Hz · 1800 RPM
                </text>
                <line x1={toSvgX(3.05)} y1={toSvgY(13.4)} x2={toSvgX(2.4)} y2={toSvgY(13.4)} stroke="#b45309" strokeWidth="1.8" strokeDasharray="3 2" />
                <path d={renderArcConduit(toSvgX(2.4), toSvgY(13.4), toSvgX(1.35), toSvgY(13.8), 6)} fill="none" stroke="#dc2626" strokeWidth="1.1" />
                <path d={renderArcConduit(toSvgX(1.35), toSvgY(13.8), toSvgX(-1.05), toSvgY(13.7), -7)} fill="none" stroke="#dc2626" strokeWidth="1.1" />
              </g>

              {/* GALPÓN AVÍCOLA / CORRAL DE POLLOS (20m x 20m: x -10..10, z 21.5..41.5) */}
              <g>
                <rect
                  x={toSvgX(-10.0)}
                  y={toSvgY(21.5)}
                  width={20.0 * SCALE}
                  height={20.0 * SCALE}
                  fill="#fefce8"
                  stroke="#92400e"
                  strokeWidth="2.2"
                  strokeDasharray="6 3"
                />
                {/* Front entrance gate gap */}
                <line x1={toSvgX(-1.6)} y1={toSvgY(21.5)} x2={toSvgX(1.6)} y2={toSvgY(21.5)} stroke="#fefce8" strokeWidth="3.5" />
                {/* Sub-panel T-AV */}
                <rect x={toSvgX(-1.8)} y={toSvgY(21.5) - 3} width="10" height="7" fill="#111827" />
                <text x={toSvgX(-2.2)} y={toSvgY(21.1)} textAnchor="end" fontFamily="IBM Plex Mono, monospace" fontSize="7" fontWeight="700" fill="#dc2626">
                  T-AV
                </text>

                {/* Nesting / Brooding Boxes (West & East rows) */}
                {[-8.4, 8.4].map((nx) =>
                  [23.6, 26.2, 28.8, 31.4, 34.0, 36.6, 39.2].map((nz) => (
                    <rect
                      key={`nest-${nx}-${nz}`}
                      x={toSvgX(nx - 0.5)}
                      y={toSvgY(nz - 1.1)}
                      width={1.0 * SCALE}
                      height={2.2 * SCALE}
                      fill="#fde68a"
                      stroke="#92400e"
                      strokeWidth="0.9"
                    />
                  ))
                )}
                <text x={toSvgX(-8.4)} y={toSvgY(22.1)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fontWeight="700" fill="#92400e">
                  NIDOS
                </text>
                <text x={toSvgX(8.4)} y={toSvgY(22.1)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fontWeight="700" fill="#92400e">
                  NIDOS
                </text>

                {/* Feeders */}
                {[-2.8, 2.8].map((fx) =>
                  [24.8, 28.8, 32.8, 36.8].map((fz) => (
                    <circle
                      key={`fdr-${fx}-${fz}`}
                      cx={toSvgX(fx)}
                      cy={toSvgY(fz)}
                      r="4.5"
                      fill="#fee2e2"
                      stroke="#dc2626"
                      strokeWidth="1"
                    />
                  ))
                )}
                <text x={toSvgX(0)} y={toSvgY(31.5)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fontWeight="700" fill="#78350f">
                  ZONA DE CRIANZA / COMEDEROS
                </text>

                {/* Electrical Feeder C-AV connecting T-AV -> AV-INC1..6 */}
                <path
                  d={`M ${toSvgX(-1.62)} ${toSvgY(21.65)} L ${toSvgX(-4.5)} ${toSvgY(25.5)} L ${toSvgX(-4.5)} ${toSvgY(37.5)} M ${toSvgX(-4.5)} ${toSvgY(25.5)} L ${toSvgX(4.5)} ${toSvgY(25.5)} L ${toSvgX(4.5)} ${toSvgY(37.5)}`}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="1.4"
                  strokeDasharray="5 3"
                />

                {/* Dimension annotation */}
                <text x={toSvgX(0)} y={toSvgY(42.5)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.2" fontWeight="700" fill="#92400e">
                  GRAN CORRAL / GALPÓN AVÍCOLA (20.00 m × 20.00 m = 400.00 m²)
                </text>
              </g>

              {/* PARQUE EÓLICO DETRÁS DEL GALPÓN AVÍCOLA (AE-01, AE-02) + LÍNEAS TRAMO 1 -> SE-01 */}
              <g>
                {/* Collector / Transmission Lines from AE-01 & AE-02 through intermediate poles to SE-01 South Gantry */}
                <polyline
                  points={`${toSvgX(-11.0)},${toSvgY(56.0)} ${toSvgX(-8.2)},${toSvgY(49.5)} ${toSvgX(13.8)},${toSvgY(49.5)} ${toSvgX(27.4)},${toSvgY(47.6)} ${toSvgX(37.5)},${toSvgY(46.8)} ${toSvgX(42.0)},${toSvgY(42.5)}`}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="1.4"
                  strokeDasharray="5 3"
                />
                <line
                  x1={toSvgX(11.0)}
                  y1={toSvgY(56.0)}
                  x2={toSvgX(13.8)}
                  y2={toSvgY(49.5)}
                  stroke="#0284c7"
                  strokeWidth="1.4"
                  strokeDasharray="5 3"
                />

                {[
                  { x: -8.2, z: 49.5 },
                  { x: 13.8, z: 49.5 },
                  { x: 27.4, z: 47.6 },
                  { x: 37.5, z: 46.8 },
                ].map((pt, idx) => (
                  <g key={`wt-pole-${idx}`}>
                    <circle cx={toSvgX(pt.x)} cy={toSvgY(pt.z)} r="3.2" fill="#e0f2fe" stroke="#0369a1" strokeWidth="1.1" />
                    <text x={toSvgX(pt.x)} y={toSvgY(pt.z) + 10} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.2" fontWeight="700" fill="#0369a1">
                      P-MT{idx + 1}
                    </text>
                  </g>
                ))}

                {WIND_TURBINES.map((wt) => {
                  const wx = toSvgX(wt.position[0]);
                  const wz = toSvgY(wt.position[2]);
                  return (
                    <g key={wt.id}>
                      {/* CNE Normalized Wind Generator Symbol */}
                      <circle cx={wx} cy={wz} r="12" fill="#e0f2fe" stroke="#0369a1" strokeWidth="1.8" />
                      <line x1={wx} y1={wz - 16} x2={wx} y2={wz} stroke="#0f172a" strokeWidth="1.6" />
                      <line x1={wx} y1={wz} x2={wx - 13} y2={wz + 9} stroke="#0f172a" strokeWidth="1.6" />
                      <line x1={wx} y1={wz} x2={wx + 13} y2={wz + 9} stroke="#0f172a" strokeWidth="1.6" />
                      <circle cx={wx} cy={wz} r="3.5" fill="#0284c7" />
                      <text x={wx + 16} y={wz - 2} fontFamily="IBM Plex Mono, monospace" fontSize="7" fontWeight="700" fill="#0369a1">
                        {wt.code} (2.0 MW)
                      </text>
                      <text x={wx + 16} y={wz + 8} fontFamily="IBM Plex Mono, monospace" fontSize="5.8" fill="#334155">
                        690V AC → Trafo MT · 60Hz
                      </text>
                    </g>
                  );
                })}

                <text x={toSvgX(0)} y={toSvgY(59.4)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.2" fontWeight="700" fill="#0369a1">
                  PARQUE EÓLICO (2 × 2.0 MW = 4.0 MW) → TRAMO 1 LÍNEA AÉREA MT/AT HACIA SE-01
                </text>
              </g>

              {/* GRAN SUBESTACIÓN ELÉCTRICA SE-01 (x: 28..56, z: 16.5..45.5 = 28m x 29m = 812 m²) */}
              <g>
                <rect
                  x={toSvgX(28.0)}
                  y={toSvgY(16.5)}
                  width={28.0 * SCALE}
                  height={29.0 * SCALE}
                  fill="#f8fafc"
                  stroke="#0f172a"
                  strokeWidth="2.2"
                  strokeDasharray="6 3"
                />
                {/* Open West Vehicular Gate gap at z=28.6..33.4 */}
                <line x1={toSvgX(28.0)} y1={toSvgY(28.6)} x2={toSvgX(28.0)} y2={toSvgY(33.4)} stroke="#f8fafc" strokeWidth="3.5" />
                <text x={toSvgX(27.5)} y={toSvgY(31.2)} textAnchor="end" fontFamily="IBM Plex Mono, monospace" fontSize="5.6" fontWeight="700" fill="#0f172a">
                  PORTÓN
                </text>

                {/* North & South HV Steel Gantries */}
                <line x1={toSvgX(36.0)} y1={toSvgY(19.5)} x2={toSvgX(48.0)} y2={toSvgY(19.5)} stroke="#0f172a" strokeWidth="2.4" />
                <text x={toSvgX(42.0)} y={toSvgY(18.6)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.8" fontWeight="700" fill="#0369a1">
                  PÓRTICO SALIDA AT (60 kV)
                </text>

                <line x1={toSvgX(36.0)} y1={toSvgY(42.5)} x2={toSvgX(48.0)} y2={toSvgY(42.5)} stroke="#0f172a" strokeWidth="2.4" />
                <text x={toSvgX(42.0)} y={toSvgY(44.2)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.8" fontWeight="700" fill="#0369a1">
                  PÓRTICO LLEGADA EÓLICA
                </text>

                {/* Internal Switchyard Bus connecting South -> SF6 -> Power Tx -> North */}
                <line x1={toSvgX(42.0)} y1={toSvgY(42.5)} x2={toSvgX(42.0)} y2={toSvgY(19.5)} stroke="#0284c7" strokeWidth="1.6" />

                {/* Disconnector 89 & SF6 Breakers 52 */}
                {[24.2, 37.8].map((bz, idx) => (
                  <g key={`sf6-${idx}`}>
                    <rect x={toSvgX(42.0) - 6} y={toSvgY(bz) - 5} width="12" height="10" fill="#ffffff" stroke="#dc2626" strokeWidth="1.4" />
                    <text x={toSvgX(42.0) + 10} y={toSvgY(bz) + 2} fontFamily="IBM Plex Mono, monospace" fontSize="5.6" fontWeight="700" fill="#dc2626">
                      52-SF6
                    </text>
                  </g>
                ))}

                {/* Normalized CNE Power Transformer Symbol (Two overlapping circles) at (42, 31) */}
                <circle cx={toSvgX(42.0)} cy={toSvgY(31.0) - 6} r="10" fill="#fef3c7" stroke="#b45309" strokeWidth="1.8" />
                <circle cx={toSvgX(42.0)} cy={toSvgY(31.0) + 6} r="10" fill="none" stroke="#b45309" strokeWidth="1.8" />
                <text x={toSvgX(42.0) + 14} y={toSvgY(30.6)} fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fontWeight="700" fill="#92400e">
                  TP-01 (10/12.5 MVA)
                </text>
                <text x={toSvgX(42.0) + 14} y={toSvgY(31.8)} fontFamily="IBM Plex Mono, monospace" fontSize="5.6" fill="#475569">
                  60 / 22.9 / 10 kV · 60Hz
                </text>

                {/* Control & SCADA House */}
                <rect x={toSvgX(30.8)} y={toSvgY(20.2)} width={5.0 * SCALE} height={5.4 * SCALE} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
                <text x={toSvgX(33.3)} y={toSvgY(22.6)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.5" fontWeight="700" fill="#0f172a">
                  SALA
                </text>
                <text x={toSvgX(33.3)} y={toSvgY(23.9)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.5" fontWeight="700" fill="#0f172a">
                  SCADA
                </text>

                {/* 4 Exclusive Internal Industrial LED Floodlight Towers inside SE-01 corners */}
                {[
                  [29.8, 18.3],
                  [54.2, 18.3],
                  [29.8, 43.7],
                  [54.2, 43.7],
                ].map(([fx, fz], idx) => (
                  <g key={`sub-flood-${idx}`}>
                    <circle cx={toSvgX(fx)} cy={toSvgY(fz)} r="4" fill="#fef08a" stroke="#0369a1" strokeWidth="1.3" />
                    <text x={toSvgX(fx)} y={toSvgY(fz) + 9} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5" fontWeight="700" fill="#0369a1">
                      REF.LED
                    </text>
                  </g>
                ))}

                <text x={toSvgX(42.0)} y={toSvgY(47.0)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.6" fontWeight="700" fill="#0f172a">
                  SUBESTACIÓN ELÉCTRICA SE-01 (28.00 m × 29.00 m = 812.00 m²)
                </text>
              </g>

              {/* CANCHA DEPORTIVA SINTÉTICA CD-01 (x: 27.5..55.5, z: 52.5..70.5 = 28m x 18m = 504 m²) */}
              <g>
                {/* Containment wire fence with West gate opening (z = 58.7..64.3) */}
                <rect
                  x={toSvgX(27.5)}
                  y={toSvgY(52.5)}
                  width={28.0 * SCALE}
                  height={18.0 * SCALE}
                  fill="#dcfce7"
                  stroke="#15803d"
                  strokeWidth="1.8"
                  strokeDasharray="5 3"
                />
                <line x1={toSvgX(27.5)} y1={toSvgY(58.7)} x2={toSvgX(27.5)} y2={toSvgY(64.3)} stroke="#dcfce7" strokeWidth="3.5" />
                <text x={toSvgX(27.1)} y={toSvgY(61.8)} textAnchor="end" fontFamily="IBM Plex Mono, monospace" fontSize="5.2" fontWeight="700" fill="#15803d">
                  INGRESO
                </text>

                {/* Turf play surface & white regulation pitch lines */}
                <rect x={toSvgX(29.0)} y={toSvgY(54.0)} width={25.0 * SCALE} height={15.0 * SCALE} fill="#bbf7d0" stroke="#ffffff" strokeWidth="1.3" />
                <line x1={toSvgX(41.5)} y1={toSvgY(54.0)} x2={toSvgX(41.5)} y2={toSvgY(69.0)} stroke="#ffffff" strokeWidth="1.1" />
                <circle cx={toSvgX(41.5)} cy={toSvgY(61.5)} r={2.6 * SCALE} fill="none" stroke="#ffffff" strokeWidth="1.1" />
                <circle cx={toSvgX(41.5)} cy={toSvgY(61.5)} r="1.8" fill="#ffffff" />
                {/* West & East penalty areas + goals */}
                <rect x={toSvgX(29.0)} y={toSvgY(57.8)} width={3.6 * SCALE} height={7.4 * SCALE} fill="none" stroke="#ffffff" strokeWidth="1" />
                <rect x={toSvgX(50.4)} y={toSvgY(57.8)} width={3.6 * SCALE} height={7.4 * SCALE} fill="none" stroke="#ffffff" strokeWidth="1" />
                <rect x={toSvgX(28.4)} y={toSvgY(59.7)} width={0.6 * SCALE} height={3.6 * SCALE} fill="#f8fafc" stroke="#475569" strokeWidth="0.9" />
                <rect x={toSvgX(54.0)} y={toSvgY(59.7)} width={0.6 * SCALE} height={3.6 * SCALE} fill="#f8fafc" stroke="#475569" strokeWidth="0.9" />

                {/* Underground perimeter feeder C-DEP for REF-C1..4 */}
                <rect
                  x={toSvgX(28.35)}
                  y={toSvgY(53.35)}
                  width={26.3 * SCALE}
                  height={16.3 * SCALE}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="1.1"
                  strokeDasharray="4 3"
                />

                {/* Sub-panel T-CD at West entrance */}
                <rect x={toSvgX(27.9)} y={toSvgY(57.4)} width="9" height="6" fill="#111827" />
                <text x={toSvgX(28.6)} y={toSvgY(57.0)} fontFamily="IBM Plex Mono, monospace" fontSize="5.4" fontWeight="700" fill="#dc2626">
                  T-CD
                </text>

                <text x={toSvgX(41.5)} y={toSvgY(71.8)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.6" fontWeight="700" fill="#15803d">
                  CANCHA DEPORTIVA SINTÉTICA CD-01 (28.00 m × 18.00 m = 504.00 m²) · 4×200W LED
                </text>
              </g>

              {/* TG + Pozo a Tierra */}
              <g>
                <rect x={toSvgX(-12.8)} y={toSvgY(1.55)} width="14" height="10" fill="#111827" stroke="#111827" strokeWidth="1.2" />
                <rect x={toSvgX(-12.8) + 1.5} y={toSvgY(1.55) + 1.5} width="5" height="7" fill="#ffffff" />
                <text x={toSvgX(-12.8) + 7} y={toSvgY(1.55) - 4} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fontWeight="700" fill="#dc2626">
                  TG (220V)
                </text>
                <text x={toSvgX(-14.2)} y={toSvgY(2.2)} fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fill="#15803d">
                  PAT &lt;25Ω
                </text>
              </g>

              {HOUSES.map((h) => (
                <path
                  key={`feed-${h.id}`}
                  d={`M ${toSvgX(-12.5)} ${toSvgY(1.75)} L ${toSvgX(h.boardPos[0])} ${toSvgY(1.75)} L ${toSvgX(h.boardPos[0])} ${toSvgY(h.boardPos[1])}`}
                  fill="none"
                  stroke="#0369a1"
                  strokeWidth="1.1"
                  strokeDasharray="4 3"
                />
              ))}
              {/* Sub-feeder to T-AV */}
              <path
                d={`M ${toSvgX(-12.5)} ${toSvgY(1.75)} L ${toSvgX(-12.5)} ${toSvgY(21.65)} L ${toSvgX(-1.8)} ${toSvgY(21.65)}`}
                fill="none"
                stroke="#d97706"
                strokeWidth="1.2"
                strokeDasharray="5 3"
              />

              {/* Three North Houses */}
              {HOUSES.map((house) => {
                const hx = toSvgX(house.centerX - house.width / 2);
                const hz = toSvgY(house.centerZ - house.depth / 2);
                const hw = house.width * SCALE;
                const hd = house.depth * SCALE;

                return (
                  <g key={house.id}>
                    <rect x={hx} y={hz} width={hw} height={hd} fill="#ffffff" stroke="#111827" strokeWidth="2.2" />

                    <text x={toSvgX(house.centerX)} y={hz - 5} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.2" fontWeight="700" fill="#111827">
                      {house.boardId} · 5.20×5.20m
                    </text>

                    {house.rooms.map((rm) => {
                      const rx = toSvgX(rm.xMin);
                      const rz = toSvgY(rm.zMin);
                      const rw = (rm.xMax - rm.xMin) * SCALE;
                      const rd = (rm.zMax - rm.zMin) * SCALE;
                      return (
                        <rect key={rm.id} x={rx} y={rz} width={rw} height={rd} fill="none" stroke="#94a3b8" strokeWidth="0.5" />
                      );
                    })}

                    {house.id === 'casa1' && (
                      <>
                        <line x1={toSvgX(-8.1)} y1={toSvgY(-5.2)} x2={toSvgX(-8.1)} y2={toSvgY(-3.5)} stroke="#111827" strokeWidth="1.6" />
                        <line x1={toSvgX(-8.1)} y1={toSvgY(-2.55)} x2={toSvgX(-8.1)} y2={toSvgY(-1.6)} stroke="#111827" strokeWidth="1.6" />
                        <line x1={toSvgX(-8.1)} y1={toSvgY(-0.7)} x2={toSvgX(-8.1)} y2={toSvgY(0.0)} stroke="#111827" strokeWidth="1.6" />
                        <line x1={toSvgX(-8.1)} y1={toSvgY(-2.5)} x2={toSvgX(-6.5)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="1.6" />
                      </>
                    )}
                    {house.id === 'casa2' && (
                      <>
                        <line x1={toSvgX(0.1)} y1={toSvgY(-5.2)} x2={toSvgX(0.1)} y2={toSvgY(-4.1)} stroke="#111827" strokeWidth="1.6" />
                        <line x1={toSvgX(0.1)} y1={toSvgY(-3.15)} x2={toSvgX(0.1)} y2={toSvgY(-1.65)} stroke="#111827" strokeWidth="1.6" />
                        <line x1={toSvgX(0.1)} y1={toSvgY(-0.7)} x2={toSvgX(0.1)} y2={toSvgY(0.0)} stroke="#111827" strokeWidth="1.6" />
                        <line x1={toSvgX(-2.6)} y1={toSvgY(-2.5)} x2={toSvgX(-0.8)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="1.6" />
                      </>
                    )}
                    {house.id === 'casa3' && (
                      <>
                        <line x1={toSvgX(5.6)} y1={toSvgY(-2.5)} x2={toSvgX(7.1)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="1.6" />
                        <line x1={toSvgX(8.0)} y1={toSvgY(-2.5)} x2={toSvgX(9.0)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="1.6" />
                        <line x1={toSvgX(9.9)} y1={toSvgY(-2.5)} x2={toSvgX(10.8)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="1.6" />
                        <line x1={toSvgX(8.2)} y1={toSvgY(-5.2)} x2={toSvgX(8.2)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="1.6" />
                      </>
                    )}

                    {/* Distribution Board */}
                    <rect x={toSvgX(house.boardPos[0]) - 6} y={toSvgY(house.boardPos[1]) - 3} width="12" height="6" fill="#111827" />

                    {/* Switches */}
                    {house.switches.map((sw) => (
                      <circle key={sw.id} cx={toSvgX(sw.x)} cy={toSvgY(sw.z)} r="2.8" fill="#ffffff" stroke="#dc2626" strokeWidth="1.1" />
                    ))}
                  </g>
                );
              })}

              {/* Conduits inside North Houses */}
              <g stroke="#dc2626" strokeWidth="1" fill="none">
                <path d={renderArcConduit(toSvgX(-8.2), toSvgY(-0.25), toSvgX(-9.45), toSvgY(-2.55), 10)} />
                <path d={renderArcConduit(toSvgX(-9.45), toSvgY(-2.55), toSvgX(-6.85), toSvgY(-3.85), -10)} />
                <path d={renderArcConduit(toSvgX(-9.45), toSvgY(-2.55), toSvgX(-6.85), toSvgY(-1.25), 9)} />

                <path d={renderArcConduit(toSvgX(0.0), toSvgY(-0.25), toSvgX(1.35), toSvgY(-2.55), -10)} />
                <path d={renderArcConduit(toSvgX(1.35), toSvgY(-2.55), toSvgX(-1.25), toSvgY(-1.25), 9)} />
                <path d={renderArcConduit(toSvgX(-1.25), toSvgY(-1.25), toSvgX(-1.25), toSvgY(-3.85), 9)} />

                <path d={renderArcConduit(toSvgX(6.0), toSvgY(-0.25), toSvgX(8.2), toSvgY(-1.25), -9)} />
                <path d={renderArcConduit(toSvgX(8.2), toSvgY(-1.25), toSvgX(6.9), toSvgY(-3.85), 9)} />
                <path d={renderArcConduit(toSvgX(8.2), toSvgY(-1.25), toSvgX(9.5), toSvgY(-3.85), -9)} />
              </g>

              {/* Street Lighting Feeder */}
              <path d={`M ${toSvgX(-12.5)} ${toSvgY(1.85)} L ${toSvgX(-12.5)} ${toSvgY(2.75)} L ${toSvgX(10.5)} ${toSvgY(2.75)}`} fill="none" stroke="#0369a1" strokeWidth="1.4" strokeDasharray="6 3" />

              {/* Luminaires */}
              {LUMINAIRES.map((lum) => {
                const isSouthPole = lum.id === 'ap-5';
                const cx = toSvgX(lum.position[0]);
                const cy = toSvgY(lum.category === 'vial' ? (isSouthPole ? 8.85 : 2.75) : lum.position[2]);
                const isOn = luminaireStates[lum.id] ?? true;

                if (lum.category === 'vial') {
                  const armEndY = toSvgY(isSouthPole ? 7.75 : 3.85);
                  return (
                    <g key={lum.id}>
                      <circle cx={cx} cy={cy} r="4" fill={isOn ? '#fef3c7' : '#ffffff'} stroke="#0369a1" strokeWidth="1.4" />
                      <line x1={cx} y1={cy} x2={cx} y2={armEndY} stroke="#0369a1" strokeWidth="1.5" />
                      <rect x={cx - 3.5} y={armEndY - 4} width="7" height="8" rx="1" fill={isOn ? '#f59e0b' : '#ffffff'} stroke="#111827" strokeWidth="1" />
                      <text x={cx + 6} y={armEndY + 2} fontFamily="IBM Plex Mono, monospace" fontSize="6.2" fontWeight="700" fill="#0369a1">
                        {lum.code}
                      </text>
                    </g>
                  );
                }

                if (lum.category === 'reflector') {
                  const aimDx = 41.5 - lum.position[0];
                  const aimDz = 61.5 - lum.position[2];
                  const aimLen = Math.hypot(aimDx, aimDz) || 1;
                  const ux = (aimDx / aimLen) * 9;
                  const uy = (aimDz / aimLen) * 9;
                  const isLeft = lum.position[0] < 41.5;
                  const isTop = lum.position[2] < 61.5;
                  return (
                    <g key={lum.id}>
                      <circle cx={cx} cy={cy} r="4.2" fill={isOn ? '#e0f2fe' : '#ffffff'} stroke="#0369a1" strokeWidth="1.4" />
                      <line x1={cx} y1={cy} x2={cx + ux} y2={cy + uy} stroke="#0369a1" strokeWidth="1.5" />
                      <polygon
                        points={`${cx + ux * 0.55},${cy + uy * 0.55} ${cx + ux * 1.25 - uy * 0.35},${cy + uy * 1.25 + ux * 0.35} ${cx + ux * 1.25 + uy * 0.35},${cy + uy * 1.25 - ux * 0.35}`}
                        fill={isOn ? '#38bdf8' : '#ffffff'}
                        stroke="#0f172a"
                        strokeWidth="0.8"
                      />
                      <text
                        x={cx + (isLeft ? -7 : 7)}
                        y={cy + (isTop ? -6 : 10)}
                        textAnchor={isLeft ? 'end' : 'start'}
                        fontFamily="IBM Plex Mono, monospace"
                        fontSize="5.8"
                        fontWeight="700"
                        fill="#0369a1"
                      >
                        {lum.code} (200W)
                      </text>
                    </g>
                  );
                }

                if (lum.category === 'braquete') {
                  return (
                    <g key={lum.id}>
                      <circle cx={cx} cy={cy} r="3.6" fill={isOn ? '#fef08a' : '#ffffff'} stroke="#dc2626" strokeWidth="1.2" />
                    </g>
                  );
                }

                return (
                  <g key={lum.id}>
                    {lum.category === 'panel' ? (
                      <>
                        <rect x={cx - 4.5} y={cy - 4.5} width="9" height="9" fill={isOn ? '#fef9c3' : '#ffffff'} stroke="#dc2626" strokeWidth="1.2" />
                        <line x1={cx - 4.5} y1={cy - 4.5} x2={cx + 4.5} y2={cy + 4.5} stroke="#dc2626" strokeWidth="0.9" />
                        <line x1={cx + 4.5} y1={cy - 4.5} x2={cx - 4.5} y2={cy + 4.5} stroke="#dc2626" strokeWidth="0.9" />
                      </>
                    ) : lum.category === 'incandescente' ? (
                      <>
                        <circle cx={cx} cy={cy} r={lum.houseId === 'galpon' ? 6 : 4.5} fill={isOn ? '#fde047' : '#ffffff'} stroke="#b45309" strokeWidth="1.4" />
                        <circle cx={cx} cy={cy} r="2" fill="none" stroke="#b45309" strokeWidth="1" />
                        {lum.houseId === 'galpon' && (
                          <text x={cx} y={cy + 14} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fontWeight="700" fill="#92400e">
                            {lum.code} (150W)
                          </text>
                        )}
                      </>
                    ) : (
                      <>
                        <circle cx={cx} cy={cy} r="4.5" fill={isOn ? '#fef9c3' : '#ffffff'} stroke="#dc2626" strokeWidth="1.2" />
                        <line x1={cx - 3} y1={cy - 3} x2={cx + 3} y2={cy + 3} stroke="#dc2626" strokeWidth="0.9" />
                        <line x1={cx + 3} y1={cy - 3} x2={cx - 3} y2={cy + 3} stroke="#dc2626" strokeWidth="0.9" />
                      </>
                    )}
                  </g>
                );
              })}

              {/* Legend & Title Block on Page 2 */}
              <line x1="20" y1="675" x2="1160" y2="675" stroke="#111827" strokeWidth="1.8" />
              <rect x="20" y="675" width="760" height="165" fill="#ffffff" stroke="#111827" strokeWidth="1.2" />
              <text x="34" y="694" fontFamily="IBM Plex Mono, monospace" fontSize="10.5" fontWeight="700" fill="#111827">
                LEYENDA DE SIMBOLOGÍA ELÉCTRICA NORMALIZADA (CNE UTILIZACIÓN Y SUMINISTRO - PERÚ)
              </text>

              <g fontFamily="IBM Plex Mono, monospace" fontSize="8.3" fill="#111827">
                <rect x="34" y="707" width="14" height="8" fill="#111827" />
                <text x="56" y="714">TG / TD / T-AV / T-CD / T-EV: Tableros CNE</text>

                <rect x="34" y="730" width="12" height="12" fill="#fef9c3" stroke="#dc2626" strokeWidth="1.2" />
                <line x1="34" y1="730" x2="46" y2="742" stroke="#dc2626" strokeWidth="1" />
                <line x1="46" y1="730" x2="34" y2="742" stroke="#dc2626" strokeWidth="1" />
                <text x="56" y="740">Panel LED / Marquesina EV / Downlight</text>

                <circle cx="40" cy="762" r="4.5" fill="#ffffff" stroke="#dc2626" strokeWidth="1.2" />
                <line x1="43" y1="759" x2="48" y2="754" stroke="#dc2626" strokeWidth="1.2" />
                <text x="56" y="766">S / 2S / S3: Interruptores y Conmutación</text>

                <circle cx="40" cy="788" r="5.5" fill="#fef3c7" stroke="#0369a1" strokeWidth="1.4" />
                <text x="56" y="791">AP / REF-C1..4: Poste Vial / Reflector 200W</text>

                <rect x="34" y="809" width="14" height="9" rx="1.5" fill="#10b981" stroke="#0f172a" strokeWidth="1.1" />
                <text x="56" y="817">EV-01: Supercharger 50 kW DC + Cableado 3×16mm²</text>

                {/* Right sub-column of legend: Wind & Substation CNE symbols */}
                <circle cx="410" cy="712" r="7" fill="#e0f2fe" stroke="#0369a1" strokeWidth="1.4" />
                <line x1="410" y1="704" x2="410" y2="712" stroke="#0f172a" strokeWidth="1.2" />
                <line x1="410" y1="712" x2="404" y2="717" stroke="#0f172a" strokeWidth="1.2" />
                <line x1="410" y1="712" x2="416" y2="717" stroke="#0f172a" strokeWidth="1.2" />
                <text x="426" y="715">AE-01 / AE-02: Aerogenerador 2.0 MW (690V)</text>

                <circle cx="407" cy="738" r="5.5" fill="#fef3c7" stroke="#b45309" strokeWidth="1.3" />
                <circle cx="414" cy="738" r="5.5" fill="none" stroke="#b45309" strokeWidth="1.3" />
                <text x="426" y="741">TP-01: Trafo de Potencia 10/12.5 MVA (SE-01)</text>

                <rect x="404" y="758" width="12" height="9" fill="#ffffff" stroke="#dc2626" strokeWidth="1.3" />
                <text x="426" y="766">52-SF6 / 89: Interruptor SF6 y Seccionador</text>

                <line x1="398" y1="788" x2="420" y2="788" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="5 3" />
                <text x="426" y="791">Línea Aérea AT/MT (Tramo 1 Eólico / Tramo 2)</text>

                <text x="400" y="817" fill="#15803d" fontWeight="700">
                  PAT: Malla a Tierra R &lt; 25 Ω / &lt; 5 Ω SE-01 y T-EV
                </text>
              </g>

              <rect x="780" y="675" width="380" height="165" fill="#ffffff" stroke="#111827" strokeWidth="1.2" />
              <line x1="780" y1="712" x2="1160" y2="712" stroke="#111827" strokeWidth="1" />
              <line x1="780" y1="785" x2="1160" y2="785" stroke="#111827" strokeWidth="1" />
              <text x="970" y="698" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="10.5" fontWeight="700" fill="#111827">
                PRESENTACIÓN DE PLANOS ELÉCTRICOS
              </text>
              <text x="795" y="732" fontFamily="IBM Plex Mono, monospace" fontSize="8.3" fontWeight="700" fill="#111827">
                PROYECTO: EÓLICO, SE-01, CANCHA, EV Y RESIDENCIAL
              </text>
              <text x="795" y="750" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fill="#334155">
                NORMATIVA: CNE-UTILIZACIÓN &amp; SUMINISTRO / EM.010 / DGE
              </text>
              <text x="795" y="768" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fill="#334155">
                SISTEMA: 60/22.9/10 kV · 380V EV · 220V BT ~ 60Hz
              </text>
              <text x="795" y="806" fontFamily="IBM Plex Mono, monospace" fontSize="9.2" fontWeight="700" fill="#dc2626">
                LÁMINA: IE-02 · PLANTA INTEGRAL EÓLICA, SE-01, EV Y BT
              </text>
              <text x="795" y="826" fontFamily="IBM Plex Mono, monospace" fontSize="8.2" fill="#475569">
                GEN. EÓLICA: 4.0 MW · EV+BT: {(totalInstalledW / 1000).toFixed(2)} kW ({totalPoints} PTS) · PÁG. 2/3
              </text>
            </svg>
          </article>

          {/* ================= PÁGINA 3: CUADRO DETALLADO + UNIFILAR + MEMORIA DE CÁLCULO ================= */}
          <article className="print-page mx-auto w-full max-w-[1180px] bg-white text-slate-900 border border-slate-300 shadow-lg p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-3">
              <div>
                <div className="font-mono text-xs font-semibold text-red-700">
                  PÁGINA 3 DE 3 — ESPECIFICACIÓN DE LUMINARIAS, ESQUEMA UNIFILAR Y MEMORIA DE CÁLCULO
                </div>
                <h3 className="font-display text-xl font-bold text-slate-950">
                  Cuadro Detallado Luminaria por Luminaria y Diagrama Unifilar
                </h3>
              </div>
              <div className="font-mono text-xs text-slate-700">LÁMINA: IE-03</div>
            </div>

            {/* Detailed Luminaire Schedule */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-400 text-[11px] font-mono tabular-nums">
                <thead>
                  <tr className="bg-slate-900 text-white text-left">
                    <th className="border border-slate-400 px-2 py-1.5">Cód.</th>
                    <th className="border border-slate-400 px-2 py-1.5">Ubicación</th>
                    <th className="border border-slate-400 px-2 py-1.5">Modelo / Tipo</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Pot.</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Flujo</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Montaje</th>
                    <th className="border border-slate-400 px-2 py-1.5">IP/IK · FP</th>
                    <th className="border border-slate-400 px-2 py-1.5 text-right">Lux Calc.</th>
                    <th className="border border-slate-400 px-2 py-1.5">Norma</th>
                  </tr>
                </thead>
                <tbody>
                  {LUMINAIRES.map((lum) => (
                    <tr key={lum.id} className="odd:bg-white even:bg-slate-50">
                      <td className="border border-slate-300 px-2 py-1 font-bold text-red-700">{lum.code}</td>
                      <td className="border border-slate-300 px-2 py-1 font-sans">
                        {lum.houseLabel} · {lum.roomLabel}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 font-sans">
                        {lum.model} ({lum.type})
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-right">{lum.watts} W</td>
                      <td className="border border-slate-300 px-2 py-1 text-right">{lum.lumens} lm</td>
                      <td className="border border-slate-300 px-2 py-1 text-right">{lum.mountingHeightM.toFixed(2)} m</td>
                      <td className="border border-slate-300 px-2 py-1">
                        {lum.ipIk} · {lum.powerFactor.toFixed(2)}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-right font-bold">{lum.achievedLux} lx</td>
                      <td className="border border-slate-300 px-2 py-1">
                        {lum.category === 'vial' ? 'DGE/MEM' : 'EM.010'} ({lum.requiredLux})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom Split: Diagrama Unifilar SVG + Resultados de Memoria de Cálculo */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-7 border border-slate-400 p-3 bg-white">
                <svg
                  ref={unifilarSvgRef}
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 640 245"
                  className="w-full h-auto block bg-white"
                  role="img"
                  aria-label="Diagrama unifilar de conexiones CNE Perú"
                >
                  <rect x="0" y="0" width="640" height="245" fill="#ffffff" />
                  <text x="12" y="18" fontFamily="IBM Plex Mono, monospace" fontSize="10.2" fontWeight="700" fill="#111827">
                    ESQUEMA UNIFILAR — AE-01/02 → SE-01 (60/22.9kV) → TG 220V ~ 60Hz
                  </text>

                  {/* Upstream Wind + Substation Link Box */}
                  <rect x="260" y="29" width="366" height="44" fill="#f0f9ff" stroke="#0284c7" strokeWidth="1.2" />
                  <text x="270" y="45" fontFamily="IBM Plex Mono, monospace" fontSize="8" fontWeight="700" fill="#0369a1">
                    GENERACIÓN Y AT/MT: AE-01 &amp; AE-02 (2×2.0 MW · 690V)
                  </text>
                  <text x="270" y="58" fontFamily="IBM Plex Mono, monospace" fontSize="7.6" fill="#334155">
                    → SE-01 TP-01 (10/12.5 MVA · 60/22.9/10kV) → Red AT Barrio
                  </text>
                  <text x="270" y="69" fontFamily="IBM Plex Mono, monospace" fontSize="7.2" fill="#475569">
                    Protección patio: 52-SF6 · Seccionador 89 · Pararrayos ZnO
                  </text>

                  {/* Feeder */}
                  <line x1="48" y1="45" x2="48" y2="112" stroke="#111827" strokeWidth="2.2" />
                  <circle cx="48" cy="48" r="11" fill="#ffffff" stroke="#111827" strokeWidth="1.6" />
                  <text x="48" y="51" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fontWeight="700" fill="#111827">
                    kWh
                  </text>
                  <text x="68" y="51" fontFamily="IBM Plex Mono, monospace" fontSize="8.8" fill="#111827">
                    Acometida 2×10 mm² NHX-90
                  </text>

                  {/* ITM General */}
                  <path d="M 48 72 Q 59 80 48 88" fill="none" stroke="#dc2626" strokeWidth="2" />
                  <text x="68" y="84" fontFamily="IBM Plex Mono, monospace" fontSize="8.8" fontWeight="700" fill="#dc2626">
                    ITM General 2×40 A (10 kA)
                  </text>

                  {/* Busbar */}
                  <line x1="44" y1="112" x2="608" y2="112" stroke="#111827" strokeWidth="2.8" />

                  {[
                    { x: 44, label: 'C-1 (TD-1)', desc: '2×15A · ID 30mA', wire: '2×2.5mm² TW', load: `${c1Watts} W Casa 1`, color: '#dc2626' },
                    { x: 123, label: 'C-2 (TD-2)', desc: '2×15A · ID 30mA', wire: '2×2.5mm² TW', load: `${c2Watts} W Casa 2`, color: '#dc2626' },
                    { x: 202, label: 'C-3 (TD-3)', desc: '2×15A · ID 30mA', wire: '2×2.5mm² TW', load: `${c3Watts} W Casa 3`, color: '#dc2626' },
                    { x: 281, label: 'C-GEN (GE-01)', desc: '220V · 1800RPM', wire: '2×4mm² NYY', load: `${leyWatts} W Calamina`, color: '#d97706' },
                    { x: 360, label: 'C-AV (T-AV)', desc: '2×20A · ID 30mA', wire: '2×4mm² NYY+T', load: `${avWatts} W Galpón`, color: '#b45309' },
                    { x: 439, label: 'C-AP (Vial)', desc: '2×20A · Fotocelda', wire: '2×4mm² NYY+T', load: `${apWatts} W ${apLums.length} Postes`, color: '#0369a1' },
                    { x: 518, label: 'C-DEP (T-CD)', desc: '2×20A · ID 30mA', wire: '2×4mm² NYY+T', load: `${canchaWatts} W Cancha`, color: '#15803d' },
                    { x: 597, label: 'C-EV (T-EV)', desc: '3×100A · Tipo B', wire: '3×16mm² N2XOH', load: `${(evTotalWatts / 1000).toFixed(2)}kW EV`, color: '#059669' },
                  ].map((br) => (
                    <g key={br.label}>
                      <line x1={br.x} y1="112" x2={br.x} y2="178" stroke={br.color} strokeWidth="1.8" />
                      <path d={`M ${br.x} 130 Q ${br.x + 9} 138 ${br.x} 146`} fill="none" stroke={br.color} strokeWidth="1.8" />
                      <polygon points={`${br.x - 4},176 ${br.x + 4},176 ${br.x},184`} fill={br.color} />
                      <text x={br.x} y="198" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fontWeight="700" fill={br.color}>
                        {br.label}
                      </text>
                      <text x={br.x} y="211" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.8" fill="#334155">
                        {br.desc}
                      </text>
                      <text x={br.x} y="223" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="5.8" fill="#334155">
                        {br.wire}
                      </text>
                      <text x={br.x} y="235" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.4" fontWeight="700" fill="#111827">
                        {br.load}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              <div className="lg:col-span-5 border border-slate-400 p-4 bg-slate-50 space-y-2.5 text-xs">
                <h4 className="font-mono font-bold text-slate-950 text-xs border-b border-slate-300 pb-1.5">
                  MEMORIA DE CÁLCULO (CALCULADORA LUMÍNICA)
                </h4>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-[11px] tabular-nums">
                  <div>Dimensiones:</div>
                  <div className="font-bold text-right">
                    {calcResult.input.length} m × {calcResult.input.width} m
                  </div>
                  <div>Área (S):</div>
                  <div className="font-bold text-right">{calcResult.areaSqm} m²</div>
                  <div>Altura montaje (h):</div>
                  <div className="font-bold text-right">{calcResult.mountingHeight} m</div>
                  <div>Índice del local (K):</div>
                  <div className="font-bold text-right">{calcResult.roomIndexK}</div>
                  <div>Factor Util. / Mant.:</div>
                  <div className="font-bold text-right">
                    {calcResult.utilizationFactor} / {calcResult.maintenanceFactor}
                  </div>
                  <div>Flujo total (ΦT):</div>
                  <div className="font-bold text-right">
                    {calcResult.totalLumensRequired.toLocaleString('es-PE')} lm
                  </div>
                  <div>Luminarias ({calcResult.cols}×{calcResult.rows}):</div>
                  <div className="font-bold text-red-700 text-right">
                    {calcResult.finalCount} und. ({calcResult.lumensPerUnit} lm c/u)
                  </div>
                  <div>Iluminancia lograda:</div>
                  <div className="font-bold text-right">
                    {calcResult.achievedLux} lx (Req. {calcResult.requiredLux} lx)
                  </div>
                  <div>Carga / Circuito:</div>
                  <div className="font-bold text-right">
                    {calcResult.totalWatts} W · ITM {calcResult.recommendedBreakerAmps}A
                  </div>
                </div>
                <div className="border-t border-slate-300 pt-2 text-[10.5px] text-slate-700">
                  {calcResult.normArticle}
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};
