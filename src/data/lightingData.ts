export type LuminaireCategory =
  | 'panel'
  | 'downlight'
  | 'braquete'
  | 'vial'
  | 'incandescente'
  | 'reflector';

export interface LuminaireSpec {
  id: string;
  code: string;
  houseId: 'casa1' | 'casa2' | 'casa3' | 'leyder' | 'galpon' | 'calle' | 'cancha' | 'ev';
  houseLabel: string;
  roomLabel: string;
  name: string;
  model: string;
  type: string;
  category: LuminaireCategory;
  watts: number;
  lumens: number;
  kelvin: number;
  kelvinLabel: string;
  cri: number;
  ipIk: string;
  powerFactor: number;
  mountingHeightM: number;
  requiredLux: string;
  achievedLux: number;
  normBody: string;
  normRef: string;
  priceSoles: number;
  circuitId: string;
  switchLabel: string;
  switchType: 'simple' | 'doble' | 'conmutacion' | 'fotocelda';
  position: [number, number, number];
  targetPosition?: [number, number, number];
  lightColorHex: string;
  description: string;
}

export interface GeneratorSpec {
  id: string;
  code: string;
  name: string;
  model: string;
  voltage: string;
  frequency: string;
  rpm: string;
  engineType: string;
  primePower: string;
  functionDesc: string;
  normRef: string;
  priceSoles: number;
}

export interface HighVoltageTowerSpec {
  id: string;
  code: string;
  name: string;
  voltageLevel: string;
  structureType: string;
  insulators: string;
  conductors: string;
  normRef: string;
  description: string;
}

export const GENERATOR_SPEC: GeneratorSpec = {
  id: 'gen-leyder',
  code: 'GE-01',
  name: 'Grupo Electrógeno Diésel Monofásico / Trifásico 10 kVA',
  model: 'MS-GEN10D-AVR',
  voltage: '220 V (Monofásico / Trifásico configurable 220V / 380V)',
  frequency: '60 Hz (Frecuencia nominal estándar del Perú)',
  rpm: '1800 RPM (1800 revoluciones por minuto · Alternador 4 polos)',
  engineType:
    'Motor de combustión interna diésel de 4 tiempos, inyección directa, refrigerado, acoplado a alternador síncrono sin escobillas (brushless) autoexcitado con Regulación Automática de Voltaje (AVR ±1%).',
  primePower: '8.0 kW / 10 kVA (Factor de Potencia 0.80 - 1.0)',
  functionDesc:
    'Suministro autónomo y directo de energía eléctrica mediante acometida cableada hacia el tablero de la vivienda de Leyder, alimentando las cargas de iluminación incandescente interior (220V ~ 60Hz).',
  normRef: 'CNE - Utilización Sección 090 / NTP-IEC 60034 (Grupos electrógenos y tableros de transferencia)',
  priceSoles: 14500,
};

export const HV_TOWER_SPEC: HighVoltageTowerSpec = {
  id: 'hv-tower',
  code: 'AT-60/220kV',
  name: 'Torre Metálica Reticulada de Alta Tensión',
  voltageLevel: '60 kV / 138 kV / 220 kV (Sistema Eléctrico Interconectado Nacional - SEIN)',
  structureType: 'Torre autosoportada de celosía en acero galvanizado en caliente (perfiles angulares L)',
  insulators: 'Cadenas de aisladores de suspensión de vidrio templado / poliméricos (12-16 platos)',
  conductors: 'Conductores aéreos desnudos de aleación de aluminio (AAAC / ACSR) + cable de guarda superior',
  normRef: 'Código Nacional de Electricidad - Suministro (CNE-Suministro 2011, Regla 232 y 234 - Distancias mínimas de seguridad)',
  description:
    'Estructura metálica reticulada diseñada para el transporte de energía eléctrica en alta tensión a grandes distancias con mínimas pérdidas por efecto Joule (I²R). Eleva la tensión desde las centrales de generación hasta las subestaciones de transformación antes de reducirla a media (10/22.9 kV) y baja tensión (220V) para uso residencial. Sus aisladores aíslan eléctricamente las fases energizadas respecto a la torre puesta a tierra, cumpliendo estrictas distancias de seguridad sobre vías públicas según el CNE-Suministro del Perú.',
};

export interface WindTurbineSpec {
  id: 'wind-turbine-1' | 'wind-turbine-2';
  code: string;
  name: string;
  model: string;
  ratedPower: string;
  generationVoltage: string;
  frequency: string;
  windSpeed: string;
  hubHeightM: number;
  rotorDiameterM: number;
  position: [number, number, number];
  normRef: string;
  description: string;
}

export const WIND_TURBINES: WindTurbineSpec[] = [
  {
    id: 'wind-turbine-1',
    code: 'AE-01',
    name: 'Aerogenerador Industrial Tripala Oeste (2.0 MW)',
    model: 'MS-WT2000-60HZ',
    ratedPower: '2.0 MW (2,000 kW nominales · Parque total 4.0 MW)',
    generationVoltage: '690 V AC trifásico con transformador elevador integrado a 22.9 kV / 60 kV',
    frequency: '60 Hz (Sincronizado con el SEIN - Perú)',
    windSpeed: '12.0 m/s nominal (Arranque 3.5 m/s · Corte 25.0 m/s)',
    hubHeightM: 24.4,
    rotorDiameterM: 21.0,
    position: [-11.0, 0, 56.0],
    normRef: 'CNE - Suministro 2011 / Procedimiento COES PR-20 (Integración de Centrales RER Eólicas)',
    description:
      'Aerogenerador tripala de eje horizontal instalado detrás del galpón avícola que transforma la energía cinética del viento en energía eléctrica limpia con potencia nominal de 2.0 MW a 60 Hz para la red del Perú. Su generador síncrono en la góndola produce energía a 690 V AC trifásico, la cual pasa por un transformador elevador en la base hasta media/alta tensión para viajar por las líneas aéreas intermedias directamente hacia el pórtico de entrada de la Subestación Eléctrica del barrio.',
  },
  {
    id: 'wind-turbine-2',
    code: 'AE-02',
    name: 'Aerogenerador Industrial Tripala Este (2.0 MW)',
    model: 'MS-WT2000-60HZ',
    ratedPower: '2.0 MW (2,000 kW nominales · Parque total 4.0 MW)',
    generationVoltage: '690 V AC trifásico con transformador elevador integrado a 22.9 kV / 60 kV',
    frequency: '60 Hz (Sincronizado con el SEIN - Perú)',
    windSpeed: '12.0 m/s nominal (Arranque 3.5 m/s · Corte 25.0 m/s)',
    hubHeightM: 24.4,
    rotorDiameterM: 21.0,
    position: [11.0, 0, 56.0],
    normRef: 'CNE - Suministro 2011 / Procedimiento COES PR-20 (Integración de Centrales RER Eólicas)',
    description:
      'Segunda unidad generadora eólica de 2.0 MW ubicada en el sector posterior este detrás del galpón avícola, operando en paralelo con AE-01 para aportar hasta 4.0 MW de generación renovable al sistema eléctrico del barrio. Genera corriente alterna trifásica a 690 V AC y 60 Hz (estándar peruano), elevando su tensión mediante subestación compacta de base para inyectar energía por conductores aéreos ACSR hacia las barras colectoras de la Subestación Eléctrica principal.',
  },
];

export interface SubstationSpec {
  id: 'substation';
  code: string;
  name: string;
  voltageLevels: string;
  installedCapacity: string;
  dimensionsM: string;
  areaSqm: number;
  switchgearAndProtection: string;
  controlAndLighting: string;
  supplyFunction: string;
  normRef: string;
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
  description: string;
}

export const SUBSTATION_LIGHTING_WATTS = 400; // 4 reflectores LED internos x 100W en patio SE-01

export const CANCHA_SPEC = {
  code: 'CD-01',
  name: 'Cancha de Fútbol Sintética Recreativa (Fútbol 7)',
  dimensionsM: '28.00 m × 18.00 m',
  areaSqm: 504.0,
  center: [41.5, 0, 61.5] as [number, number, number],
  bounds: { xMin: 27.5, xMax: 55.5, zMin: 52.5, zMax: 70.5 },
  requiredLux: '200 - 300 lx (Deportivo recreativo EM.010)',
};

