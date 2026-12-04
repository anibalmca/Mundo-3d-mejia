import { jsPDF } from 'jspdf';
import { EV_STATION_SPEC, LUMINAIRES } from '../data/lightingData';
import { LumenCalcResult } from './lumenCalculator';

function rasterizeSvgToPng(svgEl: SVGSVGElement, width: number, height: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const serializer = new XMLSerializer();
    let svgString = serializer.serializeToString(svgEl);
    if (!svgString.includes('xmlns="http://www.w3.org/2000/svg"')) {
      svgString = svgString.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('No 2D context'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export async function exportNeighborhoodPdf(
  planSvg: SVGSVGElement | null,
  unifilarSvg: SVGSVGElement | null,
  calcResult: LumenCalcResult
): Promise<void> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 297mm
  const pageH = doc.internal.pageSize.getHeight(); // 210mm

  // ================= PÁGINA 1: CARÁTULA / MEMORIA DESCRIPTIVA Y CUADRO DE DEMANDA =================
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.rect(10, 10, pageW - 20, pageH - 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(185, 28, 28);
  doc.text('EXPEDIENTE TÉCNICO DE INSTALACIONES ELÉCTRICAS E ILUMINACIÓN — PÁGINA 1 DE 3', 16, 20);

  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text('Presentación de planos eléctricos', 16, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Memoria Descriptiva, Cuadro General de Cargas y Cumplimiento Normativo (CNE / RNE EM.010 / DGE-MEM)',
    16,
    37
  );

  doc.setDrawColor(15, 23, 42);
  doc.rect(pageW - 72, 16, 56, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('LÁMINA: IE-01 / MD-01', pageW - 69, 22);
  doc.setFont('helvetica', 'normal');
  doc.text('SISTEMA: 220 V ~ 60 Hz 1F', pageW - 69, 28);
  doc.text('PUESTA A TIERRA: R < 25 Ohm', pageW - 69, 34);

  doc.line(16, 42, pageW - 16, 42);

  // Memoria descriptiva & Normativa
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(16, 47, 128, 56, 'FD');
  doc.rect(150, 47, 131, 56, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1. MEMORIA DESCRIPTIVA DEL PROYECTO', 20, 54);
  doc.text('2. NORMATIVA TÉCNICA APLICADA (PERÚ)', 154, 54);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.0);
  doc.setTextColor(51, 65, 85);
  const descLines = doc.splitTextToSize(
    'El proyecto Presentación de planos eléctricos (Colaboraciones Mejía / Leyder) abarca BT (220V 1F / 380V 3F, 60Hz): 3 viviendas (5.20x5.20m), vivienda calamina (4.80x4.80m) con GE-01, galpón avícola (20x20m), cancha CD-01 (28x18m = 504 m², 4x200W LED), alumbrado vial y Mini Estación Tesla Supercharger EV-01 (6.40x9.20m, 50.0 kW DC); integrado al Parque Eólico (4 MW) y SE-01 (60/22.9kV · 10/12.5 MVA).',
    120
  );
  doc.text(descLines, 20, 61);

  const normLines = doc.splitTextToSize(
    '• CNE Utilización y Suministro (Perú): Circuitos BT en 2x2.5 mm² TW-80, caída <= 2.5%, puesta a tierra (Sec. 060) y carga vehicular EV (Sec. 080, Tipo B).\n• RNE EM.010: Iluminancias mínimas (Dormitorios 100-150 lx, Salas 200 lx, Cocinas 200-300 lx, Estación EV 150-250 lx).\n• DGE/MEM Vías Públicas: Iluminancia 10-15 lx y uniformidad >= 0.40 con LED viales de 70W y 4 reflectores internos en SE-01.',
    123
  );
  doc.text(normLines, 154, 61);

  // Cuadro de demanda
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('3. RESUMEN GENERAL DE CARGAS Y CUADRO DE DEMANDA MÁXIMA (TG — 220V / 60Hz)', 16, 113);

  const cHeaders = ['Circuito', 'Descripción', 'Pts.', 'Pot. Inst.', 'F.D.', 'Máx. Dem.', 'In (A)', 'Protección / Conductor CNE'];
  const cXs = [16, 40, 114, 126, 146, 160, 182, 200];
  let cy = 120;
  doc.setFillColor(15, 23, 42);
  doc.rect(16, cy - 4.5, pageW - 32, 7, 'F');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  cHeaders.forEach((h, i) => doc.text(h, cXs[i] + 1.5, cy));

  const c1W = LUMINAIRES.filter((l) => l.houseId === 'casa1').reduce((s, l) => s + l.watts, 0);
  const c2W = LUMINAIRES.filter((l) => l.houseId === 'casa2').reduce((s, l) => s + l.watts, 0);
  const c3W = LUMINAIRES.filter((l) => l.houseId === 'casa3').reduce((s, l) => s + l.watts, 0);
  const leyW = LUMINAIRES.filter((l) => l.houseId === 'leyder').reduce((s, l) => s + l.watts, 0);
  const avList = LUMINAIRES.filter((l) => l.houseId === 'galpon');
  const avW = avList.reduce((s, l) => s + l.watts, 0);
  const apList = LUMINAIRES.filter((l) => l.houseId === 'calle');
  const apW = apList.reduce((s, l) => s + l.watts, 0);
  const canchaList = LUMINAIRES.filter((l) => l.houseId === 'cancha');
  const canchaW = canchaList.reduce((s, l) => s + l.watts, 0);
  const evList = LUMINAIRES.filter((l) => l.houseId === 'ev');
  const evLightW = evList.reduce((s, l) => s + l.watts, 0);
  const evChargerW = EV_STATION_SPEC.fastDcKw * 1000;
  const evTotalW = evChargerW + evLightW;
  const lightingTotalW = c1W + c2W + c3W + leyW + avW + apW + canchaW + evLightW;
  const totalW = lightingTotalW + evChargerW;
  const totalAmps = (
    lightingTotalW / (220 * 0.96) +
    evTotalW / (Math.sqrt(3) * 380 * 0.96)
  ).toFixed(2);

  const cRows = [
    ['C-1 (TD-1)', 'Alumbrado Interior + Ingreso Casa 01', '4', `${c1W} W`, '1.00', `${c1W} W`, `${(c1W / (220 * 0.92)).toFixed(2)} A`, '2x15A + ID 30mA · 2x2.5mm2 TW-80'],
    ['C-2 (TD-2)', 'Alumbrado Interior + Ingreso Casa 02', '4', `${c2W} W`, '1.00', `${c2W} W`, `${(c2W / (220 * 0.92)).toFixed(2)} A`, '2x15A + ID 30mA · 2x2.5mm2 TW-80'],
    ['C-3 (TD-3)', 'Alumbrado Interior + Ingreso Casa 03', '4', `${c3W} W`, '1.00', `${c3W} W`, `${(c3W / (220 * 0.92)).toFixed(2)} A`, '2x15A + ID 30mA · 2x2.5mm2 TW-80'],
    ['C-GEN (GE-01)', 'Vivienda Calamina (Incandescentes / Grupo)', '2', `${leyW} W`, '1.00', `${leyW} W`, `${(leyW / 220).toFixed(2)} A`, '2x15A + AVR 1800 RPM · 2x4mm2 NYY'],
    ['C-AV (T-AV)', `Galpón Avícola (${avList.length} Incandescentes 150W)`, `${avList.length}`, `${avW} W`, '1.00', `${avW} W`, `${(avW / 220).toFixed(2)} A`, '2x20A + ID 30mA · 2x4.0mm2 NYY+T'],
    ['C-AP (Vial)', `Alumbrado Público Vial ${apList.length} Postes LED`, `${apList.length}`, `${apW} W`, '1.00', `${apW} W`, `${(apW / (220 * 0.96)).toFixed(2)} A`, '2x20A + Fotocelda · 2x4.0mm2 NYY+T'],
    ['C-DEP (T-CD)', `Cancha Sintética CD-01 (${canchaList.length} Reflectores 200W)`, `${canchaList.length}`, `${canchaW} W`, '1.00', `${canchaW} W`, `${(canchaW / (220 * 0.96)).toFixed(2)} A`, '2x20A + ID 30mA · 2x4.0mm2 NYY+T'],
    ['C-EV (T-EV)', `Estación Carga Rápida EV-01 (50kW DC + ${evList.length} LED)`, `${evList.length}`, `${evTotalW} W`, '1.00', `${evTotalW} W`, `${(evTotalW / (Math.sqrt(3) * 380 * 0.96)).toFixed(2)} A`, '3x100A + Tipo B · 3x16mm2 N2XOH+T'],
  ];

  cy += 6.0;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  cRows.forEach((r, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(16, cy - 3.8, pageW - 32, 5.4, 'F');
    }
    doc.setTextColor(15, 23, 42);
    r.forEach((val, i) => doc.text(val, cXs[i] + 1.5, cy));
    cy += 5.4;
  });

  doc.setFillColor(226, 232, 240);
  doc.rect(16, cy - 3.8, pageW - 32, 6.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.text('TOTAL GENERAL CONJUNTO (BT + EV)', 17.5, cy);
  doc.text(`${LUMINAIRES.length}`, cXs[2] + 1.5, cy);
  doc.text(`${totalW} W`, cXs[3] + 1.5, cy);
  doc.text('1.00', cXs[4] + 1.5, cy);
  doc.text(`${totalW} W`, cXs[5] + 1.5, cy);
  doc.text(`${totalAmps} A`, cXs[6] + 1.5, cy);
  doc.text('Acometida 2x10mm2 + 3x16mm2 N2XOH + PAT', cXs[7] + 1.5, cy);

  cy += 8.2;
  doc.setFillColor(240, 249, 255);
  doc.setDrawColor(14, 116, 144);
  doc.rect(16, cy - 4.2, pageW - 32, 10.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.setTextColor(3, 105, 161);
  doc.text('4. SISTEMA DE GENERACIÓN EÓLICA Y SUBESTACIÓN ELÉCTRICA SE-01 (CNE - SUMINISTRO):', 19, cy);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(15, 23, 42);
  doc.text(
    'AE-01 & AE-02 (2 x 2.0 MW = 4.0 MW · 690V AC / 60Hz) -> Tramo 1 Aéreo -> SE-01 (28x29m = 812 m², Trafo 10/12.5 MVA, 60/22.9/10 kV, SF6, SCADA, 4 Ref. LED int.) -> Tramo 2 Corredor AT.',
    19,
    cy + 4.4
  );

  // ================= PÁGINA 2: PLANO ARQUITECTÓNICO Y DISTRIBUCIÓN 2D ACOTADA =================
  if (planSvg) {
    doc.addPage('a4', 'landscape');
    try {
      const pngData = await rasterizeSvgToPng(planSvg, 2360, 1720);
      const margin = 7;
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;
      const ratio = 1180 / 860;
      let imgW = maxW;
      let imgH = imgW / ratio;
      if (imgH > maxH) {
        imgH = maxH;
        imgW = imgH * ratio;
      }
      doc.addImage(pngData, 'PNG', (pageW - imgW) / 2, (pageH - imgH) / 2, imgW, imgH);
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.text('Plano Eléctrico 2D Acotado - Presentación de planos eléctricos', 16, 20);
    }
  }

  // ================= PÁGINA 3: CUADRO DETALLADO LUMINARIA POR LUMINARIA + UNIFILAR + MEMORIA CÁLCULO =================
  doc.addPage('a4', 'landscape');
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.rect(8, 8, pageW - 16, pageH - 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(185, 28, 28);
  doc.text('PÁGINA 3 DE 3 — CUADRO DETALLADO DE LUMINARIAS, UNIFILAR Y MEMORIA DE CÁLCULO', 13, 14.5);
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Especificación Técnica Luminaria por Luminaria — Presentación de planos eléctricos', 13, 20);

  const headers = ['Cód.', 'Ubicación', 'Modelo / Tipo', 'Pot.', 'Flujo', 'Mont.', 'IP/IK · FP', 'Lux Calc.', 'Normativa'];
  const colXs = [13, 28, 69, 128, 141, 158, 173, 206, 226];
  let y = 26.5;
  doc.setFillColor(15, 23, 42);
  doc.rect(13, y - 3.6, pageW - 26, 5.2, 'F');
  doc.setFontSize(7.1);
  doc.setTextColor(255, 255, 255);
  headers.forEach((h, i) => doc.text(h, colXs[i] + 1, y));

  y += 4.0;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.85);
  LUMINAIRES.forEach((lum, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(13, y - 2.3, pageW - 26, 3.1, 'F');
    }
    doc.setTextColor(15, 23, 42);
    const row = [
      lum.code,
      `${lum.houseLabel} · ${lum.roomLabel}`.slice(0, 24),
      `${lum.model} (${lum.type})`.slice(0, 34),
      `${lum.watts}W`,
      `${lum.lumens}lm`,
      `${lum.mountingHeightM.toFixed(2)}m`,
      `${lum.ipIk} · ${lum.powerFactor.toFixed(2)}`,
      `${lum.achievedLux} lx`,
      `${lum.category === 'vial' ? 'DGE/MEM' : 'EM.010'} (${lum.requiredLux})`.slice(0, 26),
    ];
    row.forEach((cell, i) => doc.text(cell, colXs[i] + 1, y));
    y += 3.1;
  });

  // Lower half of Page 3: Unifilar SVG (left) + Memoria de Cálculo (right)
  const lowerY = y + 2.2;
  if (unifilarSvg) {
    try {
      const uniPng = await rasterizeSvgToPng(unifilarSvg, 1280, 490);
      doc.addImage(uniPng, 'PNG', 13, lowerY, 156, 54);
    } catch {
      // ignore
    }
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(148, 163, 184);
  doc.rect(173, lowerY, pageW - 186, 54, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text('MEMORIA DE CÁLCULO (CALCULADORA LUMÍNICA)', 177, lowerY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const calcLines = [
    `Dimensiones: ${calcResult.input.length} m × ${calcResult.input.width} m (S = ${calcResult.areaSqm} m²)`,
    `Altura de montaje útil (h): ${calcResult.mountingHeight} m`,
    `Índice del local (K): ${calcResult.roomIndexK}  |  Fu = ${calcResult.utilizationFactor}  |  Fm = ${calcResult.maintenanceFactor}`,
    `Flujo luminoso total requerido (PhiT): ${calcResult.totalLumensRequired.toLocaleString('es-PE')} lm`,
    `Luminaria: ${calcResult.lumensPerUnit} lm/u · Malla ${calcResult.cols}×${calcResult.rows} = ${calcResult.finalCount} und.`,
    `Iluminancia lograda: ${calcResult.achievedLux} lx (Obj: ${calcResult.requiredLux} lx)`,
    `Carga: ${calcResult.totalWatts} W (${calcResult.powerDensity} W/m²) · ITM ${calcResult.recommendedBreakerAmps}A · ${calcResult.wireGaugeMm2}`,
    `Norma: ${calcResult.normArticle}`,
  ];
  calcLines.forEach((line, idx) => {
    doc.text(line, 177, lowerY + 12 + idx * 5.4);
  });

  doc.save('Expediente_Electrico_Mundo_3D_Mejia_SAC.pdf');
}
