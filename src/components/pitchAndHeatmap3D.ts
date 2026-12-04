import * as THREE from 'three';
import { LUMINAIRES } from '../data/lightingData';

export const MAX_HEATMAP_LIGHTS = 40;

export interface PlayerAnimRig {
  group: THREE.Group;
  torsoGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
}

export interface FootballAnimRig {
  player1: PlayerAnimRig;
  player2: PlayerAnimRig;
  ball: THREE.Mesh;
  ballShadow: THREE.Mesh;
}

export interface HeatmapRig {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  lightPosLux: THREE.Vector4[];
  lightAim: THREE.Vector4[];
  currentLux: Float32Array;
}

export function createSyntheticPitchTextures(maxAniso: number): {
  turfMap: THREE.CanvasTexture;
  ballMap: THREE.CanvasTexture;
} {
  // 1024 x 660 high-res synthetic turf texture with mowed stripes & FIFA-style markings
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 660;
  const ctx = canvas.getContext('2d')!;

  const stripes = 14;
  const stripeW = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#166534';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
  }

  // Subtle artificial grass & rubber infill micro-texture
  for (let i = 0; i < 6500; i++) {
    const px = (i * 197 + 13) % canvas.width;
    const py = (i * 331 + 29) % canvas.height;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(6,40,18,0.08)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Regulation white field lines
  ctx.strokeStyle = '#f8fafc';
  ctx.fillStyle = '#f8fafc';
  ctx.lineWidth = 5;

  const padX = 28;
  const padY = 24;
  const fieldW = canvas.width - padX * 2;
  const fieldH = canvas.height - padY * 2;

  // Outer perimeter
  ctx.strokeRect(padX, padY, fieldW, fieldH);

  // Halfway line + center circle + center spot
  const midX = canvas.width / 2;
  const midY = canvas.height / 2;
  ctx.beginPath();
  ctx.moveTo(midX, padY);
  ctx.lineTo(midX, padY + fieldH);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(midX, midY, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(midX, midY, 7, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas (West & East)
  const penW = 148;
  const penH = 316;
  const goalW = 58;
  const goalH = 172;
  const penSpotOffset = 104;

  // West (Left)
  ctx.strokeRect(padX, midY - penH / 2, penW, penH);
  ctx.strokeRect(padX, midY - goalH / 2, goalW, goalH);
  ctx.beginPath();
  ctx.arc(padX + penSpotOffset, midY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + penSpotOffset, midY, 66, -0.72, 0.72);
  ctx.stroke();

  // East (Right)
  ctx.strokeRect(padX + fieldW - penW, midY - penH / 2, penW, penH);
  ctx.strokeRect(padX + fieldW - goalW, midY - goalH / 2, goalW, goalH);
  ctx.beginPath();
  ctx.arc(padX + fieldW - penSpotOffset, midY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + fieldW - penSpotOffset, midY, 66, Math.PI - 0.72, Math.PI + 0.72);
  ctx.stroke();

  // Corner arcs
  const cr = 18;
  [
    [padX, padY, 0, Math.PI / 2],
    [padX + fieldW, padY, Math.PI / 2, Math.PI],
    [padX + fieldW, padY + fieldH, Math.PI, Math.PI * 1.5],
    [padX, padY + fieldH, Math.PI * 1.5, Math.PI * 2],
  ].forEach(([cx, cy, a0, a1]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, cr, a0, a1);
    ctx.stroke();
  });

  const turfMap = new THREE.CanvasTexture(canvas);
  turfMap.colorSpace = THREE.SRGBColorSpace;
  turfMap.anisotropy = maxAniso;

  // Classic soccer ball procedural panel texture
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 128;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#f8fafc';
  bCtx.fillRect(0, 0, 256, 128);
  bCtx.fillStyle = '#0f172a';
  const spots: [number, number][] = [
    [32, 32],
    [96, 32],
    [160, 32],
    [224, 32],
    [64, 92],
    [128, 92],
    [192, 92],
    [0, 92],
    [256, 92],
  ];
  spots.forEach(([sx, sy]) => {
    bCtx.beginPath();
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 - Math.PI / 2;
      const px = sx + Math.cos(ang) * 15;
      const py = sy + Math.sin(ang) * 15;
      if (k === 0) bCtx.moveTo(px, py);
      else bCtx.lineTo(px, py);
    }
    bCtx.closePath();
    bCtx.fill();
  });
  bCtx.strokeStyle = '#64748b';
  bCtx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x + 32, 128);
    bCtx.stroke();
  }

  const ballMap = new THREE.CanvasTexture(bCanvas);
  ballMap.colorSpace = THREE.SRGBColorSpace;
  ballMap.anisotropy = maxAniso;

  return { turfMap, ballMap };
}