export const EV_STATION_SPEC = {
  id: 'ev-charger' as const,
  code: 'EV-01',
  panelCode: 'T-EV',
  circuitId: 'C-EV',
  name: 'Mini Estación de Carga Rápida Vehículo Eléctrico (Tesla Supercharger)',
  bayDimensionsM: '6.40 m × 9.20 m',
  bayAreaSqm: 58.88,
  center: [23.4, 0, -15.1] as [number, number, number],
  bounds: { xMin: 20.2, xMax: 26.6, zMin: -19.7, zMax: -10.5 },
  fastDcKw: 50.0,
  semiFastAcKw: 22.0,
  supplyAc: '380 V Trifásico ~ 60 Hz (Acometida 3×16 mm² N2XOH + T)',
  outputDc: '400 V DC · 125.0 A máx.',
  protection: 'ITM 3×100 A · Diferencial Tipo B 30 mA · Pozo a Tierra R < 5 Ω',
  tariffSolesKwh: 0.72,
  tariffLabel: 'Tarifa referencial BT5B / Electromovilidad: S/ 0.72 / kWh (OSINERGMIN / Electro Oriente)',
  normRef:
    'Código Nacional de Electricidad - Utilización Sección 080 / Sec. 060 (Circuitos dedicados para carga de vehículos eléctricos, protección diferencial Tipo B y puesta a tierra < 5 Ω)',
  description:
    'Mini estación de electromovilidad cubierta con marquesina metálica de dos apoyos e iluminación LED cenital, equipada con pedestal cargador rápido DC estilo Tesla Supercharger y tablero NEMA 3R con medidor digital. Opera desde acometida trifásica dedicada de 380 V / 60 Hz rectificada a 400 V DC hasta 50.0 kW (125 A) o modo trifásico AC de 22.0 kW, cumpliendo el Código Nacional de Electricidad - Utilización (Sección 080), protección diferencial Tipo B contra fugas en corriente continua y pozo a tierra independiente menor a 5 ohmios.',
};

export const SUBSTATION_SPEC: SubstationSpec = {
  id: 'substation',
  code: 'SE-01',
  name: 'Subestación Eléctrica de Potencia a Cielo Abierto',
  voltageLevels: '60 kV / 22.9 kV / 10 kV — 60 Hz (Trifásico Perú)',
  installedCapacity: '10 / 12.5 MVA (ONAN / ONAF) · Transformador de Potencia Trifásico',
  dimensionsM: '28.00 m × 29.00 m (Patio de llaves cercado)',
  areaSqm: 812.0,
  switchgearAndProtection:
    'Pórticos de entrada y salida en acero galvanizado, barras colectoras rígidas, interruptores de potencia en SF6, seccionadores de cuchilla tripolares y pararrayos ZnO',
  controlAndLighting:
    'Caseta de control, medición SCADA y bancos de baterías + 4 postes altos internos con reflectores LED industriales',
  supplyFunction:
    'Recibe la energía generada por los 2 aerogeneradores (AE-01 y AE-02) por el pórtico sur de entrada, transforma y regula los niveles de 60 kV / 22.9 kV / 10 kV y exporta energía por el pórtico norte hacia las torres de alta tensión del barrio residencial.',
  normRef: 'CNE - Suministro 2011 (Sección 11 y 12) / NTP-IEC 60076 / RNE Norma EM.010',
  bounds: { xMin: 28.0, xMax: 56.0, zMin: 16.5, zMax: 45.5 },
  description:
    'Subestación Eléctrica de Potencia a cielo abierto de 28.00 m × 29.00 m (812.00 m²) equipada con cerco perimetral metálico, patio de grava, pórticos de alta tensión con aisladores poliméricos y barras colectoras trifásicas. Su transformador principal de 10/12.5 MVA con radiadores de enfriamiento y tanque conservador vincula los niveles de 60 kV, 22.9 kV y 10 kV a 60 Hz, protegido por interruptores en SF6, seccionadores de cuchilla, pararrayos ZnO y sala de control. Recibe la potencia del parque eólico y alimenta las torres de alta tensión que abastecen al barrio.',
};

export interface HouseDefinition {
  id: 'casa1' | 'casa2' | 'casa3';
  name: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  wallHeight: number;
  boardId: string;
  boardPos: [number, number];
  doorPos: [number, number];
  rooms: {
    id: string;
    name: string;
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
    floorType: 'wood' | 'ceramic' | 'stone';
  }[];
  switches: {
    id: string;
    label: string;
    type: 'S' | '2S' | 'S3';
    x: number;
    z: number;
    controls: string[];
  }[];
}

export const HOUSES: HouseDefinition[] = [
  {
    id: 'casa1',
    name: 'Casa 01 — Residencia Norte',
    subtitle: 'Distribución tradicional con tablero TD-1 (220V 60Hz)',
    centerX: -8.2,
    centerZ: -2.6,
    width: 5.2,
    depth: 5.2,
    wallHeight: 2.65,
    boardId: 'TD-1',
    boardPos: [-8.2, -0.25],
    doorPos: [-9.4, 0.0],
    rooms: [
      { id: 'c1-sala-r', name: 'Sala - Comedor', xMin: -10.8, xMax: -8.1, zMin: -5.2, zMax: 0.0, floorType: 'wood' },
      { id: 'c1-dorm-r', name: 'Dormitorio', xMin: -8.1, xMax: -5.6, zMin: -5.2, zMax: -2.5, floorType: 'wood' },
      { id: 'c1-coc-r', name: 'Cocina', xMin: -8.1, xMax: -5.6, zMin: -2.5, zMax: 0.0, floorType: 'ceramic' },
    ],
    switches: [
      { id: 'sw-1a', label: 'a', type: 'S', x: -8.55, z: -0.22, controls: ['c1-sala', 'c1-ext'] },
      { id: 'sw-1b', label: 'b', type: 'S3', x: -8.0, z: -2.75, controls: ['c1-dorm'] },
      { id: 'sw-1c', label: 'c', type: 'S', x: -8.0, z: -0.95, controls: ['c1-coc'] },
    ],
  },
  {
    id: 'casa2',
    name: 'Casa 02 — Vivienda Central',
    subtitle: 'Planta invertida con circuito de estudio TD-2',
    centerX: 0.0,
    centerZ: -2.6,
    width: 5.2,
    depth: 5.2,
    wallHeight: 2.65,
    boardId: 'TD-2',
    boardPos: [0.0, -0.25],
    doorPos: [1.35, 0.0],
    rooms: [
      { id: 'c2-coc-r', name: 'Cocina - Barra', xMin: -2.6, xMax: 0.1, zMin: -5.2, zMax: -2.5, floorType: 'ceramic' },
      { id: 'c2-dorm-r', name: 'Dormitorio', xMin: -2.6, xMax: 0.1, zMin: -2.5, zMax: 0.0, floorType: 'wood' },
      { id: 'c2-sala-r', name: 'Sala - Estudio', xMin: 0.1, xMax: 2.6, zMin: -5.2, zMax: 0.0, floorType: 'stone' },
    ],
    switches: [
      { id: 'sw-2a', label: 'd', type: '2S', x: 0.45, z: -0.22, controls: ['c2-sala', 'c2-ext'] },
      { id: 'sw-2b', label: 'e', type: 'S3', x: 0.0, z: -1.45, controls: ['c2-dorm'] },
      { id: 'sw-2c', label: 'f', type: 'S', x: 0.0, z: -3.2, controls: ['c2-coc'] },
    ],
  },
  {
    id: 'casa3',
    name: 'Casa 03 — Residencia Este',
    subtitle: 'Concepto abierto frontal con tablero TD-3',
    centerX: 8.2,
    centerZ: -2.6,
    width: 5.2,
    depth: 5.2,
    wallHeight: 2.65,
    boardId: 'TD-3',
    boardPos: [6.0, -0.25],
    doorPos: [7.2, 0.0],
    rooms: [
      { id: 'c3-dorm-r', name: 'Dormitorio', xMin: 5.6, xMax: 8.2, zMin: -5.2, zMax: -2.5, floorType: 'wood' },
      { id: 'c3-coc-r', name: 'Cocina', xMin: 8.2, xMax: 10.8, zMin: -5.2, zMax: -2.5, floorType: 'ceramic' },
      { id: 'c3-sala-r', name: 'Sala - Comedor', xMin: 5.6, xMax: 10.8, zMin: -2.5, zMax: 0.0, floorType: 'stone' },
    ],
    switches: [
      { id: 'sw-3a', label: 'g', type: '2S', x: 6.45, z: -0.22, controls: ['c3-sala', 'c3-ext'] },
      { id: 'sw-3b', label: 'h', type: 'S3', x: 7.55, z: -2.65, controls: ['c3-dorm'] },
      { id: 'sw-3c', label: 'i', type: 'S', x: 8.45, z: -2.65, controls: ['c3-coc'] },
    ],
  },
];

