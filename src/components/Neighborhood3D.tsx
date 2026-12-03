import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HOUSES, LUMINAIRES, LuminaireSpec } from '../data/lightingData';

export type TimeOfDay = 'day' | 'sunset' | 'night';
export type WorldCameraMode = 'explore' | 'scan';

export interface NavInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  zoomIn: boolean;
  zoomOut: boolean;
}

interface Neighborhood3DProps {
  cameraMode: WorldCameraMode;
  timeOfDay: TimeOfDay;
  luminaireStates: Record<string, boolean>;
  selectedLuminaireId: string | null;
  onSelectLuminaire: (luminaire: LuminaireSpec | null) => void;
  navInputRef: React.MutableRefObject<NavInputState>;
  focusTargetRequest: { id: string; seq: number } | null;
  resetCameraSeq: number;
}

interface LuminaireRig {
  spec: LuminaireSpec;
  light: THREE.PointLight | THREE.SpotLight;
  bulbMaterial: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMaterial: THREE.MeshBasicMaterial;
  hitMesh: THREE.Mesh;
  baseIntensity: number;
}

// Reusable scratch objects to eliminate per-frame GC
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _targetBg = new THREE.Color();
const _targetFog = new THREE.Color();
const _targetSun = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();

function createWoodTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#9f6e44';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    const shade = ((y / plankH) % 2 === 0 ? 10 : -8) + Math.sin(y) * 5;
    ctx.fillStyle = `rgb(${160 + shade}, ${112 + shade * 0.7}, ${70 + shade * 0.5})`;
    ctx.fillRect(0, y, 512, plankH - 2);
    ctx.fillStyle = 'rgba(55, 32, 16, 0.45)';
    ctx.fillRect(0, y + plankH - 2, 512, 2);

    bCtx.fillStyle = '#323232';
    bCtx.fillRect(0, y + plankH - 2, 512, 2);

    ctx.strokeStyle = 'rgba(82, 46, 20, 0.2)';
    bCtx.strokeStyle = 'rgba(135, 135, 135, 0.35)';
    ctx.lineWidth = 1;
    bCtx.lineWidth = 1;
    for (let g = 0; g < 6; g++) {
      const gy = y + 8 + g * 9;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + 3, 340, gy - 3, 512, gy + 1);
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.bezierCurveTo(170, gy + 3, 340, gy - 3, 512, gy + 1);
      bCtx.stroke();
    }

    const jointX = ((y / plankH) * 190 + 120) % 512;
    ctx.fillStyle = 'rgba(50, 28, 12, 0.45)';
    ctx.fillRect(jointX, y, 2, plankH);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(jointX, y, 2, plankH);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function createTileTexture(
  maxAniso: number,
  baseHex: string,
  groutHex: string,
  tilesPerSide = 6
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, 512, 512);

  const step = 512 / tilesPerSide;
  for (let row = 0; row < tilesPerSide; row++) {
    for (let col = 0; col < tilesPerSide; col++) {
      const jitter = ((row * 7 + col * 13) % 5) - 2;
      ctx.fillStyle = baseHex;
      ctx.fillRect(col * step + 3, row * step + 3, step - 6, step - 6);
      if (jitter !== 0) {
        ctx.fillStyle = jitter > 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(col * step + 3, row * step + 3, step - 6, step - 6);
      }
      bCtx.fillStyle = '#d8d8d8';
      bCtx.fillRect(col * step + 3, row * step + 3, step - 6, step - 6);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function createWallStuccoBrickTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#dce2ea';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#b0b0b0';
  bCtx.fillRect(0, 0, 512, 512);

  // Subtle architectural masonry / plaster course lines
  const rowH = 32;
  const brickW = 64;
  for (let r = 0; r < 16; r++) {
    const y = r * rowH;
    const offset = (r % 2) * (brickW / 2);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fillRect(0, y, 512, 2);
    bCtx.fillStyle = '#606060';
    bCtx.fillRect(0, y, 512, 2);

    for (let c = -1; c < 9; c++) {
      const x = c * brickW + offset;
      const tone = 218 + ((r * 5 + c * 11) % 14);
      ctx.fillStyle = `rgba(${tone}, ${tone + 4}, ${tone + 10}, 0.45)`;
      ctx.fillRect(x + 2, y + 2, brickW - 4, rowH - 4);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.fillRect(x, y, 2, rowH);
      bCtx.fillStyle = '#686868';
      bCtx.fillRect(x, y, 2, rowH);
    }
  }

  // Fine stucco grain
  for (let i = 0; i < 3500; i++) {
    const px = (i * 89) % 512;
    const py = (i * 157 + Math.floor(i / 6) * 23) % 512;
    const v = 155 + (i % 70);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(px, py, 2, 2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.5);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 1.5);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function createRoofTileTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#8b422d';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 32) {
    const grad = ctx.createLinearGradient(x, 0, x + 32, 0);
    grad.addColorStop(0, '#723321');
    grad.addColorStop(0.5, '#a85138');
    grad.addColorStop(1, '#682c1c');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 32, 256);

    const bGrad = bCtx.createLinearGradient(x, 0, x + 32, 0);
    bGrad.addColorStop(0, '#444444');
    bGrad.addColorStop(0.5, '#eeeeee');
    bGrad.addColorStop(1, '#444444');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, 32, 256);
  }
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = 'rgba(30, 12, 8, 0.35)';
    ctx.fillRect(0, y, 256, 3);
    bCtx.fillStyle = '#252525';
    bCtx.fillRect(0, y, 256, 3);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 1);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4, 1);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function createAsphaltTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#292e38';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 8500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137 + Math.floor(i / 7) * 19) % 512;
    const v = 32 + ((i * 29) % 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);

    const bv = 90 + ((i * 41) % 120);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(10, 2.5);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(10, 2.5);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function createGrassTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#386838';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193 + Math.floor(i / 5) * 13) % 512;
    const g = 80 + ((i * 31) % 44);
    ctx.fillStyle = `rgb(${Math.round(g * 0.54)}, ${g}, ${Math.round(g * 0.5)})`;
    ctx.fillRect(x, y, 2, 4);

    const bv = 100 + ((i * 37) % 110);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 3);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(18, 18);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(18, 18);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function createSidewalkTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#b4b9c0';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#b8b8b8';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const x = (i * 67) % 512;
    const y = (i * 149) % 512;
    const v = 165 + ((i * 17) % 30);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(65, 72, 82, 0.45)';
  ctx.lineWidth = 4;
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 4;

  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, 512);
    bCtx.stroke();
  }
  for (let y = 0; y <= 512; y += 256) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(12, 1);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(12, 1);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