function buildFootballPlayer(
  x: number,
  z: number,
  rotY: number,
  jerseyHex: number,
  shortsHex: number
): PlayerAnimRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.72, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.05 });
  const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.65, metalness: 0.05 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: shortsHex, roughness: 0.7, metalness: 0.02 });
  const sockMat = new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.72, metalness: 0.0 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.12 });

  // Soft contact shadow disc grounded at pitch surface
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 16),
    new THREE.MeshBasicMaterial({
      color: 0x04120a,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.052;
  group.add(contactShadow);

  const buildLeg = (offsetX: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(offsetX, 0.86, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.38, 10), skinMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.058, 0.36, 10), sockMat);
    sock.position.y = -0.56;
    sock.castShadow = true;
    legPivot.add(sock);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.25), bootMat);
    boot.position.set(0, -0.77, 0.055);
    boot.castShadow = true;
    legPivot.add(boot);

    return legPivot;
  };

  const leftLegPivot = buildLeg(-0.12);
  const rightLegPivot = buildLeg(0.12);
  group.add(leftLegPivot);
  group.add(rightLegPivot);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.86, 0);

  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.24), shortsMat);
  shorts.position.y = 0.06;
  shorts.castShadow = true;
  torsoGroup.add(shorts);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.25), jerseyMat);
  chest.position.y = 0.4;
  chest.castShadow = true;
  torsoGroup.add(chest);

  const chestStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.43, 0.11, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 })
  );
  chestStripe.position.y = 0.44;
  torsoGroup.add(chestStripe);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.09, 10), skinMat);
  neck.position.y = 0.68;
  torsoGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
  head.position.y = 0.83;
  head.castShadow = true;
  torsoGroup.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.y = 0.845;
  torsoGroup.add(hair);

  const buildArm = (offsetX: number): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(offsetX, 0.59, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.056, 0.19, 8), jerseyMat);
    sleeve.position.y = -0.09;
    armPivot.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.28, 8), skinMat);
    forearm.position.y = -0.3;
    forearm.castShadow = true;
    armPivot.add(forearm);

    return armPivot;
  };

  const leftArmPivot = buildArm(-0.27);
  const rightArmPivot = buildArm(0.27);
  torsoGroup.add(leftArmPivot);
  torsoGroup.add(rightArmPivot);

  group.add(torsoGroup);

  return {
    group,
    torsoGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
  };
}