export interface BuildingSpec {
  id: 'casa1' | 'casa2' | 'casa3' | 'leyder' | 'galpon';
  name: string;
  subtitle: string;
  widthM: number;
  lengthM: number;
  wallHeightM: number;
  ridgeHeightM?: number;
  areaSqm: number;
  roomsSummary: string;
  lightingSystem: string;
  installedPowerW: number;
  voltageSystem: string;
  luxNormative: string;
  normRef: string;
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
}

export const BUILDINGS: BuildingSpec[] = [
  {
    id: 'casa1',
    name: 'Vivienda 1 — Residencia Norte',
    subtitle: 'Vivienda unifamiliar de un piso en corte arquitectónico (Lote Oeste)',
    widthM: 5.2,
    lengthM: 5.2,
    wallHeightM: 2.65,
    areaSqm: 27.04,
    roomsSummary: 'Sala - Comedor, Dormitorio, Cocina y Pórtico de Ingreso',
    lightingSystem: 'Iluminación LED (Paneles empotrables/adosados 18W-24W, Downlight 12W y Braquete IP65 10W)',
    installedPowerW: 64,
    voltageSystem: '220 V ~ 60 Hz Monofásico (Tablero TD-1)',
    luxNormative: 'Dormitorio 138 lx (100-150 lx) · Sala 228 lx (≥200 lx) · Cocina 288 lx (200-300 lx)',
    normRef: 'RNE Norma EM.010 / Código Nacional de Electricidad - Utilización',
    bounds: { xMin: -10.8, xMax: -5.6, zMin: -5.2, zMax: 0.0 },
  },
  {
    id: 'casa2',
    name: 'Vivienda 2 — Vivienda Central',
    subtitle: 'Vivienda unifamiliar de planta invertida en corte arquitectónico (Lote Central)',
    widthM: 5.2,
    lengthM: 5.2,
    wallHeightM: 2.65,
    areaSqm: 27.04,
    roomsSummary: 'Sala - Estudio, Dormitorio, Cocina con Barra Americana e Ingreso',
    lightingSystem: 'Iluminación LED (Plafón 20W, Downlight 12W, Panel lineal 24W y Braquete IP65 10W)',
    installedPowerW: 66,
    voltageSystem: '220 V ~ 60 Hz Monofásico (Tablero TD-2)',
    luxNormative: 'Dormitorio 132 lx (100-150 lx) · Sala-Estudio 242 lx (≥200 lx) · Cocina 294 lx (250-300 lx)',
    normRef: 'RNE Norma EM.010 / Código Nacional de Electricidad - Utilización',
    bounds: { xMin: -2.6, xMax: 2.6, zMin: -5.2, zMax: 0.0 },
  },
  {
    id: 'casa3',
    name: 'Vivienda 3 — Residencia Este',
    subtitle: 'Vivienda unifamiliar de concepto abierto en corte arquitectónico (Lote Este)',
    widthM: 5.2,
    lengthM: 5.2,
    wallHeightM: 2.65,
    areaSqm: 27.04,
    roomsSummary: 'Sala - Comedor Abierta, Dormitorio Principal, Cocina Integrada y Acceso',
    lightingSystem: 'Iluminación LED (Panel circular 20W, Plafón cálido 12W, Panel 24W y Braquete IP65 10W)',
    installedPowerW: 66,
    voltageSystem: '220 V ~ 60 Hz Monofásico (Tablero TD-3)',
    luxNormative: 'Dormitorio 144 lx (100-150 lx) · Sala 218 lx (≥200 lx) · Cocina 291 lx (250-300 lx)',
    normRef: 'RNE Norma EM.010 / Código Nacional de Electricidad - Utilización',
    bounds: { xMin: 5.6, xMax: 10.8, zMin: -5.2, zMax: 0.0 },
  },
  {
    id: 'leyder',
    name: 'Vivienda Rural Techo Calamina',
    subtitle: 'Casa individual con cobertura a dos aguas en calamina metálica corrugada y alimentación autónoma GE-01',
    widthM: 4.8,
    lengthM: 4.8,
    wallHeightM: 2.55,
    ridgeHeightM: 3.8,
    areaSqm: 23.04,
    roomsSummary: 'Dormitorio con cama y Baño básico (inodoro y lavamanos)',
    lightingSystem: 'Iluminación Incandescente Clásica (1 foco 60W + 1 foco 100W filamento 2700K)',
    installedPowerW: 160,
    voltageSystem: '220 V ~ 60 Hz (Alimentación directa desde Grupo Electrógeno GE-01)',
    luxNormative: 'Dormitorio 108 lx (100-150 lx) · Baño 148 lx (≥100 lx mín.)',
    normRef: 'RNE Norma EM.010 / CNE - Utilización (Comparativa térmica vs. LED)',
    bounds: { xMin: -2.4, xMax: 2.4, zMin: 11.4, zMax: 16.2 },
  },
  {
    id: 'galpon',
    name: 'Galpón Avícola (Gran Corral de Pollos)',
    subtitle: 'Infraestructura pecuaria cercada con nidos, comederos y calefacción/iluminación incandescente',
    widthM: 20.0,
    lengthM: 20.0,
    wallHeightM: 2.8,
    ridgeHeightM: 4.2,
    areaSqm: 400.0,
    roomsSummary: 'Corral perimetral con malla, hileras de nidos/cajones de crianza, comederos y zona de aves',
    lightingSystem: 'Iluminación y calefacción Incandescente Avícola (6 focos de filamento 150W · 2700K)',
    installedPowerW: 900,
    voltageSystem: '220 V ~ 60 Hz Monofásico (Circuito dedicado C-AV)',
    luxNormative: '20 - 50 lx promedio en crianza avícola + confort térmico focalizado (RNE EM.010 / CNE)',
    normRef: 'CNE - Utilización Sección 120 / RNE Norma EM.010 (Instalaciones agropecuarias y ambientes húmedos)',
    bounds: { xMin: -10.0, xMax: 10.0, zMin: 21.5, zMax: 41.5 },
  },
];

