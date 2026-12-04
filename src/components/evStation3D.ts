import * as THREE from 'three';

export interface EvStationRig {
  group: THREE.Group;
  canopyStripMat: THREE.MeshStandardMaterial;
  pilotLedMat: THREE.MeshStandardMaterial;
  chargerRingMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  canopyLights: THREE.PointLight[];
  canopyBulbMats: THREE.MeshStandardMaterial[];
  texturesToDispose: THREE.Texture[];
}

function createEvBayMarkingsTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Outer EV stall rectangle
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(58, 52, 344, 650);

  // Emerald EV highlight inner border
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 8;
  ctx.strokeRect(72, 66, 316, 622);

  // Yellow diagonal safety hatching on East charger island zone
  ctx.save();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 7;
  ctx.strokeRect(410, 68, 76, 618);
  ctx.beginPath();
  ctx.rect(410, 68, 76, 618);
  ctx.clip();
  for (let y = -100; y < 800; y += 34) {
    ctx.beginPath();
    ctx.moveTo(400, y);
    ctx.lineTo(496, y + 64);
    ctx.stroke();
  }
  ctx.restore();

  // Painted EV Car + Lightning Bolt Icon at front entry of stall (visible on pavement)
  ctx.save();
  ctx.translate(230, 608);
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.roundRect(-52, -40, 104, 80, 14);
  ctx.fill();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(-48, -36, 96, 72);

  // Stylized car silhouette + lightning bolt
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-26, 8);
  ctx.lineTo(-20, -10);
  ctx.lineTo(18, -10);
  ctx.lineTo(26, 8);
  ctx.lineTo(28, 18);
  ctx.lineTo(-28, 18);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#064e3b';
  ctx.beginPath();
  ctx.arc(-16, 20, 6, 0, Math.PI * 2);
  ctx.arc(16, 20, 6, 0, Math.PI * 2);
  ctx.fill();

  // Lightning bolt
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(4, -28);
  ctx.lineTo(-8, -8);
  ctx.lineTo(1, -8);
  ctx.lineTo(-4, 10);
  ctx.lineTo(11, -12);
  ctx.lineTo(2, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Pavement text
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CARGA EV · 50 kW', 230, 535);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createEvMeterLcdTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#071b24';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('MEDIDOR EV · T-EV', 16, 30);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('50.0 kW  400V', 16, 66);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px monospace';
  ctx.fillText('380V 3F ~ 60Hz · CNE', 16, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildEvChargingStation(params: {
  asphaltMat: THREE.Material;
  sidewalkMat: THREE.Material;
  curbMat: THREE.Material;
  yellowLineMat: THREE.Material;
  maxAniso: number;
  clickableHitMeshes: THREE.Mesh[];
}): EvStationRig {
  const { asphaltMat, sidewalkMat, curbMat, yellowLineMat, maxAniso, clickableHitMeshes } = params;
  const group = new THREE.Group();
  const texturesToDispose: THREE.Texture[] = [];

  // =========================================================================
  // FASE 1: PROLONGACIÓN VIAL 90° HACIA EL TERRENO POSTERIOR + BAHÍA EV 6.4x9.2m
  // =========================================================================
  // 90° bend centered at (19.8, 0.0265, 2.2) linking East road end (z=3..8.6) -> Northbound avenue (x=20.6..26.2)
  const northBendGeo = new THREE.RingGeometry(0.8, 6.4, 18, 1, -Math.PI / 2, Math.PI / 2);
  const northBendRoad = new THREE.Mesh(northBendGeo, asphaltMat);
  northBendRoad.rotation.x = -Math.PI / 2;
  northBendRoad.position.set(19.8, 0.0265, 2.2);
  northBendRoad.receiveShadow = true;
  group.add(northBendRoad);

  // Northbound straight asphalt road (x: 20.6..26.2, z: -10.5..2.2 -> 5.6m wide x 12.7m long)
  const northRoad = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 12.8), asphaltMat);
  northRoad.rotation.x = -Math.PI / 2;
  northRoad.position.set(23.4, 0.025, -4.1);
  northRoad.receiveShadow = true;
  group.add(northRoad);

  // Yellow dashed centerline along the 90° North curve
  for (let a = -1.35; a <= -0.22; a += 0.36) {
    const cDash = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.12), yellowLineMat);
    cDash.rotation.x = -Math.PI / 2;
    cDash.rotation.z = a - Math.PI / 2;
    cDash.position.set(19.8 + Math.cos(a) * 3.6, 0.033, 2.2 - Math.sin(a) * 3.6);
    group.add(cDash);
  }
  // Northbound straight yellow dashes
  for (let dz = 1.0; dz >= -9.8; dz -= 2.6) {
    const nDash = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.3), yellowLineMat);
    nDash.rotation.x = -Math.PI / 2;
    nDash.position.set(23.4, 0.032, dz);
    group.add(nDash);
  }

  // Sidewalks connecting north residential sidewalk (x=15) -> EV avenue (x=19.6..27.2, z=-10.5..2.2)
  const bridgeSidewalk = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.1, 1.6), sidewalkMat);
  bridgeSidewalk.position.set(17.5, 0.05, 2.2);
  bridgeSidewalk.receiveShadow = true;
  group.add(bridgeSidewalk);

  const westEvSidewalk = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 12.7), sidewalkMat);
  westEvSidewalk.position.set(20.1, 0.05, -4.15);
  westEvSidewalk.receiveShadow = true;
  group.add(westEvSidewalk);

  const eastEvSidewalk = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 16.3), sidewalkMat);
  eastEvSidewalk.position.set(26.7, 0.05, -2.35);
  eastEvSidewalk.receiveShadow = true;
  group.add(eastEvSidewalk);

  // Rectangular Asphalt EV Charging Bay (6.4m x 9.2m at x: 20.2..26.6, z: -19.7..-10.5)
  const bayW = 6.4;
  const bayD = 9.2;
  const bayCenterX = 23.4;
  const bayCenterZ = -15.1;

  const evBayAsphalt = new THREE.Mesh(new THREE.PlaneGeometry(bayW, bayD), asphaltMat);
  evBayAsphalt.rotation.x = -Math.PI / 2;
  evBayAsphalt.position.set(bayCenterX, 0.026, bayCenterZ);
  evBayAsphalt.receiveShadow = true;
  group.add(evBayAsphalt);

  // Concrete perimeter curbs framing the EV bay (West, North, East)
  const northCurb = new THREE.Mesh(new THREE.BoxGeometry(bayW + 1.4, 0.14, 0.7), sidewalkMat);
  northCurb.position.set(bayCenterX, 0.07, -20.05);
  northCurb.receiveShadow = true;
  group.add(northCurb);

  const westCurb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, bayD), sidewalkMat);
  westCurb.position.set(19.85, 0.07, bayCenterZ);
  westCurb.receiveShadow = true;
  group.add(westCurb);

  const eastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, bayD), sidewalkMat);
  eastCurb.position.set(26.95, 0.07, bayCenterZ);
  eastCurb.receiveShadow = true;
  group.add(eastCurb);

  // Painted EV stall & vehicle icon markings on the pavement
  const bayMarkingsTex = createEvBayMarkingsTexture(maxAniso);
  texturesToDispose.push(bayMarkingsTex);
  const bayMarkingsMat = new THREE.MeshStandardMaterial({
    map: bayMarkingsTex,
    transparent: true,
    roughness: 0.72,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const bayMarkingsMesh = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 0.2, bayD - 0.2), bayMarkingsMat);
  bayMarkingsMesh.rotation.x = -Math.PI / 2;
  bayMarkingsMesh.position.set(bayCenterX, 0.031, bayCenterZ);
  bayMarkingsMesh.receiveShadow = true;
  group.add(bayMarkingsMesh);

  // Concrete wheel stop bumper behind the parked Tesla
  const wheelStop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.22), curbMat);
  wheelStop.position.set(23.25, 0.08, -17.95);
  wheelStop.castShadow = true;
  group.add(wheelStop);

  // =========================================================================
  // FASE 2.1: MARQUESINA METÁLICA DE DOS PATAS (CARPORT EV) + LUMINARIAS LED
  // =========================================================================
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.78,
  });
  const roofDeckMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.55,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x0c2444,
    roughness: 0.18,
    metalness: 0.72,
  });
  const canopyStripMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.2,
  });

  // Two H/I-beam structural columns on West (x=20.0) and East (x=26.8) edges
  [20.0, 26.8].forEach((colX) => {
    const footing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.62), curbMat);
    footing.position.set(colX, 0.11, -15.1);
    footing.castShadow = true;
    footing.receiveShadow = true;
    group.add(footing);

    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), steelFrameMat);
    basePlate.position.set(colX, 0.24, -15.1);
    group.add(basePlate);

    // H-beam flanges + central web (height 3.12m)
    const flange1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.12, 0.045), steelFrameMat);
    flange1.position.set(colX, 1.82, -15.22);
    flange1.castShadow = true;
    group.add(flange1);

    const flange2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.12, 0.045), steelFrameMat);
    flange2.position.set(colX, 1.82, -14.98);
    flange2.castShadow = true;
    group.add(flange2);

    const web = new THREE.Mesh(new THREE.BoxGeometry(0.055, 3.12, 0.22), steelFrameMat);
    web.position.set(colX, 1.82, -15.1);
    web.castShadow = true;
    group.add(web);

    // Angled cantilever arms supporting tilted roof
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 5.4), steelFrameMat);
    arm.position.set(colX, 3.28, -15.1);
    arm.rotation.x = 0.065;
    arm.castShadow = true;
    group.add(arm);
  });

  // Roof deck tilted slightly backward (-Z)
  const roofGroup = new THREE.Group();
  roofGroup.position.set(bayCenterX, 3.38, bayCenterZ);
  roofGroup.rotation.x = 0.065;

  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.14, 6.2), roofDeckMat);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  roofGroup.add(roofSlab);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(7.82, 0.18, 6.32), steelFrameMat);
  roofTrim.position.y = 0.01;
  roofGroup.add(roofTrim);

  // Top decorative PV solar modules
  [-2.2, 0, 2.2].forEach((sx) => {
    const pv = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 4.8), solarMat);
    pv.position.set(sx, 0.11, 0);
    roofGroup.add(pv);
  });

  // Glowing LED perimeter fascia accent along front & side eaves
  const frontLedStrip = new THREE.Mesh(new THREE.BoxGeometry(7.84, 0.045, 0.05), canopyStripMat);
  frontLedStrip.position.set(0, -0.02, 3.17);
  roofGroup.add(frontLedStrip);
  [-3.91, 3.91].forEach((ex) => {
    const sideLedStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 6.34), canopyStripMat);
    sideLedStrip.position.set(ex, -0.02, 0);
    roofGroup.add(sideLedStrip);
  });

  group.add(roofGroup);

  // Two overhead LED canopy luminaires (matching LUMINAIRES 'ev-led1' & 'ev-led2')
  const canopyLights: THREE.PointLight[] = [];
  const canopyBulbMats: THREE.MeshStandardMaterial[] = [];
  const canopyLumDefs = [
    { id: 'ev-led1', z: -16.4 },
    { id: 'ev-led2', z: -13.8 },
  ];
  canopyLumDefs.forEach((def) => {
    const fixtureY = 3.16;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 0.34), steelFrameMat);
    housing.position.set(bayCenterX, fixtureY + 0.05, def.z);
    group.add(housing);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xe8f6ff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.04, 0.26), bulbMat);
    diffuser.position.set(bayCenterX, fixtureY, def.z);
    group.add(diffuser);
    canopyBulbMats.push(bulbMat);

    const ptLight = new THREE.PointLight(0xe8f6ff, 2.8, 12.0, 1.5);
    ptLight.position.set(bayCenterX, fixtureY - 0.12, def.z);
    group.add(ptLight);
    canopyLights.push(ptLight);

    const lumHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.45, 0.7),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    lumHit.position.set(bayCenterX, fixtureY, def.z);
    lumHit.userData.luminaireId = def.id;
    group.add(lumHit);
    clickableHitMeshes.push(lumHit);
  });

  // =========================================================================
  // FASE 2.2: PEDESTAL CARGADOR RÁPIDO (TESLA SUPERCHARGER) + TABLERO NEMA 3R
  // =========================================================================
  const islandBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 2.55), curbMat);
  islandBase.position.set(25.95, 0.08, -16.0);
  islandBase.castShadow = true;
  islandBase.receiveShadow = true;
  group.add(islandBase);

  const superchargerWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.24,
    metalness: 0.22,
  });
  const superchargerCoreMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.5,
  });
  const chargerRingMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  // Sculpted Tesla Supercharger Stall Arch at (25.95, 0.16, -16.45)
  const scGroup = new THREE.Group();
  scGroup.position.set(25.95, 0.16, -16.45);
  scGroup.rotation.y = -Math.PI / 2; // Facing the vehicle (-X)

  const scLeftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.82, 0.28), superchargerWhiteMat);
  scLeftPillar.position.set(-0.24, 0.91, 0);
  scLeftPillar.castShadow = true;
  scGroup.add(scLeftPillar);

  const scRightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.82, 0.28), superchargerWhiteMat);
  scRightPillar.position.set(0.24, 0.91, 0);
  scRightPillar.castShadow = true;
  scGroup.add(scRightPillar);

  const scTopCap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.28), superchargerWhiteMat);
  scTopCap.position.set(0, 1.82, 0);
  scTopCap.castShadow = true;
  scGroup.add(scTopCap);

  const scInnerCore = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.48, 0.22), superchargerCoreMat);
  scInnerCore.position.set(0, 0.74, 0);
  scGroup.add(scInnerCore);

  const scStatusGlow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.24), chargerRingMat);
  scStatusGlow.position.set(0, 1.56, 0);
  scGroup.add(scStatusGlow);

  const scHolster = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.12), superchargerCoreMat);
  scHolster.position.set(-0.34, 1.05, 0.02);
  scGroup.add(scHolster);

  group.add(scGroup);

  // NEMA 3R Industrial Electrical Meter Cabinet right beside Supercharger at (25.95, 0.16, -15.35)
  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(25.95, 0.16, -15.35);

  const stanchionMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.75 });
  const stanchionL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.42, 8), stanchionMat);
  stanchionL.position.set(0, 0.71, -0.22);
  cabinetGroup.add(stanchionL);
  const stanchionR = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.42, 8), stanchionMat);
  stanchionR.position.set(0, 0.71, 0.22);
  cabinetGroup.add(stanchionR);

  const nemaMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.44, metalness: 0.56 });
  const cabinetBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.82, 0.56), nemaMat);
  cabinetBox.position.set(0, 1.12, 0);
  cabinetBox.castShadow = true;
  cabinetGroup.add(cabinetBox);

  const cabinetHood = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.6), steelFrameMat);
  cabinetHood.position.set(0, 1.55, 0);
  cabinetHood.rotation.z = 0.08;
  cabinetGroup.add(cabinetHood);

  // Backlit digital meter LCD facing both West (-X) and South (+Z) visibility
  const lcdTex = createEvMeterLcdTexture(maxAniso);
  texturesToDispose.push(lcdTex);
  const lcdMat = new THREE.MeshStandardMaterial({
    map: lcdTex,
    emissive: 0x0ea5e9,
    emissiveMap: lcdTex,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const lcdScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.2), lcdMat);
  lcdScreen.rotation.y = -Math.PI / 2;
  lcdScreen.position.set(-0.185, 1.24, 0);
  cabinetGroup.add(lcdScreen);

  // Pilot Status LED (green/cyan when charging, amber when stopped)
  const pilotLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const pilotLed = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), pilotLedMat);
  pilotLed.position.set(-0.19, 1.43, 0.16);
  cabinetGroup.add(pilotLed);

  // Rotary breaker handle
  const breakerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.08), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
  breakerHandle.position.set(-0.19, 0.92, -0.14);
  cabinetGroup.add(breakerHandle);

  group.add(cabinetGroup);

  // =========================================================================
  // FASE 2.3: VEHÍCULO ELÉCTRICO (TESLA SEDÁN) + CABLE DE CARGA CURVO
  // =========================================================================
  const teslaGroup = new THREE.Group();
  // Centered under the 2-leg canopy, facing South (+Z) so front LED headlights & windshield face the street
  teslaGroup.position.set(23.25, 0.03, -15.05);

  const carBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.22,
    metalness: 0.42,
  });
  const carTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.3,
  });
  const glassRoofMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.88,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 });

  // Soft contact shadow directly beneath the sedan
  const carShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.25, 4.75),
    new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  carShadow.rotation.x = -Math.PI / 2;
  carShadow.position.y = 0.005;
  teslaGroup.add(carShadow);

  // Lower aero chassis & side skirts
  const lowerChassis = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.22, 4.46), carTrimMat);
  lowerChassis.position.set(0, 0.34, 0);
  lowerChassis.castShadow = true;
  teslaGroup.add(lowerChassis);

  // Main aerodynamic body beltline
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.46, 4.42), carBodyMat);
  mainBody.position.set(0, 0.64, 0);
  mainBody.castShadow = true;
  teslaGroup.add(mainBody);

  // Gently sloped aerodynamic front hood (+Z)
  const frontHood = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.18, 1.35), carBodyMat);
  frontHood.position.set(0, 0.82, 1.48);
  frontHood.rotation.x = 0.12;
  frontHood.castShadow = true;
  teslaGroup.add(frontHood);

  // Sleek fastback cabin & panoramic glass roof
  const cabinCore = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.42, 2.25), glassRoofMat);
  cabinCore.position.set(0, 1.07, -0.18);
  cabinCore.castShadow = true;
  teslaGroup.add(cabinCore);

  const roofPillars = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 2.18), carBodyMat);
  roofPillars.position.set(0, 1.28, -0.18);
  teslaGroup.add(roofPillars);

  const roofGlassInset = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.065, 1.95), glassRoofMat);
  roofGlassInset.position.set(0, 1.285, -0.18);
  teslaGroup.add(roofGlassInset);

  // Windshield & fastback rear glass slopes
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 0.85), glassRoofMat);
  windshield.position.set(0, 1.08, 1.02);
  windshield.rotation.x = 0.56;
  teslaGroup.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 0.92), glassRoofMat);
  rearGlass.position.set(0, 1.08, -1.38);
  rearGlass.rotation.x = -0.45;
  teslaGroup.add(rearGlass);

  // Side mirrors
  [-0.99, 0.99].forEach((mx) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.18), carBodyMat);
    mirror.position.set(mx, 0.9, 0.72);
    teslaGroup.add(mirror);
  });

  // Front LED DRL headlights (+Z) & Rear LED taillight bar (-Z)
  [-0.64, 0.64].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.06), headlightMat);
    hl.position.set(lx, 0.68, 2.22);
    teslaGroup.add(hl);
  });
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.09, 0.08), carTrimMat);
  frontLip.position.set(0, 0.34, 2.23);
  teslaGroup.add(frontLip);

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.05), taillightMat);
  tailBar.position.set(0, 0.78, -2.22);
  teslaGroup.add(tailBar);

  // Rear-left charge port socket (+X, -Z in car local space when facing +Z)
  const chargePort = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), carTrimMat);
  chargePort.rotation.z = Math.PI / 2;
  chargePort.position.set(0.94, 0.74, -1.78);
  teslaGroup.add(chargePort);

  // 4 Wheels aligned flush on pavement (radius 0.34 -> center y = 0.34)
  const wheelCoords: [number, number][] = [
    [-0.92, 1.42],
    [0.92, 1.42],
    [-0.92, -1.38],
    [0.92, -1.38],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const wheel = new THREE.Group();
    wheel.position.set(wx, 0.34, wz);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheel.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.23, 14), rimMat);
    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);

    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 10), carTrimMat);
    centerCap.rotation.z = Math.PI / 2;
    wheel.add(centerCap);

    teslaGroup.add(wheel);
  });

  group.add(teslaGroup);

  // Curved 3D Charging Cable (TubeGeometry along CatmullRomCurve3)
  // Connects Supercharger left port (25.62, 1.15, -16.42) -> drapes smoothly -> Tesla rear-left port (24.19, 0.77, -16.83)
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(25.62, 1.15, -16.42),
    new THREE.Vector3(25.25, 0.62, -16.48),
    new THREE.Vector3(24.85, 0.38, -16.65),
    new THREE.Vector3(24.48, 0.56, -16.8),
    new THREE.Vector3(24.19, 0.77, -16.83),
  ]);
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.68,
    metalness: 0.15,
  });
  const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 26, 0.036, 8, false), cableMat);
  cableMesh.castShadow = true;
  group.add(cableMesh);

  // Nozzle handle inserted into Tesla rear-left charge port
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 10), carTrimMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.set(24.22, 0.77, -16.83);
  group.add(nozzle);

  // =========================================================================
  // RAYCASTING HITBOXES (Charger + NEMA Cabinet + Tesla Vehicle -> 'ev-charger')
  // =========================================================================
  const chargerHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 2.2, 3.0),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  chargerHit.position.set(25.95, 1.1, -15.9);
  chargerHit.userData.equipmentType = 'ev-charger';
  group.add(chargerHit);
  clickableHitMeshes.push(chargerHit);

  const vehicleHit = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 1.5, 4.7),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  vehicleHit.position.set(23.25, 0.75, -15.05);
  vehicleHit.userData.equipmentType = 'ev-charger';
  group.add(vehicleHit);
  clickableHitMeshes.push(vehicleHit);

  return {
    group,
    canopyStripMat,
    pilotLedMat,
    chargerRingMat,
    headlightMat,
    canopyLights,
    canopyBulbMats,
    texturesToDispose,
  };
}