export function buildSyntheticFootballPitch(
  turfTex: { turfMap: THREE.CanvasTexture; ballMap: THREE.CanvasTexture },
  wireMeshTex: THREE.CanvasTexture,
  clickableHitMeshes: THREE.Mesh[]
): {
  group: THREE.Group;
  animRig: FootballAnimRig;
} {
  const group = new THREE.Group();

  const xMin = 27.5;
  const xMax = 55.5;
  const zMin = 52.5;
  const zMax = 70.5;
  const w = xMax - xMin; // 28 m
  const d = zMax - zMin; // 18 m
  const cx = (xMin + xMax) / 2; // 41.5
  const cz = (zMin + zMax) / 2; // 61.5

  // Concrete perimeter apron
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.88,
    metalness: 0.04,
  });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.05, d + 1.4), apronMat);
  apron.position.set(cx, 0.025, cz);
  apron.receiveShadow = true;
  group.add(apron);

  // Textured synthetic turf surface
  const turfMat = new THREE.MeshStandardMaterial({
    map: turfTex.turfMap,
    roughness: 0.88,
    metalness: 0.0,
  });
  const turfMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), turfMat);
  turfMesh.rotation.x = -Math.PI / 2;
  turfMesh.position.set(cx, 0.052, cz);
  turfMesh.receiveShadow = true;
  group.add(turfMesh);

  // Clickable pitch hitbox -> opens sports floodlight technical card
  const pitchHit = new THREE.Mesh(
    new THREE.BoxGeometry(w - 1.2, 0.35, d - 1.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  pitchHit.position.set(cx, 0.2, cz);
  pitchHit.userData.luminaireId = 'cancha-ref1';
  group.add(pitchHit);
  clickableHitMeshes.push(pitchHit);

  // Containment metallic wire mesh perimeter fence (2.3 m high, open West gate at z: 59..64)
  const fencePostMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.42,
    metalness: 0.72,
  });
  const fenceMeshMat = new THREE.MeshStandardMaterial({
    map: wireMeshTex,
    transparent: true,
    opacity: 0.85,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.52,
    metalness: 0.65,
  });

  const fenceH = 2.35;
  const addFenceRun = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.2) return;
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const angle = Math.atan2(z2 - z1, x2 - x1);

    const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, fenceH), fenceMeshMat);
    panel.position.set(mx, fenceH / 2 + 0.05, mz);
    panel.rotation.y = -angle;
    group.add(panel);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.06), fencePostMat);
    topRail.position.set(mx, fenceH + 0.05, mz);
    topRail.rotation.y = -angle;
    group.add(topRail);

    const count = Math.max(2, Math.round(len / 3.5) + 1);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const px = THREE.MathUtils.lerp(x1, x2, t);
      const pz = THREE.MathUtils.lerp(z1, z2, t);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, fenceH + 0.12, 8), fencePostMat);
      post.position.set(px, (fenceH + 0.12) / 2, pz);
      post.castShadow = true;
      group.add(post);
    }
  };

  addFenceRun(xMin, zMin, xMax, zMin); // North
  addFenceRun(xMax, zMin, xMax, zMax); // East
  addFenceRun(xMax, zMax, xMin, zMax); // South
  addFenceRun(xMin, zMin, xMin, 59.0); // West North wing
  addFenceRun(xMin, 64.0, xMin, zMax); // West South wing (leaving open gate 59..64)

  // Two White Metallic Goals with Netting at West (x = 28.2) & East (x = 54.8)
  const goalPostMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.45,
  });
  const goalNetMat = new THREE.MeshStandardMaterial({
    map: wireMeshTex,
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.65,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    roughness: 0.75,
  });

  const addGoal = (goalX: number, dirToField: number) => {
    const goalGroup = new THREE.Group();
    goalGroup.position.set(goalX, 0.05, cz);
    const gWidth = 4.2;
    const gHeight = 2.05;
    const gDepth = 1.05;
    const backX = -dirToField * gDepth;

    // Front posts & crossbar
    [-gWidth / 2, gWidth / 2].forEach((gz) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, gHeight, 10), goalPostMat);
      post.position.set(0, gHeight / 2, gz);
      post.castShadow = true;
      goalGroup.add(post);

      const backSupport = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, gDepth, 8), goalPostMat);
      backSupport.rotation.z = Math.PI / 2;
      backSupport.position.set(backX / 2, 0.04, gz);
      goalGroup.add(backSupport);

      const topSupport = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, gDepth, 8), goalPostMat);
      topSupport.rotation.z = Math.PI / 2;
      topSupport.position.set(backX / 2, gHeight, gz);
      goalGroup.add(topSupport);

      const backVert = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, gHeight, 8), goalPostMat);
      backVert.position.set(backX, gHeight / 2, gz);
      goalGroup.add(backVert);
    });

    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, gWidth + 0.11, 10), goalPostMat);
    crossbar.rotation.x = Math.PI / 2;
    crossbar.position.set(0, gHeight, 0);
    crossbar.castShadow = true;
    goalGroup.add(crossbar);

    const groundBackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, gWidth, 8), goalPostMat);
    groundBackBar.rotation.x = Math.PI / 2;
    groundBackBar.position.set(backX, 0.04, 0);
    goalGroup.add(groundBackBar);

    // Goal nets (back, top, sides)
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(gWidth, gHeight), goalNetMat);
    backNet.position.set(backX, gHeight / 2, 0);
    backNet.rotation.y = Math.PI / 2;
    goalGroup.add(backNet);

    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(gDepth, gWidth), goalNetMat);
    topNet.position.set(backX / 2, gHeight, 0);
    topNet.rotation.x = Math.PI / 2;
    goalGroup.add(topNet);

    [-gWidth / 2, gWidth / 2].forEach((gz) => {
      const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(gDepth, gHeight), goalNetMat);
      sideNet.position.set(backX / 2, gHeight / 2, gz);
      goalGroup.add(sideNet);
    });

    group.add(goalGroup);
  };

  addGoal(28.35, 1);  // West goal
  addGoal(54.65, -1); // East goal

  // 2 Composite Multi-Part Players facing each other near opposite goals
  const player1 = buildFootballPlayer(32.8, cz, Math.PI / 2, 0x1d4ed8, 0x0f172a);
  const player2 = buildFootballPlayer(50.2, cz, -Math.PI / 2, 0xdc2626, 0xf8fafc);
  group.add(player1.group);
  group.add(player2.group);

  // Soccer Ball + soft ground shadow
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 18, 14),
    new THREE.MeshStandardMaterial({
      map: turfTex.ballMap,
      roughness: 0.42,
      metalness: 0.05,
    })
  );
  ball.position.set(33.4, 0.22, cz);
  ball.castShadow = true;
  group.add(ball);

  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 14),
    new THREE.MeshBasicMaterial({
      color: 0x051a0d,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.position.set(33.4, 0.056, cz);
  group.add(ballShadow);

  return {
    group,
    animRig: { player1, player2, ball, ballShadow },
  };
}

function kickEnvelope(phase: number, center: number, width: number): number {
  let d = Math.abs(phase - center);
  if (d > 0.5) d = 1.0 - d;
  if (d > width) return 0;
  const n = d / width;
  return Math.cos(n * Math.PI * 0.5);
}

export function updateFootballAnimation(
  rig: FootballAnimRig,
  elapsedSec: number,
  dt: number
): void {
  const cycleSec = 4.6;
  const phase = (elapsedSec % cycleSec) / cycleSec; // 0..1 continuous loop

  const p1FootX = 33.25;
  const p2FootX = 49.75;
  const centerZ = 61.5;

  let ballX = p1FootX;
  let ballY = 0.22;
  let ballZ = centerZ;

  if (phase < 0.46) {
    // Pass from Player 1 (West) to Player 2 (East)
    const u = phase / 0.46;
    const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    ballX = THREE.MathUtils.lerp(p1FootX, p2FootX, ease);
    ballY = 0.22 + Math.sin(u * Math.PI) * 0.42;
    ballZ = centerZ + Math.sin(u * Math.PI) * 0.35;
    rig.ball.rotation.z -= dt * 11;
    rig.ball.rotation.x += dt * 3;
  } else if (phase < 0.54) {
    // Player 2 reception & windup kick
    const u = (phase - 0.46) / 0.08;
    ballX = p2FootX - Math.sin(u * Math.PI) * 0.18;
    ballY = 0.22;
    ballZ = centerZ;
  } else if (phase < 0.96) {
    // Return pass from Player 2 (East) to Player 1 (West)
    const u = (phase - 0.54) / 0.42;
    const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    ballX = THREE.MathUtils.lerp(p2FootX, p1FootX, ease);
    ballY = 0.22 + Math.sin(u * Math.PI) * 0.38;
    ballZ = centerZ - Math.sin(u * Math.PI) * 0.35;
    rig.ball.rotation.z += dt * 11;
    rig.ball.rotation.x -= dt * 3;
  } else {
    // Player 1 reception & windup kick
    const u = (phase - 0.96) / 0.04;
    ballX = p1FootX + Math.sin(u * Math.PI) * 0.16;
    ballY = 0.22;
    ballZ = centerZ;
  }

  rig.ball.position.set(ballX, ballY, ballZ);
  rig.ballShadow.position.set(ballX, 0.056, ballZ);
  const shadowScale = Math.max(0.6, 1.0 - (ballY - 0.22) * 0.65);
  rig.ballShadow.scale.setScalar(shadowScale);

  // Smooth kick & idle athletic breathing for Player 1 (kicks around phase ~0.0) & Player 2 (kicks around phase ~0.5)
  const k1 = kickEnvelope(phase, 0.0, 0.11);
  const k1Back = kickEnvelope(phase, 0.93, 0.07);
  rig.player1.rightLegPivot.rotation.x = -k1 * 0.85 + k1Back * 0.42;
  rig.player1.leftLegPivot.rotation.x = k1 * 0.18;
  rig.player1.torsoGroup.rotation.x = -k1 * 0.14 + Math.sin(elapsedSec * 2.5) * 0.03;
  rig.player1.leftArmPivot.rotation.x = -k1 * 0.45 + Math.sin(elapsedSec * 2.5) * 0.08;
  rig.player1.rightArmPivot.rotation.x = k1 * 0.35 - Math.sin(elapsedSec * 2.5) * 0.08;

  const k2 = kickEnvelope(phase, 0.52, 0.11);
  const k2Back = kickEnvelope(phase, 0.45, 0.07);
  rig.player2.rightLegPivot.rotation.x = -k2 * 0.85 + k2Back * 0.42;
  rig.player2.leftLegPivot.rotation.x = k2 * 0.18;
  rig.player2.torsoGroup.rotation.x = -k2 * 0.14 + Math.sin(elapsedSec * 2.5 + 1.2) * 0.03;
  rig.player2.leftArmPivot.rotation.x = -k2 * 0.45 + Math.sin(elapsedSec * 2.5 + 1.2) * 0.08;
  rig.player2.rightArmPivot.rotation.x = k2 * 0.35 - Math.sin(elapsedSec * 2.5 + 1.2) * 0.08;
}

export function createPhotometricLuxHeatmap(): HeatmapRig {
  const lightPosLux: THREE.Vector4[] = [];
  const lightAim: THREE.Vector4[] = [];
  for (let i = 0; i < MAX_HEATMAP_LIGHTS; i++) {
    lightPosLux.push(new THREE.Vector4(0, 0, 0, 1));
    lightAim.push(new THREE.Vector4(0, 0, 0, 1));
  }

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uOpacity: { value: 0.0 },
      uLightPosLux: { value: lightPosLux },
      uLightAim: { value: lightAim },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec4 uLightPosLux[${MAX_HEATMAP_LIGHTS}];
      uniform vec4 uLightAim[${MAX_HEATMAP_LIGHTS}];
      varying vec3 vWorldPos;

      vec3 luxThermalColor(float lux) {
        vec3 cCold = vec3(0.043, 0.098, 0.220);   // 0-20 lx: cold dark navy
        vec3 cBlue = vec3(0.114, 0.306, 0.847);   // ~40 lx: cobalt blue
        vec3 cCyan = vec3(0.055, 0.647, 0.914);   // ~75 lx: cyan
        vec3 cGreen = vec3(0.133, 0.773, 0.369);  // 100-200 lx: green
        vec3 cYellow = vec3(0.918, 0.702, 0.031); // 200-350 lx: yellow
        vec3 cOrange = vec3(0.976, 0.451, 0.086); // 350-420 lx: orange
        vec3 cRed = vec3(0.937, 0.267, 0.267);    // >420 lx: red

        if (lux < 20.0) {
          return mix(cCold, cBlue, smoothstep(0.0, 20.0, lux) * 0.5);
        } else if (lux < 55.0) {
          return mix(cBlue, cCyan, smoothstep(20.0, 55.0, lux));
        } else if (lux < 110.0) {
          return mix(cCyan, cGreen, smoothstep(55.0, 110.0, lux));
        } else if (lux < 210.0) {
          return mix(cGreen, cYellow, smoothstep(110.0, 210.0, lux));
        } else if (lux < 350.0) {
          return mix(cYellow, cOrange, smoothstep(210.0, 350.0, lux));
        } else {
          return mix(cOrange, cRed, smoothstep(350.0, 440.0, lux));
        }
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float totalLux = 0.0;

        for (int i = 0; i < ${MAX_HEATMAP_LIGHTS}; i++) {
          vec4 lData = uLightPosLux[i];
          float peakLux = lData.z;
          if (peakLux > 0.5) {
            vec4 aimData = uLightAim[i];
            vec2 center = mix(lData.xy, aimData.xy, aimData.z);
            vec2 delta = p - center;
            float dist2 = dot(delta, delta);
            float r2 = max(lData.w, 1.0);
            float atten = pow(r2 / (dist2 + r2), 1.65);
            totalLux += peakLux * atten;
          }
        }

        // Subtle iso-lux contour lines every 50 lx
        float contourPhase = fract(totalLux / 50.0);
        float contour = (1.0 - smoothstep(0.0, 0.07, min(contourPhase, 1.0 - contourPhase))) * step(25.0, totalLux);

        vec3 col = luxThermalColor(totalLux);
        col = mix(col, vec3(1.0), contour * 0.22);

        float baseAlpha = mix(0.42, 0.78, smoothstep(0.0, 280.0, totalLux));
        gl_FragColor = vec4(col, baseAlpha * uOpacity);
      }
    `,
  });

  // Plane covering entire interactive complex including EV bay north extension (x: -30..74, z: -24..84)
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(104, 108), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(22, 0.11, 30);
  mesh.renderOrder = 3;
  mesh.visible = false;

  return {
    mesh,
    material,
    lightPosLux,
    lightAim,
    currentLux: new Float32Array(MAX_HEATMAP_LIGHTS),
  };
}

export function updatePhotometricLuxHeatmap(
  rig: HeatmapRig,
  luminaireStates: Record<string, boolean>,
  generatorOn: boolean,
  anyLightEnabled: boolean,
  showHeatmap: boolean,
  dt: number
): void {
  const targetOp = showHeatmap ? 1.0 : 0.0;
  rig.material.uniforms.uOpacity.value = THREE.MathUtils.damp(
    rig.material.uniforms.uOpacity.value,
    targetOp,
    12,
    dt
  );
  rig.mesh.visible = rig.material.uniforms.uOpacity.value > 0.01;
  if (!rig.mesh.visible) return;

  let slot = 0;

  // All 29 LUMINAIRES (12 residential + 2 Leyder + 6 Galpón + 5 Vial + 4 Cancha)
  for (let i = 0; i < LUMINAIRES.length && slot < MAX_HEATMAP_LIGHTS; i++) {
    const lum = LUMINAIRES[i];
    const rawOn = luminaireStates[lum.id] ?? true;
    const isOn = lum.houseId === 'leyder' ? rawOn && generatorOn : rawOn;

    let targetLux = 0.0;
    let radiusSq = 4.5;
    let aimX = lum.position[0];
    let aimZ = lum.position[2];
    let aimBias = 0.0;

    if (lum.category === 'vial') {
      targetLux = isOn ? lum.achievedLux * 1.25 : 0.0;
      radiusSq = 18.0;
      aimX = lum.targetPosition ? lum.targetPosition[0] : lum.position[0];
      aimZ = lum.targetPosition ? lum.targetPosition[2] : lum.position[2];
      aimBias = 0.72;
    } else if (lum.category === 'reflector') {
      // 4 sports pitch corner floodlights overlapping to 240-310 lx at center
      targetLux = isOn ? 148.0 : 0.0;
      radiusSq = 95.0;
      aimX = lum.targetPosition ? lum.targetPosition[0] : 41.5;
      aimZ = lum.targetPosition ? lum.targetPosition[2] : 61.5;
      aimBias = 0.62;
    } else if (lum.houseId === 'galpon') {
      targetLux = isOn ? 78.0 : 0.0;
      radiusSq = 14.0;
    } else if (lum.houseId === 'ev') {
      // 2 canopy LEDs overlapping to ~190-235 lx across the 6.4m x 9.2m EV charging bay
      targetLux = isOn ? 145.0 : 0.0;
      radiusSq = 12.5;
    } else if (lum.category === 'braquete') {
      targetLux = isOn ? lum.achievedLux * 1.05 : 0.0;
      radiusSq = 3.2;
    } else {
      // Indoor residential panels / downlights / incandescentes
      targetLux = isOn ? lum.achievedLux * 1.22 : 0.0;
      radiusSq = 3.6;
    }

    rig.currentLux[slot] = THREE.MathUtils.damp(rig.currentLux[slot], targetLux, 14, dt);
    rig.lightPosLux[slot].set(lum.position[0], lum.position[2], rig.currentLux[slot], radiusSq);
    rig.lightAim[slot].set(aimX, aimZ, aimBias, 1.0);
    slot += 1;
  }

  // 4 Internal Substation SE-01 LED Floodlight Towers
  const subCorners: [number, number][] = [
    [29.8, 18.3],
    [54.2, 18.3],
    [29.8, 43.7],
    [54.2, 43.7],
  ];
  for (let c = 0; c < subCorners.length && slot < MAX_HEATMAP_LIGHTS; c++) {
    const [fx, fz] = subCorners[c];
    const targetSubLux = anyLightEnabled ? 135.0 : 0.0;
    rig.currentLux[slot] = THREE.MathUtils.damp(rig.currentLux[slot], targetSubLux, 12, dt);
    rig.lightPosLux[slot].set(fx, fz, rig.currentLux[slot], 82.0);
    rig.lightAim[slot].set(42.0, 31.0, 0.55, 1.0);
    slot += 1;
  }

  // Wind Park base pads subtle service lighting (AE-01 & AE-02)
  const wtPads: [number, number][] = [
    [-11.0, 56.0],
    [11.0, 56.0],
  ];
  for (let w = 0; w < wtPads.length && slot < MAX_HEATMAP_LIGHTS; w++) {
    const [wx, wz] = wtPads[w];
    const targetWtLux = anyLightEnabled ? 42.0 : 0.0;
    rig.currentLux[slot] = THREE.MathUtils.damp(rig.currentLux[slot], targetWtLux, 12, dt);
    rig.lightPosLux[slot].set(wx, wz, rig.currentLux[slot], 22.0);
    rig.lightAim[slot].set(wx, wz, 0.0, 1.0);
    slot += 1;
  }
}