export const LUMINAIRES: LuminaireSpec[] = [
  // CASA 1
  {
    id: 'c1-sala',
    code: 'L1-SC',
    houseId: 'casa1',
    houseLabel: 'Casa 01',
    roomLabel: 'Sala - Comedor',
    name: 'Panel LED Cuadrado Empotrable 18W',
    model: 'MS-PNL18C-4K',
    type: 'Panel LED Empotrable',
    category: 'panel',
    watts: 18,
    lumens: 1800,
    kelvin: 4000,
    kelvinLabel: '4000K (Blanco Neutro)',
    cri: 82,
    ipIk: 'IP40 / IK05',
    powerFactor: 0.92,
    mountingHeightM: 2.55,
    requiredLux: '200 lx mín.',
    achievedLux: 228,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 Instalaciones Eléctricas Interiores',
    normRef: 'RNE Norma EM.010 Art. 3 — Salas de estar y comedores residenciales (200 lx mínimos sobre plano de 0.80 m)',
    priceSoles: 48,
    circuitId: 'C-1',
    switchLabel: 'a',
    switchType: 'simple',
    position: [-9.45, 2.55, -2.55],
    lightColorHex: '#fff5e4',
    description:
      'Luminaria tipo panel LED cuadrado ultrafino de 18W con difusor opalino de policarbonato anti-deslumbramiento (UGR < 19) para empotrar en cielo raso. Opera en la red monofásica peruana de 220V / 60Hz con driver aislado, factor de potencia 0.92 y eficacia de 100 lm/W. Su temperatura neutra de 4000K reproduce fielmente los acabados de madera y garantiza una iluminancia uniforme de 228 lux, superando el mínimo de 200 lux exigido por la Norma EM.010 del Reglamento Nacional de Edificaciones.',
  },
  {
    id: 'c1-dorm',
    code: 'L1-DO',
    houseId: 'casa1',
    houseLabel: 'Casa 01',
    roomLabel: 'Dormitorio',
    name: 'Downlight LED Circular Cálido 12W',
    model: 'MS-DWL12R-3K',
    type: 'Downlight LED Empotrable',
    category: 'downlight',
    watts: 12,
    lumens: 1150,
    kelvin: 3000,
    kelvinLabel: '3000K (Blanco Cálido)',
    cri: 85,
    ipIk: 'IP40 / IK05',
    powerFactor: 0.9,
    mountingHeightM: 2.55,
    requiredLux: '100 - 150 lx',
    achievedLux: 138,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 Instalaciones Eléctricas Interiores',
    normRef: 'RNE Norma EM.010 — Dormitorios generales (100 a 150 lx) y CNE-Utilización 050-204',
    priceSoles: 34,
    circuitId: 'C-1',
    switchLabel: 'b',
    switchType: 'conmutacion',
    position: [-6.85, 2.55, -3.85],
    lightColorHex: '#ffdfad',
    description:
      'Downlight LED circular de 12W con cuerpo disipador de aluminio inyectado y reflector de haz amplio de 110 grados, diseñado para brindar confort visual en dormitorios residenciales. Emite luz blanca cálida de 3000K que favorece el descanso nocturno sin fatiga ocular, manteniendo un índice de reproducción cromática IRC 85. Conectado mediante interruptor de conmutación simple desde ingreso y cabecera, alcanza 138 lux promedio sobre el plano útil cumpliendo estrictamente el rango de 100 a 150 lux de la Norma EM.010.',
  },
  {
    id: 'c1-coc',
    code: 'L1-CO',
    houseId: 'casa1',
    houseLabel: 'Casa 01',
    roomLabel: 'Cocina',
    name: 'Panel LED Hermético Adosable 24W',
    model: 'MS-ADH24-45K',
    type: 'Panel LED Adosado',
    category: 'panel',
    watts: 24,
    lumens: 2520,
    kelvin: 4500,
    kelvinLabel: '4500K (Blanco Día Neutro)',
    cri: 82,
    ipIk: 'IP44 / IK07',
    powerFactor: 0.94,
    mountingHeightM: 2.55,
    requiredLux: '200 - 300 lx',
    achievedLux: 288,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 Instalaciones Eléctricas Interiores',
    normRef: 'RNE Norma EM.010 — Cocinas y áreas de preparación de alimentos (300 lx en mesada)',
    priceSoles: 62,
    circuitId: 'C-1',
    switchLabel: 'c',
    switchType: 'simple',
    position: [-6.85, 2.55, -1.25],
    lightColorHex: '#f4f8ff',
    description:
      'Luminaria LED adosable de 24W con grado de protección IP44 contra vapor de agua y partículas de grasa propias de ambientes de cocina. Su flujo luminoso de 2520 lúmenes a 4500K proporciona alta agudeza visual sobre la encimera de preparación y el lavadero, logrando 288 lux sostenidos. Incorpora protección contra sobretensiones transitorias de hasta 1.5 kV y cableado libre de halógenos (LSOH) conforme a las exigencias del Código Nacional de Electricidad - Utilización del Perú.',
  },
  {
    id: 'c1-ext',
    code: 'L1-EX',
    houseId: 'casa1',
    houseLabel: 'Casa 01',
    roomLabel: 'Fachada / Ingreso',
    name: 'Braquete LED Exterior IP65 10W',
    model: 'MS-BRQ10-IP65',
    type: 'Braquete Hermético de Pared',
    category: 'braquete',
    watts: 10,
    lumens: 950,
    kelvin: 3000,
    kelvinLabel: '3000K (Blanco Cálido)',
    cri: 80,
    ipIk: 'IP65 / IK08',
    powerFactor: 0.91,
    mountingHeightM: 2.15,
    requiredLux: '50 - 100 lx',
    achievedLux: 82,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 y CNE-Utilización Sec. 060',
    normRef: 'RNE Norma EM.010 y CNE Utilización Sección 060 — Accesos peatonales y pórticos residenciales',
    priceSoles: 55,
    circuitId: 'C-1',
    switchLabel: 'a',
    switchType: 'simple',
    position: [-8.55, 2.15, 0.14],
    lightColorHex: '#ffd79b',
    description:
      'Braquete mural LED arquitectónico de 10W con carcasa de aluminio fundido recubierta en pintura electrostática anticorrosiva y sello hermético IP65 resistente a lluvia, llovizna costera y polvo. Proyecta un haz descendente de 950 lúmenes en tono cálido 3000K sobre el umbral de ingreso de la vivienda, asegurando visibilidad nocturna en la puerta y vereda frontal con 82 lux sin generar contaminación lumínica hacia las viviendas vecinas ni deslumbramiento peatonal.',
  },

  // CASA 2
  {
    id: 'c2-sala',
    code: 'L2-SE',
    houseId: 'casa2',
    houseLabel: 'Casa 02',
    roomLabel: 'Sala - Estudio',
    name: 'Plafón LED Circular Adosado 20W',
    model: 'MS-PLF20C-4K',
    type: 'Plafón LED Adosado',
    category: 'panel',
    watts: 20,
    lumens: 2100,
    kelvin: 4000,
    kelvinLabel: '4000K (Blanco Neutro)',
    cri: 84,
    ipIk: 'IP40 / IK06',
    powerFactor: 0.93,
    mountingHeightM: 2.55,
    requiredLux: '200 - 250 lx',
    achievedLux: 242,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 Instalaciones Eléctricas Interiores',
    normRef: 'RNE Norma EM.010 — Salas multifunción y áreas de lectura doméstica (200-300 lx)',
    priceSoles: 54,
    circuitId: 'C-2',
    switchLabel: 'd',
    switchType: 'doble',
    position: [1.35, 2.55, -2.55],
    lightColorHex: '#fff4e3',
    description:
      'Plafón LED adosado de 20W diseñado para zonas combinadas de sala y escritorio de estudio en el hogar. Ofrece 2100 lúmenes reales con óptica difusa de 120 grados que elimina sombras duras sobre la mesa de trabajo y el sofá. Con temperatura neutra de 4000K y bajo parpadeo (flicker-free < 3%), protege la vista durante jornadas prolongadas de lectura o cómputo, cumpliendo los 242 lux recomendados por la normativa peruana EM.010 y el criterio de eficiencia energética en W/m².',
  },
  {
    id: 'c2-dorm',
    code: 'L2-DO',
    houseId: 'casa2',
    houseLabel: 'Casa 02',
    roomLabel: 'Dormitorio',
    name: 'Downlight LED Empotrable Confort 12W',
    model: 'MS-DWL12E-3K',
    type: 'Downlight LED Empotrable',
    category: 'downlight',
    watts: 12,
    lumens: 1120,
    kelvin: 3000,
    kelvinLabel: '3000K (Blanco Cálido)',
    cri: 85,
    ipIk: 'IP40 / IK05',
    powerFactor: 0.9,
    mountingHeightM: 2.55,
    requiredLux: '100 - 150 lx',
    achievedLux: 132,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 Instalaciones Eléctricas Interiores',
    normRef: 'RNE Norma EM.010 — Dormitorios (100-150 lx) con conmutación doble CNE',
    priceSoles: 36,
    circuitId: 'C-2',
    switchLabel: 'e',
    switchType: 'conmutacion',
    position: [-1.25, 2.55, -1.25],
    lightColorHex: '#ffdeaa',
    description:
      'Luminaria empotrable tipo Downlight de 12W con aro biselado blanco mate y reflector profundo antideslumbrante ideal para dormitorios compactos. Entrega 1120 lúmenes en tonalidad cálida 3000K con arranque instantáneo sin zumbido electromagnético y vida útil certificada de 30,000 horas L70. Controlada por circuito de conmutación en 220V AC con conductor TW-80 de 2.5 mm², alcanza 132 lux efectivos sobre el plano de trabajo a 0.85 m del nivel de piso terminado.',
  },
  {
    id: 'c2-coc',
    code: 'L2-CO',
    houseId: 'casa2',
    houseLabel: 'Casa 02',
    roomLabel: 'Cocina - Barra',
    name: 'Panel LED Rectangular 24W Alto Flujo',
    model: 'MS-PNL24L-5K',
    type: 'Panel LED Lineal',
    category: 'panel',
    watts: 24,
    lumens: 2640,
    kelvin: 5000,
    kelvinLabel: '5000K (Blanco Frío Limpio)',
    cri: 83,
    ipIk: 'IP44 / IK07',
    powerFactor: 0.94,
    mountingHeightM: 2.55,
    requiredLux: '250 - 300 lx',
    achievedLux: 294,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 Instalaciones Eléctricas Interiores',
    normRef: 'RNE Norma EM.010 — Cocinas residenciales y barras de comedor diario (300 lx)',
    priceSoles: 68,
    circuitId: 'C-2',
    switchLabel: 'f',
    switchType: 'simple',
    position: [-1.25, 2.55, -3.85],
    lightColorHex: '#f0f6ff',
    description:
      'Panel LED rectangular de 24W y 2640 lúmenes en blanco frío de 5000K, optimizado para zonas de cocina con barra americana donde se requiere máxima nitidez cromática para manipular alimentos y utensilios. Su chasis sellado evita el ingreso de humedad o insectos, mientras su fuente conmutada mantiene una distorsión armónica total (THD) menor al 15% según estándares del CNE Perú. Logra 294 lux en la superficie de trabajo cumpliendo holgadamente la Norma EM.010.',
  },
  {
    id: 'c2-ext',
    code: 'L2-EX',
    houseId: 'casa2',
    houseLabel: 'Casa 02',
    roomLabel: 'Fachada / Ingreso',
    name: 'Braquete LED Bidireccional IP65 10W',
    model: 'MS-BRQ10B-65',
    type: 'Braquete Exterior IP65',
    category: 'braquete',
    watts: 10,
    lumens: 920,
    kelvin: 3000,
    kelvinLabel: '3000K (Blanco Cálido)',
    cri: 80,
    ipIk: 'IP65 / IK08',
    powerFactor: 0.91,
    mountingHeightM: 2.15,
    requiredLux: '50 - 100 lx',
    achievedLux: 79,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 y CNE-Utilización',
    normRef: 'RNE Norma EM.010 y CNE Utilización — Alumbrado exterior de fachada residencial y seguridad',
    priceSoles: 58,
    circuitId: 'C-2',
    switchLabel: 'd',
    switchType: 'doble',
    position: [0.45, 2.15, 0.14],
    lightColorHex: '#ffd79b',
    description:
      'Aplique tipo braquete LED exterior de 10W con protección climática IP65 e índice de resistencia a impactos IK08, apto para fachadas expuestas en costa o sierra del Perú. Combina un haz principal hacia el acceso de la vivienda con un baño decorativo suave sobre el muro frontal, aportando 920 lúmenes a 3000K. Alimentado desde el tablero TD-2 mediante interruptor diferencial de 30 mA de alta sensibilidad para garantizar la seguridad contra contactos indirectos.',
  },

  // CASA 3
  {
    id: 'c3-sala',
    code: 'L3-SC',
    houseId: 'casa3',
    houseLabel: 'Casa 03',
    roomLabel: 'Sala - Comedor Abierta',
    name: 'Panel LED Circular Gran Formato 20W',
    model: 'MS-PNL20R-4K',
    type: 'Panel LED Circular',
    category: 'panel',
    watts: 20,
    lumens: 2150,
    kelvin: 4000,
    kelvinLabel: '4000K (Blanco Neutro)',
    cri: 84,
    ipIk: 'IP40 / IK06',
    powerFactor: 0.92,
    mountingHeightM: 2.55,
    requiredLux: '200 lx mín.',
    achievedLux: 218,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 Instalaciones Eléctricas Interiores',
    normRef: 'RNE Norma EM.010 — Salas integradas y comedores (200 lx mínimos)',
    priceSoles: 52,
    circuitId: 'C-3',
    switchLabel: 'g',
    switchType: 'doble',
    position: [8.2, 2.55, -1.25],
    lightColorHex: '#fff4e3',
    description:
      'Panel LED circular de gran formato (20W, Ø 240 mm) instalado en la sala-comedor de planta abierta de la Casa 03. Su difusor microprismático reparte 2150 lúmenes de forma homogénea en un ángulo de 120 grados, alcanzando 218 lux en el comedor circular y la zona de estar. Cuenta con certificación energética clase A+, factor de potencia 0.92 y bornera de conexión rápida conforme a la Sección 070 del Código Nacional de Electricidad.',
  },
  {
    id: 'c3-dorm',
    code: 'L3-DO',
    houseId: 'casa3',
    houseLabel: 'Casa 03',
    roomLabel: 'Dormitorio Principal',
    name: 'Plafón LED Cálido Confort 12W',
    model: 'MS-PLF12R-3K',
    type: 'Plafón LED Residencial',
    category: 'downlight',
    watts: 12,
    lumens: 1180,
    kelvin: 3000,
    kelvinLabel: '3000K (Blanco Cálido)',
    cri: 86,
    ipIk: 'IP40 / IK05',
    powerFactor: 0.91,
    mountingHeightM: 2.55,
    requiredLux: '100 - 150 lx',
    achievedLux: 144,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 Instalaciones Eléctricas Interiores',
    normRef: 'RNE Norma EM.010 — Dormitorios principales (100 a 150 lx)',
    priceSoles: 39,
    circuitId: 'C-3',
    switchLabel: 'h',
    switchType: 'conmutacion',
    position: [6.9, 2.55, -3.85],
    lightColorHex: '#ffdfad',
    description:
      'Plafón LED residencial de 12W y 1180 lúmenes con óptica suave de 3000K especialmente calibrada para dormitorios principales. Su elevado índice cromático (IRC 86) realza los tonos naturales de textiles y mobiliario, evitando reflejos molestos desde la cama. Cableado mediante circuito conmutado de tres vías en tubería PVC-P de 20 mm empotrada, logra 144 lux verificados cumpliendo la Norma EM.010 con un consumo específico de apenas 1.77 W/m².',
  },
  {
    id: 'c3-coc',
    code: 'L3-CO',
    houseId: 'casa3',
    houseLabel: 'Casa 03',
    roomLabel: 'Cocina Integrada',
    name: 'Panel LED Empotrable Alta Eficacia 24W',
    model: 'MS-PNL24E-45K',
    type: 'Panel LED Empotrable',
    category: 'panel',
    watts: 24,
    lumens: 2580,
    kelvin: 4500,
    kelvinLabel: '4500K (Blanco Neutro Claro)',
    cri: 82,
    ipIk: 'IP44 / IK07',
    powerFactor: 0.94,
    mountingHeightM: 2.55,
    requiredLux: '250 - 300 lx',
    achievedLux: 291,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 Instalaciones Eléctricas Interiores',
    normRef: 'RNE Norma EM.010 — Cocinas y reposteros domésticos (200 a 300 lx)',
    priceSoles: 64,
    circuitId: 'C-3',
    switchLabel: 'i',
    switchType: 'simple',
    position: [9.5, 2.55, -3.85],
    lightColorHex: '#f4f8ff',
    description:
      'Panel LED empotrable de alta eficacia lumínica (107.5 lm/W, 24W totales) con marco de aluminio anodizado blanco y junta sellada contra polvo y vapores. Aporta 2580 lúmenes en tono neutro claro de 4500K, garantizando 291 lux sobre la zona de cocción y refrigeración para prevenir accidentes domésticos. Protegido desde el tablero TD-3 por un interruptor termomagnético bipolar de 16A y línea de puesta a tierra conectada al pozo a tierra general.',
  },
  {
    id: 'c3-ext',
    code: 'L3-EX',
    houseId: 'casa3',
    houseLabel: 'Casa 03',
    roomLabel: 'Fachada / Ingreso',
    name: 'Braquete LED Compacto IP65 10W',
    model: 'MS-BRQ10C-65',
    type: 'Braquete Exterior IP65',
    category: 'braquete',
    watts: 10,
    lumens: 940,
    kelvin: 3000,
    kelvinLabel: '3000K (Blanco Cálido)',
    cri: 80,
    ipIk: 'IP65 / IK08',
    powerFactor: 0.91,
    mountingHeightM: 2.15,
    requiredLux: '50 - 100 lx',
    achievedLux: 81,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 y CNE-Utilización',
    normRef: 'RNE Norma EM.010 y CNE Utilización — Iluminación de seguridad en accesos residenciales',
    priceSoles: 55,
    circuitId: 'C-3',
    switchLabel: 'g',
    switchType: 'doble',
    position: [6.3, 2.15, 0.14],
    lightColorHex: '#ffd79b',
    description:
      'Braquete LED exterior compacto de 10W con lente de policarbonato estabilizado contra radiación UV y grado de hermeticidad IP65. Emite 940 lúmenes en blanco cálido de 3000K dirigidos al acceso peatonal de la Casa 03, proporcionando 81 lux seguros para la apertura nocturna de puertas y circulación hacia la vereda. Funciona directamente a 220V 60Hz con supresor de picos integrado y bajo consumo energético mensual.',
  },

  // CASA DE LEYDER (FOCOS INCANDESCENTES)
  {
    id: 'leyder-dorm',
    code: 'LL-INC1',
    houseId: 'leyder',
    houseLabel: 'Casa de LEYDER',
    roomLabel: 'Dormitorio',
    name: 'Foco Incandescente Clásico 60W (Filamento E27)',
    model: 'INC-A60-2700K',
    type: 'Lámpara Incandescente de Filamento de Tungsteno',
    category: 'incandescente',
    watts: 60,
    lumens: 720,
    kelvin: 2700,
    kelvinLabel: '2700K (Amarillo Cálido Clásico)',
    cri: 99,
    ipIk: 'IP20 / IK02',
    powerFactor: 1.0,
    mountingHeightM: 2.4,
    requiredLux: '100 - 150 lx',
    achievedLux: 108,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 y CNE-Utilización (Comparativa Eficiencia)',
    normRef: 'RNE Norma EM.010 — Dormitorios (100-150 lx). Baja eficacia energética (12 lm/W vs >100 lm/W LED); vida útil aprox. 1,000 h.',
    priceSoles: 4.5,
    circuitId: 'C-GEN (GE-01)',
    switchLabel: 'j',
    switchType: 'simple',
    position: [-1.05, 2.4, 13.7],
    lightColorHex: '#ffbe4f',
    description:
      'Un foco incandescente es una fuente de luz térmica que genera radiación visible al calentar un filamento de tungsteno hasta ~2800 °C mediante el paso de corriente eléctrica de 220V/60Hz. Con una potencia típica de 60W entrega apenas 720 lúmenes en tonalidad amarilla muy cálida (2700K) e IRC 99, pero presenta muy baja eficiencia energética (12 lm/W) disipando casi 90% en calor frente al LED. Su vida útil promedio es de 1,000 horas y su precio referencial en Perú ronda S/ 4.50.',
  },
  {
    id: 'leyder-bano',
    code: 'LL-INC2',
    houseId: 'leyder',
    houseLabel: 'Casa de LEYDER',
    roomLabel: 'Baño Básico',
    name: 'Foco Incandescente Estándar 100W (Filamento E27)',
    model: 'INC-A100-2700K',
    type: 'Lámpara Incandescente de Filamento de Tungsteno',
    category: 'incandescente',
    watts: 100,
    lumens: 1340,
    kelvin: 2700,
    kelvinLabel: '2700K (Amarillo Cálido Clásico)',
    cri: 99,
    ipIk: 'IP20 / IK02',
    powerFactor: 1.0,
    mountingHeightM: 2.4,
    requiredLux: '100 - 150 lx (Baños)',
    achievedLux: 148,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 y CNE-Utilización (Comparativa Eficiencia)',
    normRef: 'RNE Norma EM.010 — Servicios higiénicos (100 lx mín.). Consumo elevado (100W para 1340 lm) frente a un Downlight LED de 12W.',
    priceSoles: 5.5,
    circuitId: 'C-GEN (GE-01)',
    switchLabel: 'k',
    switchType: 'simple',
    position: [1.35, 2.4, 13.8],
    lightColorHex: '#ffbe4f',
    description:
      'Lámpara incandescente clásica de 100W con ampolla de vidrio y rosca Edison E27 que produce luz por incandescencia de filamento metálico en gas inerte, alimentada desde el grupo electrógeno. Emite 1,340 lúmenes en luz amarilla cálida (~2700K) con factor de potencia unitario, pero su eficacia de 13.4 lm/W es casi ocho veces inferior a la tecnología LED exigida para eficiencia energética bajo la Norma EM.010 del RNE y el CNE del Perú. Vida útil de ~1,000 horas y costo referencial de S/ 5.50.',
  },

  // GALPÓN AVÍCOLA / CORRAL DE POLLOS (6 FOCOS INCANDESCENTES DE CRIANZA)
  ...[
    { id: 'av-inc1', code: 'AV-INC1', row: 'Fila Oeste - Ingreso', pos: [-4.5, 2.95, 25.5] as [number, number, number] },
    { id: 'av-inc2', code: 'AV-INC2', row: 'Fila Este - Ingreso', pos: [4.5, 2.95, 25.5] as [number, number, number] },
    { id: 'av-inc3', code: 'AV-INC3', row: 'Fila Oeste - Zona Central', pos: [-4.5, 2.95, 31.5] as [number, number, number] },
    { id: 'av-inc4', code: 'AV-INC4', row: 'Fila Este - Zona Central', pos: [4.5, 2.95, 31.5] as [number, number, number] },
    { id: 'av-inc5', code: 'AV-INC5', row: 'Fila Oeste - Fondo Nidos', pos: [-4.5, 2.95, 37.5] as [number, number, number] },
    { id: 'av-inc6', code: 'AV-INC6', row: 'Fila Este - Fondo Nidos', pos: [4.5, 2.95, 37.5] as [number, number, number] },
  ].map((item) => ({
    id: item.id,
    code: item.code,
    houseId: 'galpon' as const,
    houseLabel: 'Galpón Avícola',
    roomLabel: item.row,
    name: 'Foco Incandescente para Crianza Avícola 150W',
    model: 'AV-INC150-2700K',
    type: 'Foco incandescente para crianza avícola',
    category: 'incandescente' as const,
    watts: 150,
    lumens: 2150,
    kelvin: 2700,
    kelvinLabel: '2700K (Luz Cálida Amarilla / Naranja)',
    cri: 99,
    ipIk: 'IP44 (Portalámpara porcelana)',
    powerFactor: 1.0,
    mountingHeightM: 2.95,
    requiredLux: '20 - 50 lx (Avícola)',
    achievedLux: 42,
    normBody: 'Código Nacional de Electricidad - Utilización (CNE Sec. 120) y RNE Norma EM.010',
    normRef: 'CNE - Utilización / Norma EM.010 — Circuitos para granjas y criaderos con protección diferencial 30 mA y cable resistente a humedad',
    priceSoles: 14.0,
    circuitId: 'C-AV',
    switchLabel: 'av',
    switchType: 'simple' as const,
    position: item.pos,
    lightColorHex: '#ffaa3b',
    description:
      'Foco incandescente de 150 W (rango típico avícola de 100W a 150W) especialmente utilizado en galpones y corrales de pollos por su doble función térmica y lumínica. Con temperatura de color cálida (~2700K) y flujo de 2,150 lúmenes, irradia calor infrarrojo hacia nidos y comederos para regular la temperatura corporal de las aves y estimular su alimentación sin estrés visual. Instalado con socket de porcelana en circuito dedicado 220V/60Hz bajo CNE y RNE EM.010 del Perú.',
  })),

  // ALUMBRADO PÚBLICO (5 POSTES)
  {
    id: 'ap-1',
    code: 'AP-1',
    houseId: 'calle',
    houseLabel: 'Alumbrado Público',
    roomLabel: 'Pista Oeste / Vereda N° 1',
    name: 'Luminaria Vial LED 70W Tipo Cobra',
    model: 'MS-VIAL70-DGE',
    type: 'Reflector / Luminaria Vial LED',
    category: 'vial',
    watts: 70,
    lumens: 9800,
    kelvin: 4000,
    kelvinLabel: '4000K (Blanco Neutro Vial)',
    cri: 75,
    ipIk: 'IP66 / IK09',
    powerFactor: 0.96,
    mountingHeightM: 4.95,
    requiredLux: '10 - 15 lx prom.',
    achievedLux: 21,
    normBody: 'Norma Técnica de Alumbrado de Vías Públicas DGE/MEM (Tipo V / Residencial S3)',
    normRef: 'Norma Técnica DGE/MEM "Alumbrado de Vías Públicas en Zonas de Concesión" y CNE Suministro',
    priceSoles: 680,
    circuitId: 'C-AP',
    switchLabel: 'FC',
    switchType: 'fotocelda',
    position: [-10.5, 4.95, 3.8],
    targetPosition: [-10.5, 0, 5.6],
    lightColorHex: '#fff1d6',
    description:
      'Luminaria vial LED de 70W y 140 lm/W (9,800 lúmenes) montada en poste de concreto/acero galvanizado de 5.2 m con brazo pastoral curvo. Posee óptica asimétrica Tipo II Media para calzadas residenciales, carcasa IP66 / IK09 con disipación pasiva por aletas y protección contra sobretensiones de 10 kV. Accionada automáticamente por fotocelda NEMA de 220V desde el circuito C-AP, garantiza 21 lux promedio y uniformidad > 0.40 sobre pista y vereda según la Norma DGE del MEM.',
  },
  {
    id: 'ap-2',
    code: 'AP-2',
    houseId: 'calle',
    houseLabel: 'Alumbrado Público',
    roomLabel: 'Pista Centro-Oeste',
    name: 'Luminaria Vial LED 70W Tipo Cobra',
    model: 'MS-VIAL70-DGE',
    type: 'Reflector / Luminaria Vial LED',
    category: 'vial',
    watts: 70,
    lumens: 9800,
    kelvin: 4000,
    kelvinLabel: '4000K (Blanco Neutro Vial)',
    cri: 75,
    ipIk: 'IP66 / IK09',
    powerFactor: 0.96,
    mountingHeightM: 4.95,
    requiredLux: '10 - 15 lx prom.',
    achievedLux: 22,
    normBody: 'Norma Técnica de Alumbrado de Vías Públicas DGE/MEM',
    normRef: 'Norma Técnica DGE/MEM Alumbrado de Vías Públicas — Calzadas locales residenciales',
    priceSoles: 680,
    circuitId: 'C-AP',
    switchLabel: 'FC',
    switchType: 'fotocelda',
    position: [-3.5, 4.95, 3.8],
    targetPosition: [-3.5, 0, 5.6],
    lightColorHex: '#fff1d6',
    description:
      'Luminaria vial LED de alumbrado público de 70W instalada con interdistancia de 7.0 m respecto a los postes adyacentes para asegurar solapamiento fotométrico continuo sin zonas oscuras en el paso peatonal. Equipada con matriz de LEDs SMD de alta potencia a 4000K, driver programable de factor de potencia 0.96 y encapsulado hermético IP66. Alimentada por red subterránea en ducto HDPE de 2x4 mm² NYY, logra 22 lux promedio en calzada asfáltica superando el estándar peruano.',
  },
  {
    id: 'ap-3',
    code: 'AP-3',
    houseId: 'calle',
    houseLabel: 'Alumbrado Público',
    roomLabel: 'Pista Centro-Este',
    name: 'Luminaria Vial LED 70W Tipo Cobra',
    model: 'MS-VIAL70-DGE',
    type: 'Reflector / Luminaria Vial LED',
    category: 'vial',
    watts: 70,
    lumens: 9800,
    kelvin: 4000,
    kelvinLabel: '4000K (Blanco Neutro Vial)',
    cri: 75,
    ipIk: 'IP66 / IK09',
    powerFactor: 0.96,
    mountingHeightM: 4.95,
    requiredLux: '10 - 15 lx prom.',
    achievedLux: 22,
    normBody: 'Norma Técnica de Alumbrado de Vías Públicas DGE/MEM',
    normRef: 'Norma Técnica DGE/MEM Alumbrado de Vías Públicas y RNE EC.010 / EM.010',
    priceSoles: 680,
    circuitId: 'C-AP',
    switchLabel: 'FC',
    switchType: 'fotocelda',
    position: [3.5, 4.95, 3.8],
    targetPosition: [3.5, 0, 5.6],
    lightColorHex: '#fff1d6',
    description:
      'Luminaria vial LED profesional de 70W (9,800 lm) con lente de borosilicato templado y distribución fotométrica de corte estricto (Full Cut-Off) para evitar polución lumínica hacia las ventanas frontales de las casas. Diseñada bajo normativa peruana DGE/MEM para vías residenciales tipo V4, ofrece excelente percepción de contraste sobre el asfalto y sardineles durante la noche. Su sistema de puesta a tierra individual en la base del poste protege al público contra fallas de aislamiento.',
  },
  {
    id: 'ap-4',
    code: 'AP-4',
    houseId: 'calle',
    houseLabel: 'Alumbrado Público',
    roomLabel: 'Pista Este / Vereda N° 3',
    name: 'Luminaria Vial LED 70W Tipo Cobra',
    model: 'MS-VIAL70-DGE',
    type: 'Reflector / Luminaria Vial LED',
    category: 'vial',
    watts: 70,
    lumens: 9800,
    kelvin: 4000,
    kelvinLabel: '4000K (Blanco Neutro Vial)',
    cri: 75,
    ipIk: 'IP66 / IK09',
    powerFactor: 0.96,
    mountingHeightM: 4.95,
    requiredLux: '10 - 15 lx prom.',
    achievedLux: 21,
    normBody: 'Norma Técnica de Alumbrado de Vías Públicas DGE/MEM',
    normRef: 'Norma Técnica DGE/MEM Alumbrado de Vías Públicas y Código Nacional de Electricidad',
    priceSoles: 680,
    circuitId: 'C-AP',
    switchLabel: 'FC',
    switchType: 'fotocelda',
    position: [10.5, 4.95, 3.8],
    targetPosition: [10.5, 0, 5.6],
    lightColorHex: '#fff1d6',
    description:
      'Cuarto punto de alumbrado público con luminaria vial LED de 70W y eficiencia de 140 lm/W que cierra el circuito troncal C-AP frente a la Residencia Este. Su temperatura de color de 4000K optimiza la visión mesópica nocturna de conductores y peatones, reduciendo el consumo eléctrico en más de 55% respecto a antiguas lámparas de vapor de sodio de alta presión. Incluye seccionador fusible en caja portafusible dentro del fuste del poste para mantenimiento seguro.',
  },
  {
    id: 'ap-5',
    code: 'AP-5',
    houseId: 'calle',
    houseLabel: 'Alumbrado Público (Frente Casa LEYDER)',
    roomLabel: 'Vereda Sur / Acceso Casa Leyder',
    name: 'Luminaria Vial LED 70W Tipo Cobra (Lado Sur)',
    model: 'MS-VIAL70-DGE',
    type: 'Reflector / Luminaria Vial LED',
    category: 'vial',
    watts: 70,
    lumens: 9800,
    kelvin: 4000,
    kelvinLabel: '4000K (Blanco Neutro Vial)',
    cri: 75,
    ipIk: 'IP66 / IK09',
    powerFactor: 0.96,
    mountingHeightM: 4.95,
    requiredLux: '10 - 15 lx prom.',
    achievedLux: 22,
    normBody: 'Norma Técnica de Alumbrado de Vías Públicas DGE/MEM',
    normRef: 'Norma Técnica DGE/MEM Alumbrado de Vías Públicas y CNE-Suministro — Iluminación frente a vivienda de Leyder',
    priceSoles: 680,
    circuitId: 'C-AP',
    switchLabel: 'FC',
    switchType: 'fotocelda',
    position: [0.0, 4.95, 7.8],
    targetPosition: [0.0, 0, 5.8],
    lightColorHex: '#fff1d6',
    description:
      'Poste de alumbrado público ubicado estratégicamente en el borde sur de la pista frente a la casa de Leyder, equipado con luminaria vial LED de 70W (9,800 lúmenes, 4000K). Su óptica asimétrica proyecta luz uniforme sobre el carril sur de la calzada asfaltada y el acceso peatonal donde vigila el perro guardián, garantizando 22 lux promedio y protección IP66 / IK09 bajo la Norma Técnica DGE/MEM del Perú.',
  },

  // CANCHA DE FÚTBOL SINTÉTICA (4 POSTES CON REFLECTORES LED 200W)
  ...[
    { id: 'cancha-ref1', code: 'REF-C1', corner: 'Esquina Noroeste', pos: [28.2, 8.2, 53.2] as [number, number, number] },
    { id: 'cancha-ref2', code: 'REF-C2', corner: 'Esquina Noreste', pos: [54.8, 8.2, 53.2] as [number, number, number] },
    { id: 'cancha-ref3', code: 'REF-C3', corner: 'Esquina Suroeste', pos: [28.2, 8.2, 69.8] as [number, number, number] },
    { id: 'cancha-ref4', code: 'REF-C4', corner: 'Esquina Sureste', pos: [54.8, 8.2, 69.8] as [number, number, number] },
  ].map((item) => ({
    id: item.id,
    code: item.code,
    houseId: 'cancha' as const,
    houseLabel: 'Cancha Sintética',
    roomLabel: item.corner,
    name: 'Reflector LED Deportivo Exterior 200W IP66',
    model: 'MS-FLD200-57K',
    type: 'Reflector LED Industrial Deportivo',
    category: 'reflector' as const,
    watts: 200,
    lumens: 26000,
    kelvin: 5700,
    kelvinLabel: '5700K (Blanco Frío Deportivo)',
    cri: 80,
    ipIk: 'IP66 / IK09',
    powerFactor: 0.96,
    mountingHeightM: 8.2,
    requiredLux: '200 - 300 lx (Cancha)',
    achievedLux: 265,
    normBody: 'Código Nacional de Electricidad (CNE-Utilización) y Norma RNE EM.010',
    normRef: 'RNE Norma EM.010 — Campos deportivos recreativos (200-300 lx) y CNE-Utilización Sec. 060/080 con protección diferencial 30 mA y puesta a tierra',
    priceSoles: 890,
    circuitId: 'C-DEP',
    switchLabel: 'CD',
    switchType: 'simple' as const,
    position: item.pos,
    targetPosition: [41.5, 0, 61.5] as [number, number, number],
    lightColorHex: '#eff6ff',
    description:
      'Reflector LED exterior de alta potencia (200 W, 26,000 lúmenes, 130 lm/W) montado a 8.20 m sobre poste metálico galvanizado en las esquinas de la cancha sintética recreativa. Su óptica asimétrica en 5700K con grado hermético IP66 e IK09 proyecta luz uniforme hacia el centro del campo evitando deslumbramiento a jugadores, cumpliendo 265 lux promedio según la Norma EM.010 del RNE y el Código Nacional de Electricidad del Perú.',
  })),

  // ESTACIÓN DE CARGA EV TESLA (2 LUMINARIAS LED CENITALES EN MARQUESINA)
  ...[
    { id: 'ev-led1', code: 'EV-L1', zone: 'Marquesina Norte EV', pos: [23.4, 3.14, -16.4] as [number, number, number] },
    { id: 'ev-led2', code: 'EV-L2', zone: 'Marquesina Sur EV', pos: [23.4, 3.14, -13.8] as [number, number, number] },
  ].map((item) => ({
    id: item.id,
    code: item.code,
    houseId: 'ev' as const,
    houseLabel: 'Estación Carga EV',
    roomLabel: item.zone,
    name: 'Luminaria Lineal LED Hermética Marquesina 40W',
    model: 'MS-CAN40-5K',
    type: 'Luminaria Lineal LED IP65',
    category: 'panel' as const,
    watts: 40,
    lumens: 4800,
    kelvin: 5000,
    kelvinLabel: '5000K (Blanco Día Estación EV)',
    cri: 84,
    ipIk: 'IP65 / IK08',
    powerFactor: 0.95,
    mountingHeightM: 3.14,
    requiredLux: '150 - 250 lx (Carga EV)',
    achievedLux: 215,
    normBody: 'Reglamento Nacional de Edificaciones - Norma EM.010 y CNE-Utilización Sec. 080',
    normRef: 'RNE Norma EM.010 — Estacionamientos cubiertos y áreas de recarga vehicular (150-250 lx) y CNE Sec. 080',
    priceSoles: 145,
    circuitId: 'C-EV',
    switchLabel: 'EV',
    switchType: 'fotocelda' as const,
    position: item.pos,
    lightColorHex: '#e8f6ff',
    description:
      'Luminaria lineal LED hermética de 40 W (4,800 lúmenes, 5000 K) instalada bajo el techo inclinado de la marquesina de carga vehicular EV para iluminar el sedán eléctrico, el pedestal Supercharger y el tablero de medición en horario de atardecer y noche. Su carcasa estanca IP65 / IK08 y difusor prismático garantizan entre 180 y 235 lux sobre el pavimento de la bahía, cumpliendo la Norma EM.010 del RNE y la Sección 080 del Código Nacional de Electricidad del Perú.',
  })),
];

