import {
  CalcEnvironmentId,
  FIXTURE_PRESETS,
  FixturePreset,
  ROOM_PRESETS,
} from '../data/lightingData';

export interface LumenCalcInput {
  width: number; // Ancho (m)
  length: number; // Largo (m)
  mountingHeight: number; // Altura de montaje h (m)
  requiredLux: number; // Nivel de lux requerido (lx)
  maintenanceFactor: number; // Factor de mantenimiento (Fm)
  lumensPerUnit: number; // Flujo luminoso por luminaria (lm)
  roomType: CalcEnvironmentId;
  fixtureType: FixturePreset['id'];
}

export interface LumenCalcResult {
  input: LumenCalcInput;
  areaSqm: number;
  mountingHeight: number;
  roomIndexK: number;
  utilizationFactor: number;
  maintenanceFactor: number;
  requiredLux: number;
  totalLumensRequired: number;
  theoreticalCount: number;
  cols: number;
  rows: number;
  finalCount: number;
  spacingX: number;
  spacingY: number;
  wallOffsetX: number;
  wallOffsetY: number;
  achievedLux: number;
  totalWatts: number;
  powerDensity: number; // W/m2
  maxWattsPerSqm: number;
  compliantLux: boolean;
  compliantEfficiency: boolean;
  estimatedCostSoles: number;
  recommendedBreakerAmps: number;
  wireGaugeMm2: string;
  normArticle: string;
  modelName: string;
  lumensPerUnit: number;
  wattsPerUnit: number;
  positions: { x: number; y: number }[];
}