// Monumental 3D Extruded "MEJÍA SAC" architectural skyline sign
function buildMonumentalBrandSign(): {
  group: THREE.Group;
  backGlowMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  group.position.set(0, 0, -12.8);

  const makeShape = (pts: [number, number][], holePts?: [number, number][]): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    if (holePts && holePts.length > 2) {
      const h = new THREE.Path();
      h.moveTo(holePts[0][0], holePts[0][1]);
      for (let i = 1; i < holePts.length; i++) h.lineTo(holePts[i][0], holePts[i][1]);
      h.closePath();
      s.holes.push(h);
    }
    return s;
  };

  const glyphs: { shapes: THREE.Shape[]; width: number }[] = [
    // M
    {
      width: 2.15,
      shapes: [
        makeShape([
          [0, 0],
          [0.44, 0],
          [0.44, 1.85],
          [1.07, 0.85],
          [1.7, 1.85],
          [1.7, 0],
          [2.15, 0],
          [2.15, 2.8],
          [1.66, 2.8],
          [1.07, 1.68],
          [0.48, 2.8],
          [0, 2.8],
        ]),
      ],
    },
    // E
    {
      width: 1.65,
      shapes: [
        makeShape([
          [0, 0],
          [1.65, 0],
          [1.65, 0.44],
          [0.45, 0.44],
          [0.45, 1.18],
          [1.42, 1.18],
          [1.42, 1.62],
          [0.45, 1.62],
          [0.45, 2.36],
          [1.65, 2.36],
          [1.65, 2.8],
          [0, 2.8],
        ]),
      ],
    },
    // J
    {
      width: 1.55,
      shapes: [
        makeShape([
          [0, 0.36],
          [0.3, 0],
          [1.26, 0],
          [1.55, 0.36],
          [1.55, 2.8],
          [1.1, 2.8],
          [1.1, 0.45],
          [0.44, 0.45],
          [0.44, 0.88],
          [0, 0.88],
        ]),
      ],
    },
    // Í (stem + acute accent)
    {
      width: 0.72,
      shapes: [
        makeShape([
          [0.12, 0],
          [0.58, 0],
          [0.58, 2.8],
          [0.12, 2.8],
        ]),
        makeShape([
          [0.2, 3.02],
          [0.54, 3.02],
          [0.82, 3.48],
          [0.42, 3.48],
        ]),
      ],
    },
    // A
    {
      width: 1.9,
      shapes: [
        makeShape(
          [
            [0, 0],
            [0.46, 0],
            [0.64, 0.62],
            [1.26, 0.62],
            [1.44, 0],
            [1.9, 0],
            [1.2, 2.8],
            [0.7, 2.8],
          ],
          [
            [0.74, 1.05],
            [0.95, 2.15],
            [1.16, 1.05],
          ]
        ),
      ],
    },
    // Space
    { width: 1.05, shapes: [] },
    // S
    {
      width: 1.7,
      shapes: [
        makeShape([
          [0, 0.35],
          [0.28, 0],
          [1.42, 0],
          [1.7, 0.35],
          [1.7, 1.24],
          [1.42, 1.58],
          [0.44, 1.58],
          [0.44, 2.36],
          [1.26, 2.36],
          [1.26, 2.04],
          [1.7, 2.04],
          [1.7, 2.45],
          [1.42, 2.8],
          [0.28, 2.8],
          [0, 2.45],
          [0, 1.52],
          [0.28, 1.18],
          [1.26, 1.18],
          [1.26, 0.44],
          [0.44, 0.44],
          [0.44, 0.78],
          [0, 0.78],
        ]),
      ],
    },
    // A
    {
      width: 1.9,
      shapes: [
        makeShape(
          [
            [0, 0],
            [0.46, 0],
            [0.64, 0.62],
            [1.26, 0.62],
            [1.44, 0],
            [1.9, 0],
            [1.2, 2.8],
            [0.7, 2.8],
          ],
          [
            [0.74, 1.05],
            [0.95, 2.15],
            [1.16, 1.05],
          ]
        ),
      ],
    },
    // C
    {
      width: 1.65,
      shapes: [
        makeShape([
          [0, 0.35],
          [0.3, 0],
          [1.38, 0],
          [1.65, 0.35],
          [1.65, 0.82],
          [1.2, 0.82],
          [1.2, 0.44],
          [0.44, 0.44],
          [0.44, 2.36],
          [1.2, 2.36],
          [1.2, 1.98],
          [1.65, 1.98],
          [1.65, 2.45],
          [1.38, 2.8],
          [0.3, 2.8],
          [0, 2.45],
        ]),
      ],
    },
  ];

  const gap = 0.5;
  const totalWidth = glyphs.reduce((acc, g) => acc + g.width, 0) + gap * (glyphs.length - 1);

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.8,
    metalness: 0.15,
  });
  const plinthTrimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.75,
  });

  // Solid architectural base plinth grounded at y=0
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(totalWidth + 3.0, 0.85, 1.6), plinthMat);
  plinth.position.set(0, 0.425, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(totalWidth + 3.2, 0.12, 1.74), plinthTrimMat);
  plinthCap.position.set(0, 0.91, 0);
  group.add(plinthCap);

  // Architectural brushed metal face + warm amber backlit side/halo material
  const frontFaceMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.78,
    roughness: 0.24,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.18,
  });

  const backGlowMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.5,
    roughness: 0.35,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.55,
  });

  const extrudeOpts: THREE.ExtrudeGeometryOptions = {
    depth: 0.65,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 8,
  };

  let cursorX = -totalWidth / 2;
  glyphs.forEach((g) => {
    g.shapes.forEach((shape) => {
      const geo = new THREE.ExtrudeGeometry(shape, extrudeOpts);
      const mesh = new THREE.Mesh(geo, [frontFaceMat, backGlowMat]);
      mesh.position.set(cursorX, 0.98, -0.32);
      mesh.castShadow = true;
      group.add(mesh);
    });
    cursorX += g.width + gap;
  });

  // Subtle architectural uplight bar along the plinth top
  const glowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(totalWidth + 1.2, 0.04, 0.12),
    backGlowMat
  );
  glowStrip.position.set(0, 0.98, 0.52);
  group.add(glowStrip);

  return { group, backGlowMat };
}