export type CalcEnvironmentId = 'sala' | 'dormitorio' | 'cocina' | 'via_publica' | 'personalizado';

export interface RoomStandardPreset {
  id: CalcEnvironmentId;
  label: string;
  requiredLux: number;
  maxWattsPerSqm: number;
  defaultMountingHeight: number;
  maintenanceFactor: number;
  normArticle: string;
  recommendedKelvin: string;
}

export const ROOM_PRESETS: Record<CalcEnvironmentId, RoomStandardPreset> = {
  sala: {
    id: 'sala',
    label: 'Sala / Comedor',
    requiredLux: 200,
    maxWattsPerSqm: 10,
    defaultMountingHeight: 1.9,
    maintenanceFactor: 0.8,
    normArticle: 'RNE Norma EM.010 — Salas de estar y comedores (200 lx)',
    recommendedKelvin: '3500K - 4000K (Blanco Neutro)',
  },
  dormitorio: {
    id: 'dormitorio',
    label: 'Dormitorio',
    requiredLux: 150,
    maxWattsPerSqm: 8,
    defaultMountingHeight: 1.95,
    maintenanceFactor: 0.8,
    normArticle: 'RNE Norma EM.010 — Dormitorios generales (100 - 150 lx)',
    recommendedKelvin: '3000K (Blanco Cálido)',
  },
  cocina: {
    id: 'cocina',
    label: 'Cocina',
    requiredLux: 300,
    maxWattsPerSqm: 12,
    defaultMountingHeight: 1.85,
    maintenanceFactor: 0.75,
    normArticle: 'RNE Norma EM.010 — Cocinas y mesadas (300 lx)',
    recommendedKelvin: '4000K - 5000K (Blanco Neutro / Día)',
  },
  via_publica: {
    id: 'via_publica',
    label: 'Vía Pública',
    requiredLux: 20,
    maxWattsPerSqm: 3.5,
    defaultMountingHeight: 6.0,
    maintenanceFactor: 0.7,
    normArticle: 'Norma Técnica DGE/MEM — Alumbrado de Vías Públicas (15 - 20 lx)',
    recommendedKelvin: '4000K (Blanco Neutro Vial)',
  },
  personalizado: {
    id: 'personalizado',
    label: 'Personalizado',
    requiredLux: 250,
    maxWattsPerSqm: 12,
    defaultMountingHeight: 2.2,
    maintenanceFactor: 0.8,
    normArticle: 'Configuración personalizada según RNE EM.010 / CNE Perú',
    recommendedKelvin: '4000K (Configurable)',
  },
};