export function calculateLumenMethod(raw: LumenCalcInput): LumenCalcResult {
  const width = Math.max(1.5, Math.min(60, Number(raw.width) || 4));
  const length = Math.max(1.5, Math.min(80, Number(raw.length) || 5));
  const mountingHeight = Math.max(0.8, Math.min(18, Number(raw.mountingHeight) || 2.0));
  const requiredLux = Math.max(5, Math.min(2000, Number(raw.requiredLux) || 200));
  const maintenanceFactor = Math.max(0.4, Math.min(0.95, Number(raw.maintenanceFactor) || 0.8));
  const lumensPerUnit = Math.max(200, Math.min(50000, Number(raw.lumensPerUnit) || 1800));

  const room = ROOM_PRESETS[raw.roomType];
  const fixture = FIXTURE_PRESETS[raw.fixtureType];

  const areaSqm = width * length;

  // Índice del local K = (a * b) / (h * (a + b))
  const roomIndexK = (width * length) / (mountingHeight * (width + length));

  // Factor de utilización (Fu) calibrado según curva típica del índice K
  const kCurveFactor = Math.min(1.16, Math.max(0.55, 0.56 + 0.36 * (1 - Math.exp(-0.95 * roomIndexK))));
  const utilizationFactor = Number(
    Math.min(0.86, fixture.baseUtilization * (kCurveFactor / 0.84)).toFixed(2)
  );

  // Flujo luminoso total requerido: Phi_T = (E * S) / (Fu * Fm)
  const totalLumensRequired = (requiredLux * areaSqm) / (utilizationFactor * maintenanceFactor);
  const theoreticalCount = totalLumensRequired / lumensPerUnit;

  // Distribución geométrica simétrica respetando relación de espaciamiento máxima (S/h)
  const minCountForLumen = Math.max(1, Math.ceil(theoreticalCount));
  const minColsForSpacing = Math.max(1, Math.ceil(width / (mountingHeight * fixture.maxSpacingRatio)));
  const minRowsForSpacing = Math.max(1, Math.ceil(length / (mountingHeight * fixture.maxSpacingRatio)));

  let bestCols = minColsForSpacing;
  let bestRows = minRowsForSpacing;
  let bestTotal = bestCols * bestRows;

  if (bestTotal < minCountForLumen) {
    let minDiff = Infinity;
    for (let c = minColsForSpacing; c <= 16; c++) {
      for (let r = minRowsForSpacing; r <= 16; r++) {
        const tot = c * r;
        if (tot >= minCountForLumen) {
          const aspectErr = Math.abs(width / c - length / r);
          const score = tot * 10 + aspectErr;
          if (score < minDiff) {
            minDiff = score;
            bestCols = c;
            bestRows = r;
            bestTotal = tot;
          }
        }
      }
    }
  } else {
    const aspectRatio = width / length;
    if (bestTotal > 1) {
      const cEst = Math.max(minColsForSpacing, Math.round(Math.sqrt(bestTotal * aspectRatio)));
      const rEst = Math.max(minRowsForSpacing, Math.ceil(bestTotal / cEst));
      if (cEst * rEst >= minCountForLumen && cEst * rEst <= bestTotal) {
        bestCols = cEst;
        bestRows = rEst;
        bestTotal = cEst * rEst;
      }
    }
  }

  const finalCount = bestCols * bestRows;
  const spacingX = width / bestCols;
  const spacingY = length / bestRows;
  const wallOffsetX = spacingX / 2;
  const wallOffsetY = spacingY / 2;

  const positions: { x: number; y: number }[] = [];
  for (let r = 0; r < bestRows; r++) {
    for (let c = 0; c < bestCols; c++) {
      positions.push({
        x: wallOffsetX + c * spacingX,
        y: wallOffsetY + r * spacingY,
      });
    }
  }

  const achievedLux = Math.round(
    (finalCount * lumensPerUnit * utilizationFactor * maintenanceFactor) / areaSqm
  );

  // Scale wattage proportionally if custom lumens differs significantly from preset
  const wattsPerUnit = Math.max(
    5,
    Math.round(fixture.wattsPerUnit * (lumensPerUnit / fixture.lumensPerUnit))
  );
  const totalWatts = finalCount * wattsPerUnit;
  const powerDensity = Number((totalWatts / areaSqm).toFixed(2));
  const compliantLux = achievedLux >= requiredLux;
  const compliantEfficiency = powerDensity <= room.maxWattsPerSqm;
  const estimatedCostSoles = finalCount * fixture.priceSoles;

  const currentAmps = totalWatts / (220 * 0.92);
  const recommendedBreakerAmps = currentAmps > 12 ? 20 : 15;
  const wireGaugeMm2 = currentAmps > 12 ? '2 x 4.0 mm² TW-80' : '2 x 2.5 mm² TW-80';

  return {
    input: {
      width,
      length,
      mountingHeight,
      requiredLux,
      maintenanceFactor,
      lumensPerUnit,
      roomType: raw.roomType,
      fixtureType: raw.fixtureType,
    },
    areaSqm: Number(areaSqm.toFixed(2)),
    mountingHeight: Number(mountingHeight.toFixed(2)),
    roomIndexK: Number(roomIndexK.toFixed(2)),
    utilizationFactor,
    maintenanceFactor: Number(maintenanceFactor.toFixed(2)),
    requiredLux,
    totalLumensRequired: Math.round(totalLumensRequired),
    theoreticalCount: Number(theoreticalCount.toFixed(2)),
    cols: bestCols,
    rows: bestRows,
    finalCount,
    spacingX: Number(spacingX.toFixed(2)),
    spacingY: Number(spacingY.toFixed(2)),
    wallOffsetX: Number(wallOffsetX.toFixed(2)),
    wallOffsetY: Number(wallOffsetY.toFixed(2)),
    achievedLux,
    totalWatts,
    powerDensity,
    maxWattsPerSqm: room.maxWattsPerSqm,
    compliantLux,
    compliantEfficiency,
    estimatedCostSoles,
    recommendedBreakerAmps,
    wireGaugeMm2,
    normArticle: room.normArticle,
    modelName: fixture.modelName,
    lumensPerUnit,
    wattsPerUnit,
    positions,
  };
}