// Composite procedural 3D tree
function buildCompositeTree(
  x: number,
  z: number,
  scale: number,
  trunkMat: THREE.Material,
  foliageMatA: THREE.Material,
  foliageMatB: THREE.Material
): THREE.Group {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.85, 8), trunkMat);
  trunk.position.y = 0.925;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.27, 0.25, 8), trunkMat);
  flare.position.y = 0.125;
  tree.add(flare);

  const branch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 6), trunkMat);
  branch1.position.set(0.24, 1.65, 0.1);
  branch1.rotation.z = -0.55;
  branch1.rotation.x = 0.2;
  tree.add(branch1);

  const branch2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.85, 6), trunkMat);
  branch2.position.set(-0.22, 1.55, -0.14);
  branch2.rotation.z = 0.5;
  branch2.rotation.x = -0.25;
  tree.add(branch2);

  const crownMain = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), foliageMatA);
  crownMain.position.set(0, 2.55, 0);
  crownMain.castShadow = true;
  crownMain.receiveShadow = true;
  tree.add(crownMain);

  const crownLeft = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), foliageMatB);
  crownLeft.position.set(-0.55, 2.25, -0.22);
  crownLeft.castShadow = true;
  tree.add(crownLeft);

  const crownRight = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1), foliageMatA);
  crownRight.position.set(0.54, 2.32, 0.24);
  crownRight.castShadow = true;
  tree.add(crownRight);

  const crownTop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), foliageMatB);
  crownTop.position.set(0.08, 3.15, -0.08);
  crownTop.castShadow = true;
  tree.add(crownTop);

  tree.scale.setScalar(scale);
  return tree;
}

function buildBed(x: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.05, z);
  g.rotation.y = rotY;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.7, metalness: 0.05 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88, metalness: 0.0 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x3b6e8c, roughness: 0.85, metalness: 0.0 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.24, 1.9), woodMat);
  frame.position.y = 0.12;
  frame.receiveShadow = true;
  g.add(frame);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.72, 0.08), woodMat);
  headboard.position.set(0, 0.36, -0.92);
  g.add(headboard);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.18, 1.82), mattressMat);
  mattress.position.set(0, 0.31, 0);
  mattress.receiveShadow = true;
  g.add(mattress);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.19, 1.15), blanketMat);
  blanket.position.set(0, 0.315, 0.34);
  g.add(blanket);

  const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.32), pillowMat);
  pillow1.position.set(-0.3, 0.44, -0.68);
  g.add(pillow1);

  const pillow2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.32), pillowMat);
  pillow2.position.set(0.3, 0.44, -0.68);
  g.add(pillow2);

  const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.42), woodMat);
  nightstand.position.set(0.92, 0.23, -0.74);
  g.add(nightstand);

  return g;
}

function buildDiningSet(x: number, z: number, round = false): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.05, z);

  const tableWood = new THREE.MeshStandardMaterial({ color: 0x7c4f2d, roughness: 0.5, metalness: 0.06 });
  const legMetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.72 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85, metalness: 0.0 });

  if (round) {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 20), tableWood);
    top.position.y = 0.74;
    top.receiveShadow = true;
    g.add(top);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.72, 12), legMetal);
    pedestal.position.y = 0.36;
    g.add(pedestal);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.04, 16), legMetal);
    base.position.y = 0.02;
    g.add(base);
  } else {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, 0.8), tableWood);
    top.position.y = 0.74;
    top.receiveShadow = true;
    g.add(top);

    const legGeo = new THREE.BoxGeometry(0.05, 0.72, 0.05);
    [
      [-0.55, -0.33],
      [0.55, -0.33],
      [-0.55, 0.33],
      [0.55, 0.33],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, legMetal);
      leg.position.set(lx, 0.36, lz);
      g.add(leg);
    });
  }

  const chairOffsets: [number, number, number][] = round
    ? [
        [0, -0.78, 0],
        [0, 0.78, Math.PI],
        [-0.78, 0, Math.PI / 2],
        [0.78, 0, -Math.PI / 2],
      ]
    : [
        [-0.32, -0.55, 0],
        [0.32, -0.55, 0],
        [-0.32, 0.55, Math.PI],
        [0.32, 0.55, Math.PI],
      ];

  chairOffsets.forEach(([cx, cz, ry]) => {
    const chair = new THREE.Group();
    chair.position.set(cx, 0, cz);
    chair.rotation.y = ry;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.38), cushionMat);
    seat.position.y = 0.44;
    chair.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.04), tableWood);
    back.position.set(0, 0.64, -0.17);
    chair.add(back);

    const cLegGeo = new THREE.BoxGeometry(0.035, 0.44, 0.035);
    [
      [-0.15, -0.15],
      [0.15, -0.15],
      [-0.15, 0.15],
      [0.15, 0.15],
    ].forEach(([lx, lz]) => {
      const cl = new THREE.Mesh(cLegGeo, legMetal);
      cl.position.set(lx, 0.22, lz);
      chair.add(cl);
    });
    g.add(chair);
  });

  return g;
}

function buildSofaGroup(x: number, z: number, rotY: number, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.05, z);
  g.rotation.y = rotY;

  const fabricMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.88, metalness: 0.0 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.65, metalness: 0.08 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.18 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.78), baseMat);
  base.position.y = 0.14;
  g.add(base);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 0.68), fabricMat);
  seat.position.set(0, 0.3, 0.04);
  g.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.48, 0.18), fabricMat);
  backrest.position.set(0, 0.52, -0.3);
  g.add(backrest);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.78), fabricMat);
  armL.position.set(-0.81, 0.36, 0);
  g.add(armL);

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.78), fabricMat);
  armR.position.set(0.81, 0.36, 0);
  g.add(armR);

  const coffeeTop = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 0.48), glassMat);
  coffeeTop.position.set(0, 0.36, 0.9);
  g.add(coffeeTop);

  const coffeeBase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.32, 0.32), baseMat);
  coffeeBase.position.set(0, 0.18, 0.9);
  g.add(coffeeBase);

  return g;
}

function buildKitchenUnit(x: number, z: number, rotY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.05, z);
  g.rotation.y = rotY;

  const cabMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6, metalness: 0.05 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.18 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.8 });
  const burnerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.45 });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.82, 0.58), cabMat);
  cabinet.position.set(-0.25, 0.41, 0);
  g.add(cabinet);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.05, 0.62), topMat);
  counterTop.position.set(-0.25, 0.845, 0);
  g.add(counterTop);

  const sink = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.38), steelMat);
  sink.position.set(-0.68, 0.875, 0);
  g.add(sink);

  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.22, 8), steelMat);
  faucet.position.set(-0.68, 0.98, -0.18);
  g.add(faucet);

  const stove = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.45), burnerMat);
  stove.position.set(0.22, 0.875, 0);
  g.add(stove);

  const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.58, 0.62), steelMat);
  fridge.position.set(0.98, 0.79, 0);
  g.add(fridge);

  return g;
}