export interface FixturePreset {
  id: 'empotrable' | 'adosada' | 'colgante' | 'reflector';
  label: string;
  lumensPerUnit: number;
  wattsPerUnit: number;
  priceSoles: number;
  kelvin: number;
  baseUtilization: number;
  maxSpacingRatio: number;
  modelName: string;
}

export const FIXTURE_PRESETS: Record<FixturePreset['id'], FixturePreset> = {
  empotrable: {
    id: 'empotrable',
    label: 'Empotrable (Panel / Downlight LED)',
    lumensPerUnit: 1800,
    wattsPerUnit: 18,
    priceSoles: 48,
    kelvin: 4000,
    baseUtilization: 0.68,
    maxSpacingRatio: 1.35,
    modelName: 'Panel LED Empotrable 18W',
  },
  adosada: {
    id: 'adosada',
    label: 'Adosada (Plafón / Hermética LED)',
    lumensPerUnit: 2400,
    wattsPerUnit: 24,
    priceSoles: 62,
    kelvin: 4000,
    baseUtilization: 0.64,
    maxSpacingRatio: 1.4,
    modelName: 'Plafón LED Adosado 24W',
  },
  colgante: {
    id: 'colgante',
    label: 'Colgante (Campana / Pendular LED)',
    lumensPerUnit: 3200,
    wattsPerUnit: 30,
    priceSoles: 95,
    kelvin: 3500,
    baseUtilization: 0.6,
    maxSpacingRatio: 1.25,
    modelName: 'Luminaria Colgante LED 30W',
  },
  reflector: {
    id: 'reflector',
    label: 'Reflector / Luminaria Vial LED',
    lumensPerUnit: 9800,
    wattsPerUnit: 70,
    priceSoles: 680,
    kelvin: 4000,
    baseUtilization: 0.56,
    maxSpacingRatio: 1.8,
    modelName: 'Luminaria Vial / Reflector LED 70W',
  },
};
