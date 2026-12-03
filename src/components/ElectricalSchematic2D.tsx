import React, { useRef, useState } from 'react';
import { Download, Printer, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { HOUSES, LUMINAIRES } from '../data/lightingData';
import { LumenCalcResult } from '../utils/lumenCalculator';
import { exportNeighborhoodPdf } from '../utils/pdfExporter';

interface ElectricalSchematic2DProps {
  calcResult: LumenCalcResult;
  luminaireStates: Record<string, boolean>;
}

const SCALE = 26;
const WORLD_Z_MIN = -6.2;

function toSvgX(wx: number): number {
  return 590 + wx * SCALE;
}

function toSvgY(wz: number): number {
  return 48 + (wz - WORLD_Z_MIN) * SCALE;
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
  const apLums = LUMINAIRES.filter((l) => l.houseId === 'calle');
  const apWatts = apLums.reduce((s, l) => s + l.watts, 0);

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
      desc: 'Casa de LEYDER (Focos Incandescentes vía Grupo Electrógeno)',
      count: 2,
      watts: leyWatts,
      demandFactor: 1.0,
      maxDemandW: leyWatts,
      amps: (leyWatts / (220 * 1.0)).toFixed(2),
      itm: '2×15 A + AVR 1800 RPM',
      cable: 'Acometida 2×4.0 mm² NYY desde GE-01',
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
  ];

  const totalInstalledW = circuitSummary.reduce((acc, c) => acc + c.watts, 0);
  const totalPoints = LUMINAIRES.length;
  const totalAmps = (totalInstalledW / (220 * 0.94)).toFixed(2);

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
                  Mundo 3D Mejía SAC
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
                  El proyecto <strong>Mundo 3D Mejía SAC</strong> comprende el diseño luminotécnico y eléctrico en baja tensión (220V monofásico, 60Hz) de un conjunto residencial compuesto por tres viviendas unifamiliares de un nivel (5.20 m × 5.20 m cada una) y su sistema de alumbrado público vial LED sobre calzada asfaltada y veredas peatonales.
                </p>
                <p>
                  Cada vivienda cuenta con su respectivo Tablero de Distribución empotrado (<strong>TD-1, TD-2 y TD-3</strong>) alimentado desde el Tablero General (<strong>TG</strong>) mediante alimentador subterráneo protegido con interruptores termomagnéticos (ITM) e interruptores diferenciales de alta sensibilidad (30 mA) para protección de las personas.
                </p>
              </div>

              <div className="border border-slate-300 p-4 space-y-2 bg-slate-50">
                <h4 className="font-mono font-bold text-slate-950 text-sm">
                  2. BASE NORMATIVA APLICADA (PERÚ)
                </h4>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong>Código Nacional de Electricidad - Utilización (CNE):</strong> Reglas de dimensionamiento de circuitos derivados (2×2.5 mm² TW-80 mínimo para alumbrado), caída de tensión ≤ 2.5% y puesta a tierra (Sección 060).
                  </li>
                  <li>
                    <strong>Reglamento Nacional de Edificaciones — Norma EM.010:</strong> Niveles mínimos de iluminancia en interiores (Dormitorios 100–150 lx, Salas 200 lx, Cocinas 200–300 lx) y densidad máxima de potencia.
                  </li>
                  <li>
                    <strong>Norma Técnica DGE/MEM Alumbrado de Vías Públicas:</strong> Iluminancia media de 10–15 lx mínimos y uniformidad ≥ 0.40 en vías locales residenciales mediante luminarias LED viales de 70 W.
                  </li>
                </ul>
              </div>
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
              <span>PROYECTO: MUNDO 3D MEJÍA SAC</span>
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

              {/* Outer Overall Dimension Line (Top) */}
              <line x1={toSvgX(-10.8)} y1="38" x2={toSvgX(10.8)} y2="38" stroke="#0369a1" strokeWidth="1.2" />
              <line x1={toSvgX(-10.8)} y1="32" x2={toSvgX(-10.8)} y2="44" stroke="#0369a1" strokeWidth="1.2" />
              <line x1={toSvgX(10.8)} y1="32" x2={toSvgX(10.8)} y2="44" stroke="#0369a1" strokeWidth="1.2" />
              <text x={toSvgX(0)} y="33" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fontWeight="700" fill="#0369a1">
                FRENTE TOTAL DEL CONJUNTO: 21.60 m (3 LOTES DE 5.20 m × 5.20 m + RETIROS)
              </text>

              {/* Street & Sidewalks */}
              <rect x={toSvgX(-16.5)} y={toSvgY(1.4)} width={33 * SCALE} height={1.6 * SCALE} fill="#f8fafc" stroke="#475569" strokeWidth="1.2" />
              <text x={toSvgX(-16.0)} y={toSvgY(2.25)} fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fill="#475569">
                VEREDA NORTE (1.60 m)
              </text>

              <rect x={toSvgX(-16.5)} y={toSvgY(3.0)} width={33 * SCALE} height={5.6 * SCALE} fill="#f1f5f9" stroke="#111827" strokeWidth="1.5" />
              <line x1={toSvgX(-16.2)} y1={toSvgY(5.8)} x2={toSvgX(16.2)} y2={toSvgY(5.8)} stroke="#64748b" strokeWidth="1.5" strokeDasharray="14 10" />
              <text x={toSvgX(0)} y={toSvgY(5.45)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="10" fontWeight="600" fill="#334155">
                PISTA ASFALTADA RESIDENCIAL (ANCHO 5.60 m) — INTERDISTANCIA POSTES 7.00 m
              </text>

              {/* Pole Spacing Dimensions */}
              {[-10.5, -3.5, 3.5].map((px, idx) => (
                <g key={`pdim-${idx}`}>
                  <line x1={toSvgX(px)} y1={toSvgY(4.4)} x2={toSvgX(px + 7.0)} y2={toSvgY(4.4)} stroke="#0369a1" strokeWidth="1" strokeDasharray="3 3" />
                  <text x={toSvgX(px + 3.5)} y={toSvgY(4.25)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fill="#0369a1">
                    7.00 m
                  </text>
                </g>
              ))}

              {/* Crosswalk */}
              {Array.from({ length: 6 }).map((_, i) => (
                <rect key={`cw-${i}`} x={toSvgX(-4.6)} y={toSvgY(3.3 + i * 0.85)} width={1.0 * SCALE} height={0.45 * SCALE} fill="none" stroke="#64748b" strokeWidth="1" />
              ))}

              <rect x={toSvgX(-16.5)} y={toSvgY(8.6)} width={33 * SCALE} height={1.6 * SCALE} fill="#f8fafc" stroke="#475569" strokeWidth="1.2" />
              <text x={toSvgX(-16.0)} y={toSvgY(9.55)} fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fill="#475569">
                VEREDA SUR + LÍNEA ALTA TENSIÓN (SEIN)
              </text>

              {/* HV Lattice Towers & Overhead Line */}
              <line x1={toSvgX(-16.5)} y1={toSvgY(9.65)} x2={toSvgX(16.5)} y2={toSvgY(9.65)} stroke="#0f172a" strokeWidth="1.2" strokeDasharray="8 4" />
              {[-15.5, -5.2, 5.2, 15.5].map((tx, idx) => (
                <g key={`hv-${idx}`}>
                  <rect x={toSvgX(tx) - 8} y={toSvgY(9.65) - 8} width="16" height="16" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.4" />
                  <line x1={toSvgX(tx) - 8} y1={toSvgY(9.65) - 8} x2={toSvgX(tx) + 8} y2={toSvgY(9.65) + 8} stroke="#0284c7" strokeWidth="1" />
                  <line x1={toSvgX(tx) + 8} y1={toSvgY(9.65) - 8} x2={toSvgX(tx) - 8} y2={toSvgY(9.65) + 8} stroke="#0284c7" strokeWidth="1" />
                  <text x={toSvgX(tx)} y={toSvgY(9.65) + 20} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fontWeight="700" fill="#0369a1">
                    TORRE AT
                  </text>
                </g>
              ))}

              {/* Casa de LEYDER (South side across street) + Grupo Electrógeno GE-01 */}
              <g>
                <rect x={toSvgX(-2.4)} y={toSvgY(11.4)} width={4.8 * SCALE} height={4.8 * SCALE} fill="#ffffff" stroke="#111827" strokeWidth="2.8" />
                <line x1={toSvgX(0.3)} y1={toSvgY(11.4)} x2={toSvgX(0.3)} y2={toSvgY(12.4)} stroke="#111827" strokeWidth="2" />
                <line x1={toSvgX(0.3)} y1={toSvgY(13.5)} x2={toSvgX(0.3)} y2={toSvgY(16.2)} stroke="#111827" strokeWidth="2" />
                <text x={toSvgX(-1.05)} y={toSvgY(12.2)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fontWeight="600" fill="#475569">
                  DORM.
                </text>
                <text x={toSvgX(1.35)} y={toSvgY(12.2)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fontWeight="600" fill="#475569">
                  BAÑO
                </text>
                <text x={toSvgX(0)} y={toSvgY(16.95)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fontWeight="700" fill="#0369a1">
                  CASA DE LEYDER (4.80 m × 4.80 m) — LETRERO 3D "LEYDER"
                </text>
                {/* Bed & Bath schematic outlines */}
                <rect x={toSvgX(-1.8)} y={toSvgY(13.4)} width={1.3 * SCALE} height={1.85 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />
                <rect x={toSvgX(1.35)} y={toSvgY(14.5)} width={0.45 * SCALE} height={0.55 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />
                <rect x={toSvgX(0.65)} y={toSvgY(14.6)} width={0.45 * SCALE} height={0.4 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />

                {/* Grupo Electrógeno GE-01 + feeder cable */}
                <rect x={toSvgX(3.05)} y={toSvgY(12.85)} width={1.5 * SCALE} height={1.1 * SCALE} fill="#fef3c7" stroke="#b45309" strokeWidth="1.8" />
                <text x={toSvgX(3.8)} y={toSvgY(13.45)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fontWeight="700" fill="#92400e">
                  GE-01
                </text>
                <text x={toSvgX(3.8)} y={toSvgY(14.5)} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fontWeight="600" fill="#92400e">
                  220V · 60Hz · 1800 RPM
                </text>
                <line x1={toSvgX(3.05)} y1={toSvgY(13.4)} x2={toSvgX(2.4)} y2={toSvgY(13.4)} stroke="#b45309" strokeWidth="2.2" strokeDasharray="4 2" />
                <path d={renderArcConduit(toSvgX(2.4), toSvgY(13.4), toSvgX(1.35), toSvgY(13.8), 10)} fill="none" stroke="#dc2626" strokeWidth="1.3" />
                <path d={renderArcConduit(toSvgX(1.35), toSvgY(13.8), toSvgX(-1.05), toSvgY(13.7), -12)} fill="none" stroke="#dc2626" strokeWidth="1.3" />
              </g>

              {/* TG + Pozo a Tierra */}
              <g>
                <rect x={toSvgX(-12.8)} y={toSvgY(1.55)} width="24" height="16" fill="#111827" stroke="#111827" strokeWidth="1.5" />
                <rect x={toSvgX(-12.8) + 2} y={toSvgY(1.55) + 2} width="10" height="12" fill="#ffffff" />
                <text x={toSvgX(-12.8) + 12} y={toSvgY(1.55) - 5} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="10" fontWeight="700" fill="#dc2626">
                  TG (220V)
                </text>
                <line x1={toSvgX(-12.5)} y1={toSvgY(1.95)} x2={toSvgX(-12.5)} y2={toSvgY(2.3)} stroke="#15803d" strokeWidth="1.6" />
                <line x1={toSvgX(-12.7)} y1={toSvgY(2.3)} x2={toSvgX(-12.3)} y2={toSvgY(2.3)} stroke="#15803d" strokeWidth="1.8" />
                <line x1={toSvgX(-12.63)} y1={toSvgY(2.4)} x2={toSvgX(-12.37)} y2={toSvgY(2.4)} stroke="#15803d" strokeWidth="1.5" />
                <text x={toSvgX(-12.15)} y={toSvgY(2.45)} fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fill="#15803d">
                  PAT &lt;25Ω
                </text>
              </g>

              {HOUSES.map((h) => (
                <path
                  key={`feed-${h.id}`}
                  d={`M ${toSvgX(-12.5)} ${toSvgY(1.75)} L ${toSvgX(h.boardPos[0])} ${toSvgY(1.75)} L ${toSvgX(h.boardPos[0])} ${toSvgY(h.boardPos[1])}`}
                  fill="none"
                  stroke="#0369a1"
                  strokeWidth="1.4"
                  strokeDasharray="6 4"
                />
              ))}

              {/* Three Houses */}
              {HOUSES.map((house) => {
                const hx = toSvgX(house.centerX - house.width / 2);
                const hz = toSvgY(house.centerZ - house.depth / 2);
                const hw = house.width * SCALE;
                const hd = house.depth * SCALE;

                return (
                  <g key={house.id}>
                    <rect x={hx} y={hz} width={hw} height={hd} fill="#ffffff" stroke="#111827" strokeWidth="3.2" />

                    {/* Acotación individual */}
                    <text x={toSvgX(house.centerX)} y={hz - 8} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="10" fontWeight="700" fill="#111827">
                      {house.name.toUpperCase()} (5.20 m × 5.20 m)
                    </text>

                    {house.rooms.map((rm) => {
                      const rx = toSvgX(rm.xMin);
                      const rz = toSvgY(rm.zMin);
                      const rw = (rm.xMax - rm.xMin) * SCALE;
                      const rd = (rm.zMax - rm.zMin) * SCALE;
                      return (
                        <g key={rm.id}>
                          <rect x={rx} y={rz} width={rw} height={rd} fill="none" stroke="#94a3b8" strokeWidth="0.6" />
                          <text x={rx + rw / 2} y={rz + 15} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="600" fill="#475569">
                            {rm.name.toUpperCase()}
                          </text>
                        </g>
                      );
                    })}

                    {house.id === 'casa1' && (
                      <>
                        <line x1={toSvgX(-8.1)} y1={toSvgY(-5.2)} x2={toSvgX(-8.1)} y2={toSvgY(-3.5)} stroke="#111827" strokeWidth="2.4" />
                        <line x1={toSvgX(-8.1)} y1={toSvgY(-2.55)} x2={toSvgX(-8.1)} y2={toSvgY(-1.6)} stroke="#111827" strokeWidth="2.4" />
                        <line x1={toSvgX(-8.1)} y1={toSvgY(-0.7)} x2={toSvgX(-8.1)} y2={toSvgY(0.0)} stroke="#111827" strokeWidth="2.4" />
                        <line x1={toSvgX(-8.1)} y1={toSvgY(-2.5)} x2={toSvgX(-6.5)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="2.4" />
                        <rect x={toSvgX(-7.45)} y={toSvgY(-4.95)} width={1.3 * SCALE} height={1.85 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />
                        <rect x={toSvgX(-10.05)} y={toSvgY(-1.95)} width={1.25 * SCALE} height={0.8 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />
                        <rect x={toSvgX(-10.35)} y={toSvgY(-4.7)} width={1.7 * SCALE} height={0.75 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />
                      </>
                    )}
                    {house.id === 'casa2' && (
                      <>
                        <line x1={toSvgX(0.1)} y1={toSvgY(-5.2)} x2={toSvgX(0.1)} y2={toSvgY(-4.1)} stroke="#111827" strokeWidth="2.4" />
                        <line x1={toSvgX(0.1)} y1={toSvgY(-3.15)} x2={toSvgX(0.1)} y2={toSvgY(-1.65)} stroke="#111827" strokeWidth="2.4" />
                        <line x1={toSvgX(0.1)} y1={toSvgY(-0.7)} x2={toSvgX(0.1)} y2={toSvgY(0.0)} stroke="#111827" strokeWidth="2.4" />
                        <line x1={toSvgX(-2.6)} y1={toSvgY(-2.5)} x2={toSvgX(-0.8)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="2.4" />
                        <rect x={toSvgX(-2.25)} y={toSvgY(-1.9)} width={1.8 * SCALE} height={1.25 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />
                        <circle cx={toSvgX(1.35)} cy={toSvgY(-1.55)} r={0.56 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />
                      </>
                    )}
                    {house.id === 'casa3' && (
                      <>
                        <line x1={toSvgX(5.6)} y1={toSvgY(-2.5)} x2={toSvgX(7.1)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="2.4" />
                        <line x1={toSvgX(8.0)} y1={toSvgY(-2.5)} x2={toSvgX(9.0)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="2.4" />
                        <line x1={toSvgX(9.9)} y1={toSvgY(-2.5)} x2={toSvgX(10.8)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="2.4" />
                        <line x1={toSvgX(8.2)} y1={toSvgY(-5.2)} x2={toSvgX(8.2)} y2={toSvgY(-2.5)} stroke="#111827" strokeWidth="2.4" />
                        <rect x={toSvgX(6.2)} y={toSvgY(-4.95)} width={1.3 * SCALE} height={1.85 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />
                        <circle cx={toSvgX(6.85)} cy={toSvgY(-1.25)} r={0.56 * SCALE} fill="none" stroke="#94a3b8" strokeWidth="0.9" />
                      </>
                    )}

                    {/* Door Swing */}
                    <rect x={toSvgX(house.doorPos[0] - 0.48)} y={toSvgY(house.doorPos[1]) - 3} width={0.96 * SCALE} height="6" fill="#ffffff" />
                    <line x1={toSvgX(house.doorPos[0] - 0.48)} y1={toSvgY(house.doorPos[1])} x2={toSvgX(house.doorPos[0] - 0.48)} y2={toSvgY(house.doorPos[1] - 0.9)} stroke="#111827" strokeWidth="1.2" />
                    <path d={`M ${toSvgX(house.doorPos[0] - 0.48)} ${toSvgY(house.doorPos[1] - 0.9)} A ${0.9 * SCALE} ${0.9 * SCALE} 0 0 1 ${toSvgX(house.doorPos[0] + 0.42)} ${toSvgY(house.doorPos[1])}`} fill="none" stroke="#64748b" strokeWidth="0.9" strokeDasharray="3 3" />

                    {/* Distribution Board */}
                    <g>
                      <rect x={toSvgX(house.boardPos[0]) - 11} y={toSvgY(house.boardPos[1]) - 5} width="22" height="10" fill="#111827" />
                      <polygon points={`${toSvgX(house.boardPos[0]) - 11},${toSvgY(house.boardPos[1]) + 5} ${toSvgX(house.boardPos[0]) + 11},${toSvgY(house.boardPos[1]) - 5} ${toSvgX(house.boardPos[0]) + 11},${toSvgY(house.boardPos[1]) + 5}`} fill="#ffffff" stroke="#111827" strokeWidth="1" />
                      <text x={toSvgX(house.boardPos[0])} y={toSvgY(house.boardPos[1]) - 9} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fontWeight="700" fill="#dc2626">
                        {house.boardId}
                      </text>
                    </g>

                    {/* Switches */}
                    {house.switches.map((sw) => (
                      <g key={sw.id}>
                        <circle cx={toSvgX(sw.x)} cy={toSvgY(sw.z)} r="5.5" fill="#ffffff" stroke="#dc2626" strokeWidth="1.5" />
                        <line x1={toSvgX(sw.x) + 3.5} y1={toSvgY(sw.z) - 3.5} x2={toSvgX(sw.x) + 9} y2={toSvgY(sw.z) - 9} stroke="#dc2626" strokeWidth="1.4" />
                        <text x={toSvgX(sw.x) + 11} y={toSvgY(sw.z) - 8} fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill="#dc2626">
                          {sw.type}({sw.label})
                        </text>
                      </g>
                    ))}
                  </g>
                );
              })}

              {/* Conduits */}
              <g stroke="#dc2626" strokeWidth="1.4" fill="none">
                <path d={renderArcConduit(toSvgX(-8.2), toSvgY(-0.25), toSvgX(-9.45), toSvgY(-2.55), 22)} />
                <path d={renderArcConduit(toSvgX(-9.45), toSvgY(-2.55), toSvgX(-6.85), toSvgY(-3.85), -20)} />
                <path d={renderArcConduit(toSvgX(-9.45), toSvgY(-2.55), toSvgX(-6.85), toSvgY(-1.25), 18)} />
                <path d={renderArcConduit(toSvgX(-8.55), toSvgY(-0.22), toSvgX(-8.55), toSvgY(0.14), 10)} strokeDasharray="3 2" />
                <path d={renderArcConduit(toSvgX(-8.0), toSvgY(-2.75), toSvgX(-6.85), toSvgY(-3.85), -14)} strokeDasharray="3 2" />
                <path d={renderArcConduit(toSvgX(-8.0), toSvgY(-0.95), toSvgX(-6.85), toSvgY(-1.25), 12)} strokeDasharray="3 2" />

                <path d={renderArcConduit(toSvgX(0.0), toSvgY(-0.25), toSvgX(1.35), toSvgY(-2.55), -22)} />
                <path d={renderArcConduit(toSvgX(1.35), toSvgY(-2.55), toSvgX(-1.25), toSvgY(-1.25), 18)} />
                <path d={renderArcConduit(toSvgX(-1.25), toSvgY(-1.25), toSvgX(-1.25), toSvgY(-3.85), 18)} />
                <path d={renderArcConduit(toSvgX(0.45), toSvgY(-0.22), toSvgX(0.45), toSvgY(0.14), -10)} strokeDasharray="3 2" />
                <path d={renderArcConduit(toSvgX(0.0), toSvgY(-1.45), toSvgX(-1.25), toSvgY(-1.25), -12)} strokeDasharray="3 2" />
                <path d={renderArcConduit(toSvgX(0.0), toSvgY(-3.2), toSvgX(-1.25), toSvgY(-3.85), 12)} strokeDasharray="3 2" />

                <path d={renderArcConduit(toSvgX(6.0), toSvgY(-0.25), toSvgX(8.2), toSvgY(-1.25), -18)} />
                <path d={renderArcConduit(toSvgX(8.2), toSvgY(-1.25), toSvgX(6.9), toSvgY(-3.85), 18)} />
                <path d={renderArcConduit(toSvgX(8.2), toSvgY(-1.25), toSvgX(9.5), toSvgY(-3.85), -18)} />
                <path d={renderArcConduit(toSvgX(6.45), toSvgY(-0.22), toSvgX(6.3), toSvgY(0.14), 8)} strokeDasharray="3 2" />
                <path d={renderArcConduit(toSvgX(7.55), toSvgY(-2.65), toSvgX(6.9), toSvgY(-3.85), 12)} strokeDasharray="3 2" />
                <path d={renderArcConduit(toSvgX(8.45), toSvgY(-2.65), toSvgX(9.5), toSvgY(-3.85), -12)} strokeDasharray="3 2" />
              </g>

              {/* Street Lighting Feeder */}
              <path d={`M ${toSvgX(-12.5)} ${toSvgY(1.85)} L ${toSvgX(-12.5)} ${toSvgY(2.75)} L ${toSvgX(10.5)} ${toSvgY(2.75)}`} fill="none" stroke="#0369a1" strokeWidth="2" strokeDasharray="10 5" />
              <text x={toSvgX(-7.0)} y={toSvgY(2.62)} fontFamily="IBM Plex Mono, monospace" fontSize="9" fontWeight="600" fill="#0369a1">
                CIRCUITO C-AP: 2×4 mm² NYY + T (DUCTO HDPE 35mm)
              </text>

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
                      <circle cx={cx} cy={cy} r="6.5" fill={isOn ? '#fef3c7' : '#ffffff'} stroke="#0369a1" strokeWidth="2" />
                      <line x1={cx} y1={cy} x2={cx} y2={armEndY} stroke="#0369a1" strokeWidth="2.2" />
                      <rect x={cx - 5.5} y={armEndY - 7} width="11" height="14" rx="2" fill={isOn ? '#f59e0b' : '#ffffff'} stroke="#111827" strokeWidth="1.4" />
                      <text x={cx + 11} y={armEndY + 4} fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill="#0369a1">
                        {lum.code} ({lum.watts}W)
                      </text>
                    </g>
                  );
                }

                if (lum.category === 'braquete') {
                  return (
                    <g key={lum.id}>
                      <circle cx={cx} cy={cy} r="6" fill={isOn ? '#fef08a' : '#ffffff'} stroke="#dc2626" strokeWidth="1.5" />
                      <line x1={cx - 4} y1={cy - 4} x2={cx + 4} y2={cy + 4} stroke="#dc2626" strokeWidth="1.3" />
                      <line x1={cx + 4} y1={cy - 4} x2={cx - 4} y2={cy + 4} stroke="#dc2626" strokeWidth="1.3" />
                      <text x={cx + 9} y={cy + 12} fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="600" fill="#dc2626">
                        {lum.code}({lum.switchLabel})
                      </text>
                    </g>
                  );
                }

                return (
                  <g key={lum.id}>
                    {lum.category === 'panel' ? (
                      <>
                        <rect x={cx - 8} y={cy - 8} width="16" height="16" fill={isOn ? '#fef9c3' : '#ffffff'} stroke="#dc2626" strokeWidth="1.5" />
                        <line x1={cx - 8} y1={cy - 8} x2={cx + 8} y2={cy + 8} stroke="#dc2626" strokeWidth="1.2" />
                        <line x1={cx + 8} y1={cy - 8} x2={cx - 8} y2={cy + 8} stroke="#dc2626" strokeWidth="1.2" />
                      </>
                    ) : lum.category === 'incandescente' ? (
                      <>
                        <circle cx={cx} cy={cy} r="7.5" fill={isOn ? '#fde047' : '#ffffff'} stroke="#b45309" strokeWidth="1.6" />
                        <circle cx={cx} cy={cy} r="2.8" fill="none" stroke="#b45309" strokeWidth="1.3" />
                      </>
                    ) : (
                      <>
                        <circle cx={cx} cy={cy} r="8" fill={isOn ? '#fef9c3' : '#ffffff'} stroke="#dc2626" strokeWidth="1.5" />
                        <line x1={cx - 5.5} y1={cy - 5.5} x2={cx + 5.5} y2={cy + 5.5} stroke="#dc2626" strokeWidth="1.2" />
                        <line x1={cx + 5.5} y1={cy - 5.5} x2={cx - 5.5} y2={cy + 5.5} stroke="#dc2626" strokeWidth="1.2" />
                      </>
                    )}
                    <text x={cx} y={cy + 18} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fontWeight="700" fill="#111827">
                      {lum.code} ({lum.watts}W · {lum.switchLabel})
                    </text>
                  </g>
                );
              })}

              {/* Legend & Title Block on Page 2 */}
              <line x1="20" y1="675" x2="1160" y2="675" stroke="#111827" strokeWidth="1.8" />
              <rect x="20" y="675" width="760" height="165" fill="#ffffff" stroke="#111827" strokeWidth="1.2" />
              <text x="34" y="695" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="700" fill="#111827">
                LEYENDA DE SIMBOLOGÍA ELÉCTRICA NORMALIZADA (CNE - PERÚ)
              </text>

              <g fontFamily="IBM Plex Mono, monospace" fontSize="9.2" fill="#111827">
                <rect x="38" y="712" width="16" height="9" fill="#111827" />
                <text x="64" y="720">TG / TD: Tablero General / Tablero de Distribución</text>

                <rect x="39" y="736" width="14" height="14" fill="#fef9c3" stroke="#dc2626" strokeWidth="1.3" />
                <line x1="39" y1="736" x2="53" y2="750" stroke="#dc2626" strokeWidth="1" />
                <line x1="53" y1="736" x2="39" y2="750" stroke="#dc2626" strokeWidth="1" />
                <text x="64" y="747">Panel LED Empotrable / Adosado</text>

                <circle cx="46" cy="774" r="7" fill="#fef9c3" stroke="#dc2626" strokeWidth="1.3" />
                <line x1="41" y1="769" x2="51" y2="779" stroke="#dc2626" strokeWidth="1" />
                <line x1="51" y1="769" x2="41" y2="779" stroke="#dc2626" strokeWidth="1" />
                <text x="64" y="777">Downlight / Centro de Luz en Techo</text>

                <circle cx="46" cy="804" r="5" fill="#ffffff" stroke="#dc2626" strokeWidth="1.3" />
                <line x1="49" y1="801" x2="54" y2="796" stroke="#dc2626" strokeWidth="1.3" />
                <text x="64" y="807">S / 2S / S3: Interruptor Simple / Doble / Conmutación</text>

                <circle cx="430" cy="716" r="6" fill="#fef3c7" stroke="#0369a1" strokeWidth="1.6" />
                <text x="448" y="720">AP: Poste Alumbrado Público LED 70W (C-AP)</text>

                <line x1="420" y1="744" x2="442" y2="744" stroke="#dc2626" strokeWidth="1.5" />
                <text x="448" y="748">Tubería empotrada PVC-P (2×2.5 mm² TW-80)</text>

                <line x1="420" y1="774" x2="442" y2="774" stroke="#0369a1" strokeWidth="1.6" strokeDasharray="5 3" />
                <text x="448" y="778">Red subterránea / Alimentador (NYY / NHX)</text>

                <text x="420" y="807" fill="#15803d" fontWeight="700">
                  PAT: Pozo a Tierra R &lt; 25 Ω (CNE Sec. 060)
                </text>
              </g>

              <rect x="780" y="675" width="380" height="165" fill="#ffffff" stroke="#111827" strokeWidth="1.2" />
              <line x1="780" y1="712" x2="1160" y2="712" stroke="#111827" strokeWidth="1" />
              <line x1="780" y1="785" x2="1160" y2="785" stroke="#111827" strokeWidth="1" />
              <text x="970" y="698" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="700" fill="#111827">
                MEMBRETE TÉCNICO — MUNDO 3D MEJÍA SAC
              </text>
              <text x="795" y="732" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fontWeight="700" fill="#111827">
                PROYECTO: ILUMINACIÓN RESIDENCIAL Y VIAL (PERÚ)
              </text>
              <text x="795" y="750" fontFamily="IBM Plex Mono, monospace" fontSize="8.8" fill="#334155">
                NORMATIVA: CNE-UTILIZACIÓN / RNE EM.010 / DGE-MEM
              </text>
              <text x="795" y="768" fontFamily="IBM Plex Mono, monospace" fontSize="8.8" fill="#334155">
                ESCALA: 1:50 REFERENCIAL · TENSIÓN: 220V ~ 60Hz
              </text>
              <text x="795" y="806" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fontWeight="700" fill="#dc2626">
                LÁMINA: IE-02 · PLANTA DE ALUMBRADO ACOTADA
              </text>
              <text x="795" y="826" fontFamily="IBM Plex Mono, monospace" fontSize="8.8" fill="#475569">
                CARGA TOTAL: {totalInstalledW} W ({totalPoints} LUMINARIAS) · PÁG. 2/3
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
                  <text x="12" y="18" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="700" fill="#111827">
                    ESQUEMA UNIFILAR — TABLERO GENERAL (TG) 220V ~ 60Hz
                  </text>

                  {/* Feeder */}
                  <line x1="48" y1="45" x2="48" y2="112" stroke="#111827" strokeWidth="2.2" />
                  <circle cx="48" cy="48" r="11" fill="#ffffff" stroke="#111827" strokeWidth="1.6" />
                  <text x="48" y="51" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fontWeight="700" fill="#111827">
                    kWh
                  </text>
                  <text x="68" y="51" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fill="#111827">
                    Acometida 2×10 mm² NHX-90
                  </text>

                  {/* ITM General */}
                  <path d="M 48 72 Q 59 80 48 88" fill="none" stroke="#dc2626" strokeWidth="2" />
                  <text x="68" y="84" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fontWeight="700" fill="#dc2626">
                    ITM General 2×40 A (10 kA)
                  </text>

                  {/* Busbar */}
                  <line x1="48" y1="112" x2="585" y2="112" stroke="#111827" strokeWidth="2.8" />

                  {[
                    { x: 92, label: 'C-1 (TD-1)', desc: '2×15A · ID 30mA', wire: '2×2.5mm² TW-80', load: `${c1Watts} W Casa 01`, color: '#dc2626' },
                    { x: 204, label: 'C-2 (TD-2)', desc: '2×15A · ID 30mA', wire: '2×2.5mm² TW-80', load: `${c2Watts} W Casa 02`, color: '#dc2626' },
                    { x: 316, label: 'C-3 (TD-3)', desc: '2×15A · ID 30mA', wire: '2×2.5mm² TW-80', load: `${c3Watts} W Casa 03`, color: '#dc2626' },
                    { x: 428, label: 'C-GEN (GE-01)', desc: '220V · 60Hz 1800RPM', wire: '2×4mm² NYY', load: `${leyWatts} W Leyder`, color: '#d97706' },
                    { x: 545, label: 'C-AP (Vial)', desc: '2×20A · Fotocelda', wire: '2×4mm² NYY+T', load: `${apWatts} W ${apLums.length} Postes`, color: '#0369a1' },
                  ].map((br) => (
                    <g key={br.label}>
                      <line x1={br.x} y1="112" x2={br.x} y2="178" stroke={br.color} strokeWidth="1.8" />
                      <path d={`M ${br.x} 130 Q ${br.x + 10} 138 ${br.x} 146`} fill="none" stroke={br.color} strokeWidth="1.8" />
                      <polygon points={`${br.x - 4},176 ${br.x + 4},176 ${br.x},184`} fill={br.color} />
                      <text x={br.x} y="198" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fontWeight="700" fill={br.color}>
                        {br.label}
                      </text>
                      <text x={br.x} y="211" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fill="#334155">
                        {br.desc}
                      </text>
                      <text x={br.x} y="223" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fill="#334155">
                        {br.wire}
                      </text>
                      <text x={br.x} y="235" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill="#111827">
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