export const Neighborhood3D: React.FC<Neighborhood3DProps> = ({
  cameraMode,
  timeOfDay,
  luminaireStates,
  selectedLuminaireId,
  onSelectLuminaire,
  navInputRef,
  focusTargetRequest,
  resetCameraSeq,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const cameraModeRef = useRef<WorldCameraMode>(cameraMode);
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const luminaireStatesRef = useRef<Record<string, boolean>>(luminaireStates);
  const selectedIdRef = useRef<string | null>(selectedLuminaireId);
  const onSelectRef = useRef(onSelectLuminaire);

  cameraModeRef.current = cameraMode;
  timeOfDayRef.current = timeOfDay;
  luminaireStatesRef.current = luminaireStates;
  selectedIdRef.current = selectedLuminaireId;
  onSelectRef.current = onSelectLuminaire;

  const sceneBridgeRef = useRef<{
    applyCameraMode: (mode: WorldCameraMode) => void;
    focusLuminaire: (id: string) => void;
    resetCamera: () => void;
  } | null>(null);

  useEffect(() => {
    sceneBridgeRef.current?.applyCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    if (focusTargetRequest) {
      sceneBridgeRef.current?.focusLuminaire(focusTargetRequest.id);
    }
  }, [focusTargetRequest]);

  useEffect(() => {
    if (resetCameraSeq > 0) {
      sceneBridgeRef.current?.resetCamera();
    }
  }, [resetCameraSeq]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8ec5ea);
    scene.fog = new THREE.FogExp2(0x8ec5ea, 0.01);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 200);
    camera.position.set(0, 14, 18);

    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enableDamping = !isSoftwareGl;
    orbitControls.dampingFactor = 0.07;
    orbitControls.minDistance = 4;
    orbitControls.maxDistance = 46;
    orbitControls.maxPolarAngle = Math.PI / 2 - 0.04;
    orbitControls.target.set(0, 0.5, 0.5);

    const exploreState = {
      pos: new THREE.Vector3(0, 1.75, 6.2),
      yaw: 0.04,
      pitch: -0.04,
      targetFov: 58,
      isDragging: false,
      lastX: 0,
      lastY: 0,
    };

    let transitionTargetPos: THREE.Vector3 | null = null;
    let transitionLookAt: THREE.Vector3 | null = null;

    const cancelTransition = () => {
      transitionTargetPos = null;
      transitionLookAt = null;
    };
    orbitControls.addEventListener('start', cancelTransition);

    // Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xbbe1fa, 0x4b5563, 0.72);
    hemiLight.position.set(0, 40, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4dc, 1.55);
    sunLight.position.set(18, 28, 16);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 80;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    // Procedural Textures with bump maps & calibrated roughness
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const wood = createWoodTexture(maxAniso);
    const ceramic = createTileTexture(maxAniso, '#e5e7eb', '#94a3b8', 6);
    const stone = createTileTexture(maxAniso, '#d6d3d1', '#78716c', 4);
    const wallTex = createWallStuccoBrickTextures(maxAniso);
    const roofTex = createRoofTileTextures(maxAniso);
    const asphalt = createAsphaltTextures(maxAniso);
    const grass = createGrassTextures(maxAniso);
    const sidewalk = createSidewalkTextures(maxAniso);

    // Ground
    const groundMat = new THREE.MeshStandardMaterial({
      map: grass.map,
      bumpMap: grass.bump,
      bumpScale: 0.02,
      roughness: 0.94,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    scene.add(ground);

    // Sidewalks & Curbs
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: sidewalk.map,
      bumpMap: sidewalk.bump,
      bumpScale: 0.018,
      roughness: 0.88,
      metalness: 0.02,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.85,
      metalness: 0.03,
    });

    const northSidewalk = new THREE.Mesh(new THREE.BoxGeometry(30, 0.1, 1.6), sidewalkMat);
    northSidewalk.position.set(0, 0.05, 2.2);
    northSidewalk.receiveShadow = true;
    scene.add(northSidewalk);

    const northCurb = new THREE.Mesh(new THREE.BoxGeometry(30, 0.14, 0.14), curbMat);
    northCurb.position.set(0, 0.07, 2.98);
    scene.add(northCurb);

    const southSidewalk = new THREE.Mesh(new THREE.BoxGeometry(30, 0.1, 1.6), sidewalkMat);
    southSidewalk.position.set(0, 0.05, 9.4);
    southSidewalk.receiveShadow = true;
    scene.add(southSidewalk);

    const southCurb = new THREE.Mesh(new THREE.BoxGeometry(30, 0.14, 0.14), curbMat);
    southCurb.position.set(0, 0.07, 8.62);
    scene.add(southCurb);

    // Asphalt Road
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: asphalt.map,
      bumpMap: asphalt.bump,
      bumpScale: 0.022,
      roughness: 0.84,
      metalness: 0.04,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(38, 5.6), asphaltMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.025, 5.8);
    road.receiveShadow = true;
    scene.add(road);

    const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72, metalness: 0.0 });
    for (let dx = -15; dx <= 15; dx += 2.6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.12), yellowLineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(dx, 0.032, 5.8);
      scene.add(dash);
    }
    const whitePaintMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68, metalness: 0.0 });
    for (let dz = 3.5; dz <= 8.1; dz += 0.65) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), whitePaintMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(-4.1, 0.032, dz);
      scene.add(stripe);
    }

    // Cutaway Houses with textured stucco/brick walls & perimeter tiled roof eaves
    const wallSemiMat = new THREE.MeshStandardMaterial({
      map: wallTex.map,
      bumpMap: wallTex.bump,
      bumpScale: 0.025,
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.46,
      roughness: 0.84,
      metalness: 0.02,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wallTrimMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.62,
      metalness: 0.18,
    });
    const roofEaveMat = new THREE.MeshStandardMaterial({
      map: roofTex.map,
      bumpMap: roofTex.bump,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.04,
    });
    const slabMat = new THREE.MeshStandardMaterial({
      map: sidewalk.map,
      color: 0xcbd5e1,
      roughness: 0.86,
      metalness: 0.03,
    });

    const addWallSegment = (
      parent: THREE.Group,
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      h = 2.65,
      thick = 0.12
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) return;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len, h, thick), wallSemiMat);
      wall.position.set((x1 + x2) / 2, h / 2 + 0.05, (z1 + z2) / 2);
      wall.rotation.y = -Math.atan2(dz, dx);
      parent.add(wall);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, thick + 0.02), wallTrimMat);
      cap.position.set((x1 + x2) / 2, h + 0.05, (z1 + z2) / 2);
      cap.rotation.y = -Math.atan2(dz, dx);
      parent.add(cap);
    };

    const boardMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.25 });
    const breakerAccentMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });

    HOUSES.forEach((house) => {
      const hGroup = new THREE.Group();

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(house.width + 0.3, 0.06, house.depth + 0.3),
        slabMat
      );
      slab.position.set(house.centerX, 0.03, house.centerZ);
      slab.receiveShadow = true;
      hGroup.add(slab);

      const walkway = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 1.45), sidewalkMat);
      walkway.position.set(house.doorPos[0], 0.025, 0.72);
      walkway.receiveShadow = true;
      hGroup.add(walkway);

      house.rooms.forEach((room) => {
        const rW = room.xMax - room.xMin;
        const rD = room.zMax - room.zMin;
        const set = room.floorType === 'wood' ? wood : room.floorType === 'ceramic' ? ceramic : stone;
        const floorMat = new THREE.MeshStandardMaterial({
          map: set.map,
          bumpMap: set.bump,
          bumpScale: 0.016,
          roughness: room.floorType === 'wood' ? 0.64 : 0.46,
          metalness: 0.04,
        });
        const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(rW - 0.04, rD - 0.04), floorMat);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set((room.xMin + room.xMax) / 2, 0.062, (room.zMin + room.zMax) / 2);
        floorMesh.receiveShadow = true;
        hGroup.add(floorMesh);
      });

      const xMin = house.centerX - house.width / 2;
      const xMax = house.centerX + house.width / 2;
      const zMin = house.centerZ - house.depth / 2;
      const zMax = house.centerZ + house.depth / 2;
      const doorX = house.doorPos[0];

      addWallSegment(hGroup, xMin, zMin, xMax, zMin);
      addWallSegment(hGroup, xMin, zMin, xMin, zMax);
      addWallSegment(hGroup, xMax, zMin, xMax, zMax);
      addWallSegment(hGroup, xMin, zMax, doorX - 0.48, zMax);
      addWallSegment(hGroup, doorX + 0.48, zMax, xMax, zMax);

      // Perimeter textured terracotta roof eaves (keeping interior open cutaway!)
      const eaveH = 0.08;
      const eaveDepth = 0.45;
      const frontEave = new THREE.Mesh(new THREE.BoxGeometry(house.width + 0.6, eaveH, eaveDepth), roofEaveMat);
      frontEave.position.set(house.centerX, 2.74, zMax + 0.14);
      frontEave.rotation.x = 0.18;
      hGroup.add(frontEave);

      const backEave = new THREE.Mesh(new THREE.BoxGeometry(house.width + 0.6, eaveH, eaveDepth), roofEaveMat);
      backEave.position.set(house.centerX, 2.74, zMin - 0.14);
      backEave.rotation.x = -0.18;
      hGroup.add(backEave);

      const leftEave = new THREE.Mesh(new THREE.BoxGeometry(eaveDepth, eaveH, house.depth + 0.5), roofEaveMat);
      leftEave.position.set(xMin - 0.14, 2.74, house.centerZ);
      leftEave.rotation.z = 0.18;
      hGroup.add(leftEave);

      const rightEave = new THREE.Mesh(new THREE.BoxGeometry(eaveDepth, eaveH, house.depth + 0.5), roofEaveMat);
      rightEave.position.set(xMax + 0.14, 2.74, house.centerZ);
      rightEave.rotation.z = -0.18;
      hGroup.add(rightEave);

      const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.14), wallTrimMat);
      doorFrameL.position.set(doorX - 0.48, 1.1, zMax);
      hGroup.add(doorFrameL);
      const doorFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.14), wallTrimMat);
      doorFrameR.position.set(doorX + 0.48, 1.1, zMax);
      hGroup.add(doorFrameR);

      if (house.id === 'casa1') {
        addWallSegment(hGroup, -8.1, -5.2, -8.1, -3.5);
        addWallSegment(hGroup, -8.1, -2.55, -8.1, -1.6);
        addWallSegment(hGroup, -8.1, -0.7, -8.1, 0.0);
        addWallSegment(hGroup, -8.1, -2.5, -6.5, -2.5);
      } else if (house.id === 'casa2') {
        addWallSegment(hGroup, 0.1, -5.2, 0.1, -4.1);
        addWallSegment(hGroup, 0.1, -3.15, 0.1, -1.65);
        addWallSegment(hGroup, 0.1, -0.7, 0.1, 0.0);
        addWallSegment(hGroup, -2.6, -2.5, -0.8, -2.5);
      } else {
        addWallSegment(hGroup, 5.6, -2.5, 7.1, -2.5);
        addWallSegment(hGroup, 8.0, -2.5, 9.0, -2.5);
        addWallSegment(hGroup, 9.9, -2.5, 10.8, -2.5);
        addWallSegment(hGroup, 8.2, -5.2, 8.2, -2.5);
      }

      const board = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.08), boardMat);
      board.position.set(house.boardPos[0], 1.55, house.boardPos[1] + 0.12);
      hGroup.add(board);
      const boardStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.02), breakerAccentMat);
      boardStripe.position.set(house.boardPos[0], 1.65, house.boardPos[1] + 0.165);
      hGroup.add(boardStripe);

      scene.add(hGroup);
    });

    // House Furniture
    scene.add(buildSofaGroup(-9.5, -4.3, 0, 0x475569));
    scene.add(buildDiningSet(-9.45, -1.55, false));
    scene.add(buildBed(-6.8, -4.05, 0));
    scene.add(buildKitchenUnit(-6.85, -0.65, Math.PI));

    scene.add(buildKitchenUnit(-1.25, -4.75, 0));
    scene.add(buildBed(-1.35, -1.25, Math.PI / 2));
    scene.add(buildSofaGroup(1.35, -4.35, 0, 0x3f6212));
    scene.add(buildDiningSet(1.35, -1.55, true));

    scene.add(buildBed(6.85, -4.0, 0));
    scene.add(buildKitchenUnit(9.5, -4.75, 0));
    scene.add(buildSofaGroup(9.35, -1.35, -Math.PI / 2, 0x7c2d12));
    scene.add(buildDiningSet(6.85, -1.25, true));

    // Trees & Shrubs
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92, metalness: 0.0 });
    const foliageMatA = new THREE.MeshStandardMaterial({ color: 0x2f6f3e, roughness: 0.85, metalness: 0.0 });
    const foliageMatB = new THREE.MeshStandardMaterial({ color: 0x3d824b, roughness: 0.82, metalness: 0.0 });

    const treeSpots: [number, number, number][] = [
      [-12.8, -3.2, 1.05],
      [-12.5, 1.0, 0.85],
      [-4.1, -3.8, 0.95],
      [4.1, -3.6, 1.02],
      [12.7, -2.8, 1.08],
      [12.4, 1.0, 0.88],
      [-9.5, -7.2, 1.15],
      [0.0, -7.5, 1.2],
      [9.5, -7.0, 1.12],
      [-11.5, 10.6, 0.95],
      [0.2, 10.8, 1.05],
      [11.0, 10.5, 0.92],
    ];
    treeSpots.forEach(([tx, tz, ts]) => {
      scene.add(buildCompositeTree(tx, tz, ts, trunkMat, foliageMatA, foliageMatB));
    });

    const shrubGeo = new THREE.DodecahedronGeometry(0.32, 0);
    const shrubCoords: [number, number][] = [
      [-10.4, 0.65],
      [-7.2, 0.65],
      [-5.9, 0.65],
      [-2.1, 0.65],
      [-0.6, 0.65],
      [2.2, 0.65],
      [5.9, 0.65],
      [8.6, 0.65],
      [10.2, 0.65],
      [-4.1, 0.8],
      [4.1, 0.8],
    ];
    const shrubInst = new THREE.InstancedMesh(shrubGeo, foliageMatB, shrubCoords.length);
    const dummy = new THREE.Object3D();
    const tintColor = new THREE.Color();
    shrubCoords.forEach(([sx, sz], idx) => {
      dummy.position.set(sx, 0.24, sz);
      dummy.scale.set(1.1, 0.85, 1.0);
      dummy.rotation.y = idx * 0.9;
      dummy.updateMatrix();
      shrubInst.setMatrixAt(idx, dummy.matrix);
      tintColor.setHSL(0.33 + (idx % 3) * 0.02, 0.45, 0.36 + (idx % 2) * 0.05);
      shrubInst.setColorAt(idx, tintColor);
    });
    shrubInst.instanceMatrix.needsUpdate = true;
    if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
    shrubInst.computeBoundingSphere();
    scene.add(shrubInst);

    // Monumental 3D Static Background Letters "MEJÍA SAC"
    const brandSign = buildMonumentalBrandSign();
    scene.add(brandSign.group);

    // Luminaires (12 interior/porch + 4 street poles)
    const metalFixtureMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.34,
      metalness: 0.76,
    });
    const darkPoleMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.8,
    });
    const concreteBaseMat = new THREE.MeshStandardMaterial({
      map: sidewalk.map,
      color: 0x94a3b8,
      roughness: 0.88,
      metalness: 0.04,
    });

    const luminaireRigs: LuminaireRig[] = [];
    const clickableHitMeshes: THREE.Mesh[] = [];

    const selectionRingGeo = new THREE.RingGeometry(0.32, 0.42, 32);
    const selectionRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const selectionRing = new THREE.Mesh(selectionRingGeo, selectionRingMat);
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.visible = false;
    scene.add(selectionRing);

    LUMINAIRES.forEach((spec) => {
      const [lx, ly, lz] = spec.position;
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(spec.lightColorHex),
        emissiveIntensity: 2.2,
        roughness: 0.2,
        metalness: 0.0,
      });

      const haloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(spec.lightColorHex),
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });

      if (spec.category === 'vial') {
        const poleGroup = new THREE.Group();
        poleGroup.position.set(lx, 0, 2.75);

        const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.35, 12), concreteBaseMat);
        footing.position.y = 0.175;
        poleGroup.add(footing);

        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 4.9, 12), darkPoleMat);
        mast.position.y = 2.55;
        mast.castShadow = true;
        poleGroup.add(mast);

        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 4.7, 0),
          new THREE.Vector3(0, 5.08, 0.45),
          new THREE.Vector3(0, 5.02, 1.05),
        ]);
        const armMesh = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.04, 8, false), darkPoleMat);
        poleGroup.add(armMesh);

        const cobraHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.56), darkPoleMat);
        cobraHead.position.set(0, 5.0, 1.12);
        poleGroup.add(cobraHead);

        const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.42), bulbMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, 4.945, 1.12);
        poleGroup.add(lens);

        scene.add(poleGroup);

        const spot = new THREE.SpotLight(
          new THREE.Color(spec.lightColorHex),
          isSoftwareGl ? 32 : 34,
          14,
          Math.PI / 3.1,
          0.58,
          1.45
        );
        spot.position.set(lx, 4.9, 3.85);
        spot.target.position.set(lx, 0, 5.6);
        scene.add(spot);
        scene.add(spot.target);

        const halo = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.8, 16, 1, true), haloMat);
        halo.position.set(lx, 2.55, 4.3);
        halo.rotation.x = -0.18;
        scene.add(halo);

        const hitMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 5.2, 8),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.set(lx, 2.6, 3.35);
        hitMesh.userData.luminaireId = spec.id;
        scene.add(hitMesh);
        clickableHitMeshes.push(hitMesh);

        luminaireRigs.push({
          spec,
          light: spot,
          bulbMaterial: bulbMat,
          haloMesh: halo,
          haloMaterial: haloMat,
          hitMesh,
          baseIntensity: 34,
        });
      } else {
        const fixGroup = new THREE.Group();
        fixGroup.position.set(lx, ly, lz);

        if (spec.category === 'panel') {
          const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.52), metalFixtureMat);
          fixGroup.add(bezel);
          const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.025, 0.44), bulbMat);
          diffuser.position.y = -0.02;
          fixGroup.add(diffuser);
        } else if (spec.category === 'downlight') {
          const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 20), metalFixtureMat);
          fixGroup.add(bezel);
          const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 20), bulbMat);
          diffuser.position.y = -0.02;
          fixGroup.add(diffuser);
        } else {
          const mountPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.06), darkPoleMat);
          fixGroup.add(mountPlate);
          const diffuser = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), bulbMat);
          diffuser.position.set(0, -0.04, 0.07);
          fixGroup.add(diffuser);
        }
        scene.add(fixGroup);

        const baseInt = spec.category === 'braquete' ? 5.5 : spec.watts >= 20 ? 11.5 : 8.5;
        const point = new THREE.PointLight(
          new THREE.Color(spec.lightColorHex),
          baseInt,
          spec.category === 'braquete' ? 5.5 : 7.0,
          1.6
        );
        point.position.set(lx, ly - 0.12, spec.category === 'braquete' ? lz + 0.18 : lz);
        scene.add(point);

        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), haloMat);
        halo.position.set(lx, ly - 0.05, lz);
        scene.add(halo);

        const hitMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 10, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.set(lx, ly, lz);
        hitMesh.userData.luminaireId = spec.id;
        scene.add(hitMesh);
        clickableHitMeshes.push(hitMesh);

        luminaireRigs.push({
          spec,
          light: point,
          bulbMaterial: bulbMat,
          haloMesh: halo,
          haloMaterial: haloMat,
          hitMesh,
          baseIntensity: baseInt,
        });
      }
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const applyCameraMode = (mode: WorldCameraMode) => {
      cancelTransition();
      if (mode === 'scan') {
        orbitControls.enabled = true;
        camera.fov = 55;
        camera.updateProjectionMatrix();
        camera.position.set(0, 15.0, 19.0);
        orbitControls.target.set(0, 0.4, -0.4);
        orbitControls.update();
      } else {
        orbitControls.enabled = false;
        exploreState.pos.set(0, 1.75, 5.4);
        exploreState.yaw = 0.04;
        exploreState.pitch = -0.03;
        exploreState.targetFov = 58;
        camera.fov = 58;
        camera.updateProjectionMatrix();
      }
    };

    const focusLuminaire = (id: string) => {
      const spec = LUMINAIRES.find((l) => l.id === id);
      if (!spec) return;
      const [lx, ly, lz] = spec.position;
      if (cameraModeRef.current === 'scan') {
        orbitControls.target.set(lx, Math.max(0.8, ly - 0.8), lz);
        transitionTargetPos = new THREE.Vector3(lx + 3.2, ly + 3.4, lz + 4.4);
        transitionLookAt = new THREE.Vector3(lx, ly - 0.5, lz);
      } else {
        transitionTargetPos = new THREE.Vector3(lx, Math.min(2.15, Math.max(1.5, ly - 0.7)), lz + 2.1);
        transitionLookAt = new THREE.Vector3(lx, ly, lz);
      }
    };

    const resetCamera = () => {
      applyCameraMode(cameraModeRef.current);
    };

    sceneBridgeRef.current = { applyCameraMode, focusLuminaire, resetCamera };
    applyCameraMode(cameraModeRef.current);

    // Keyboard & Pointer Events
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;
    let pointerMoved = false;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      pointerMoved = false;
      if (cameraModeRef.current === 'explore') {
        exploreState.isDragging = true;
        exploreState.lastX = e.clientX;
        exploreState.lastY = e.clientY;
        cancelTransition();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 6) pointerMoved = true;

      if (cameraModeRef.current === 'explore' && exploreState.isDragging) {
        const dx = e.clientX - exploreState.lastX;
        const dy = e.clientY - exploreState.lastY;
        exploreState.lastX = e.clientX;
        exploreState.lastY = e.clientY;
        exploreState.yaw -= dx * 0.0045;
        exploreState.pitch = THREE.MathUtils.clamp(exploreState.pitch - dy * 0.0045, -1.25, 1.15);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      exploreState.isDragging = false;
      if (!pointerMoved) {
        const rect = renderer.domElement.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(clickableHitMeshes, false);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData.luminaireId as string;
          const found = LUMINAIRES.find((l) => l.id === hitId) || null;
          onSelectRef.current(found);
        }
      }
    };

    // Fluid wheel zoom in Explore mode (FOV zoom + subtle forward ease)
    const onWheel = (e: WheelEvent) => {
      if (cameraModeRef.current === 'explore') {
        e.preventDefault();
        exploreState.targetFov = THREE.MathUtils.clamp(
          exploreState.targetFov + e.deltaY * 0.035,
          24,
          76
        );
      }
    };

    const canvasEl = renderer.domElement;
    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const tod = timeOfDayRef.current;
      const isNight = tod === 'night';
      const isSunset = tod === 'sunset';

      if (tod === 'day') {
        _targetBg.setHex(0x8cc4ea);
        _targetFog.setHex(0x8cc4ea);
        _targetSun.setHex(0xfff5e0);
        _targetHemiSky.setHex(0xbde4ff);
        _targetHemiGround.setHex(0x4b5563);
      } else if (isSunset) {
        _targetBg.setHex(0xd97757);
        _targetFog.setHex(0xc26552);
        _targetSun.setHex(0xff8e53);
        _targetHemiSky.setHex(0xfb923c);
        _targetHemiGround.setHex(0x27272a);
      } else {
        _targetBg.setHex(0x060b18);
        _targetFog.setHex(0x060b18);
        _targetSun.setHex(0x526b9c);
        _targetHemiSky.setHex(0x1e293b);
        _targetHemiGround.setHex(0x090d16);
      }

      const lambda = 4.2;
      (scene.background as THREE.Color).lerp(_targetBg, 1 - Math.exp(-lambda * dt));
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_targetFog, 1 - Math.exp(-lambda * dt));
      }
      sunLight.color.lerp(_targetSun, 1 - Math.exp(-lambda * dt));
      hemiLight.color.lerp(_targetHemiSky, 1 - Math.exp(-lambda * dt));
      hemiLight.groundColor.lerp(_targetHemiGround, 1 - Math.exp(-lambda * dt));

      const targetSunInt = tod === 'day' ? 1.55 : isSunset ? 0.72 : 0.14;
      const targetHemiInt = tod === 'day' ? 0.75 : isSunset ? 0.42 : 0.16;
      const targetEnvInt = tod === 'day' ? 0.8 : isSunset ? 0.44 : 0.15;
      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, targetSunInt, lambda, dt);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetHemiInt, lambda, dt);
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        targetEnvInt,
        lambda,
        dt
      );

      // Monumental "MEJÍA SAC" sign subtle night/sunset architectural glow
      const targetSignGlow = isNight ? 1.45 : isSunset ? 0.85 : 0.25;
      brandSign.backGlowMat.emissiveIntensity = THREE.MathUtils.damp(
        brandSign.backGlowMat.emissiveIntensity,
        targetSignGlow,
        lambda,
        dt
      );

      const targetSunY = tod === 'day' ? 28 : isSunset ? 6.5 : 16;
      const targetSunX = tod === 'day' ? 18 : isSunset ? -26 : -14;
      sunLight.position.y = THREE.MathUtils.damp(sunLight.position.y, targetSunY, lambda, dt);
      sunLight.position.x = THREE.MathUtils.damp(sunLight.position.x, targetSunX, lambda, dt);

      const boostFactor = isNight ? 1.38 : isSunset ? 1.15 : 0.75;
      const states = luminaireStatesRef.current;
      const selId = selectedIdRef.current;
      let selRig: LuminaireRig | null = null;

      for (let i = 0; i < luminaireRigs.length; i++) {
        const rig = luminaireRigs[i];
        const isOn = states[rig.spec.id] ?? true;
        const targetInt = isOn ? rig.baseIntensity * boostFactor : 0;
        rig.light.intensity = THREE.MathUtils.damp(rig.light.intensity, targetInt, 10, dt);

        const targetEmissive = isOn ? (isNight ? 3.2 : 2.1) : 0.04;
        rig.bulbMaterial.emissiveIntensity = THREE.MathUtils.damp(
          rig.bulbMaterial.emissiveIntensity,
          targetEmissive,
          10,
          dt
        );

        const targetHaloOp = isOn ? (isNight ? 0.28 : isSunset ? 0.18 : 0.06) : 0;
        rig.haloMaterial.opacity = THREE.MathUtils.damp(rig.haloMaterial.opacity, targetHaloOp, 10, dt);
        rig.haloMesh.visible = rig.haloMaterial.opacity > 0.01;

        if (rig.spec.id === selId) {
          selRig = rig;
        }
      }

      if (selRig) {
        selectionRing.visible = true;
        selectionRing.position.set(
          selRig.spec.position[0],
          selRig.spec.category === 'vial' ? 0.14 : 0.08,
          selRig.spec.category === 'vial' ? 2.75 : selRig.spec.position[2]
        );
        selectionRing.scale.setScalar(selRig.spec.category === 'vial' ? 1.45 : 1.0);
      } else {
        selectionRing.visible = false;
      }

      const nav = navInputRef.current;
      const moveForward = keys['KeyW'] || keys['ArrowUp'] || nav.forward;
      const moveBackward = keys['KeyS'] || keys['ArrowDown'] || nav.backward;
      const moveLeft = keys['KeyA'] || keys['ArrowLeft'] || nav.left;
      const moveRight = keys['KeyD'] || keys['ArrowRight'] || nav.right;
      const moveUp = keys['KeyE'] || nav.up;
      const moveDown = keys['KeyQ'] || nav.down;
      const zoomIn = keys['Equal'] || keys['NumpadAdd'] || nav.zoomIn;
      const zoomOut = keys['Minus'] || keys['NumpadSubtract'] || nav.zoomOut;

      if (cameraModeRef.current === 'explore') {
        const speed = 6.2;
        if (transitionTargetPos && transitionLookAt) {
          exploreState.pos.lerp(transitionTargetPos, 1 - Math.exp(-5 * dt));
          _vecA.copy(transitionLookAt).sub(exploreState.pos);
          const targetYaw = Math.atan2(-_vecA.x, -_vecA.z);
          const horiz = Math.hypot(_vecA.x, _vecA.z);
          const targetPitch = Math.atan2(_vecA.y, Math.max(0.1, horiz));
          exploreState.yaw = THREE.MathUtils.damp(exploreState.yaw, targetYaw, 5, dt);
          exploreState.pitch = THREE.MathUtils.damp(exploreState.pitch, targetPitch, 5, dt);
          if (exploreState.pos.distanceTo(transitionTargetPos) < 0.08) {
            cancelTransition();
          }
        }

        _forward.set(-Math.sin(exploreState.yaw), 0, -Math.cos(exploreState.yaw)).normalize();
        _right.set(Math.cos(exploreState.yaw), 0, -Math.sin(exploreState.yaw)).normalize();

        if (moveForward) exploreState.pos.addScaledVector(_forward, speed * dt);
        if (moveBackward) exploreState.pos.addScaledVector(_forward, -speed * dt);
        if (moveRight) exploreState.pos.addScaledVector(_right, speed * dt);
        if (moveLeft) exploreState.pos.addScaledVector(_right, -speed * dt);
        if (moveUp) exploreState.pos.y += 3.5 * dt;
        if (moveDown) exploreState.pos.y -= 3.5 * dt;

        // Touch/Keyboard Zoom (+ / -) adjusts FOV fluidly in Explore mode
        if (zoomIn) {
          exploreState.targetFov = THREE.MathUtils.clamp(exploreState.targetFov - 38 * dt, 24, 76);
        }
        if (zoomOut) {
          exploreState.targetFov = THREE.MathUtils.clamp(exploreState.targetFov + 38 * dt, 24, 76);
        }
        if (Math.abs(camera.fov - exploreState.targetFov) > 0.02) {
          camera.fov = THREE.MathUtils.damp(camera.fov, exploreState.targetFov, 10, dt);
          camera.updateProjectionMatrix();
        }

        exploreState.pos.y = THREE.MathUtils.clamp(exploreState.pos.y, 0.75, 16);
        exploreState.pos.x = THREE.MathUtils.clamp(exploreState.pos.x, -26, 26);
        exploreState.pos.z = THREE.MathUtils.clamp(exploreState.pos.z, -20, 22);

        camera.position.copy(exploreState.pos);
        _vecB.set(
          exploreState.pos.x - Math.sin(exploreState.yaw) * Math.cos(exploreState.pitch),
          exploreState.pos.y + Math.sin(exploreState.pitch),
          exploreState.pos.z - Math.cos(exploreState.yaw) * Math.cos(exploreState.pitch)
        );
        camera.lookAt(_vecB);
      } else {
        if (transitionTargetPos && transitionLookAt) {
          camera.position.lerp(transitionTargetPos, 1 - Math.exp(-5 * dt));
          orbitControls.target.lerp(transitionLookAt, 1 - Math.exp(-5 * dt));
          if (camera.position.distanceTo(transitionTargetPos) < 0.12) {
            cancelTransition();
          }
        }

        const panSpeed = 9.0 * dt;
        camera.getWorldDirection(_vecA);
        _vecA.y = 0;
        if (_vecA.lengthSq() > 0.0001) _vecA.normalize();
        _vecC.crossVectors(_vecA, camera.up).normalize();

        if (moveForward) {
          camera.position.addScaledVector(_vecA, panSpeed);
          orbitControls.target.addScaledVector(_vecA, panSpeed);
        }
        if (moveBackward) {
          camera.position.addScaledVector(_vecA, -panSpeed);
          orbitControls.target.addScaledVector(_vecA, -panSpeed);
        }
        if (moveRight) {
          camera.position.addScaledVector(_vecC, panSpeed);
          orbitControls.target.addScaledVector(_vecC, panSpeed);
        }
        if (moveLeft) {
          camera.position.addScaledVector(_vecC, -panSpeed);
          orbitControls.target.addScaledVector(_vecC, -panSpeed);
        }
        if (zoomIn) {
          _vecB.copy(orbitControls.target).sub(camera.position);
          if (_vecB.length() > 4.0) {
            camera.position.addScaledVector(_vecB.normalize(), 11 * dt);
          }
        }
        if (zoomOut) {
          _vecB.copy(orbitControls.target).sub(camera.position);
          if (_vecB.length() < 44) {
            camera.position.addScaledVector(_vecB.normalize(), -11 * dt);
          }
        }

        orbitControls.update();
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      canvasEl.removeEventListener('wheel', onWheel);
      canvasEl.removeEventListener('webglcontextlost', handleContextLost);
      canvasEl.removeEventListener('webglcontextrestored', handleContextRestored);

      orbitControls.dispose();
      envTex.dispose();
      [
        wood.map,
        wood.bump,
        ceramic.map,
        ceramic.bump,
        stone.map,
        stone.bump,
        wallTex.map,
        wallTex.bump,
        roofTex.map,
        roofTex.bump,
        asphalt.map,
        asphalt.bump,
        grass.map,
        grass.bump,
        sidewalk.map,
        sidewalk.bump,
      ].forEach((t) => t.dispose());

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      renderer.dispose();
      if (canvasEl.parentNode === container) {
        container.removeChild(canvasEl);
      }
    };
  }, [navInputRef]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      <div ref={mountRef} className="w-full h-full touch-none select-none" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/95 p-6 text-center z-30">
          <div className="max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6">
            <h3 className="text-lg font-semibold text-white">Contexto WebGL pausado</h3>
            <p className="mt-2 text-sm text-slate-300">
              El navegador liberó temporalmente los recursos gráficos 3D. Puedes usar el Plano Eléctrico 2D o recargar la vista.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
