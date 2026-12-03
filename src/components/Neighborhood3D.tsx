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

export type EquipmentType = 'generator' | 'hv-tower';

interface Neighborhood3DProps {
  cameraMode: WorldCameraMode;
  timeOfDay: TimeOfDay;
  luminaireStates: Record<string, boolean>;
  generatorOn: boolean;
  selectedLuminaireId: string | null;
  selectedEquipment: EquipmentType | null;
  onSelectLuminaire: (luminaire: LuminaireSpec | null) => void;
  onSelectEquipment: (equipment: EquipmentType | null) => void;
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

function createCalaminaTextures(maxAniso: number): {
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

  const waveW = 16;
  for (let x = 0; x < 256; x += waveW) {
    const grad = ctx.createLinearGradient(x, 0, x + waveW, 0);
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(0.5, '#cbd5e1');
    grad.addColorStop(1, '#526072');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, waveW, 256);

    const bGrad = bCtx.createLinearGradient(x, 0, x + waveW, 0);
    bGrad.addColorStop(0, '#282828');
    bGrad.addColorStop(0.5, '#f0f0f0');
    bGrad.addColorStop(1, '#282828');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, waveW, 256);
  }

  for (let y = 64; y < 256; y += 128) {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.32)';
    ctx.fillRect(0, y, 256, 2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 2);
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

// Extruded 3D "LEYDER" sign on the rear of Leyder's house
function buildLeyderRearSign(): {
  group: THREE.Group;
  edgeGlowMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  group.position.set(0, 0, 16.78);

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

  // Height 1.05m per letter so "LEYDER" spans ~4.9m clearly behind the house
  const glyphs: { shape: THREE.Shape; width: number }[] = [
    // L
    {
      width: 0.65,
      shape: makeShape([
        [0, 0],
        [0.65, 0],
        [0.65, 0.22],
        [0.22, 0.22],
        [0.22, 1.05],
        [0, 1.05],
      ]),
    },
    // E
    {
      width: 0.68,
      shape: makeShape([
        [0, 0],
        [0.68, 0],
        [0.68, 0.2],
        [0.22, 0.2],
        [0.22, 0.43],
        [0.58, 0.43],
        [0.58, 0.62],
        [0.22, 0.62],
        [0.22, 0.85],
        [0.68, 0.85],
        [0.68, 1.05],
        [0, 1.05],
      ]),
    },
    // Y
    {
      width: 0.74,
      shape: makeShape([
        [0.26, 0],
        [0.48, 0],
        [0.48, 0.46],
        [0.74, 1.05],
        [0.5, 1.05],
        [0.37, 0.68],
        [0.24, 1.05],
        [0, 1.05],
        [0.26, 0.46],
      ]),
    },
    // D
    {
      width: 0.74,
      shape: makeShape(
        [
          [0, 0],
          [0.54, 0],
          [0.74, 0.22],
          [0.74, 0.83],
          [0.54, 1.05],
          [0, 1.05],
        ],
        [
          [0.22, 0.22],
          [0.46, 0.22],
          [0.52, 0.3],
          [0.52, 0.75],
          [0.46, 0.83],
          [0.22, 0.83],
        ]
      ),
    },
    // E
    {
      width: 0.68,
      shape: makeShape([
        [0, 0],
        [0.68, 0],
        [0.68, 0.2],
        [0.22, 0.2],
        [0.22, 0.43],
        [0.58, 0.43],
        [0.58, 0.62],
        [0.22, 0.62],
        [0.22, 0.85],
        [0.68, 0.85],
        [0.68, 1.05],
        [0, 1.05],
      ]),
    },
    // R
    {
      width: 0.74,
      shape: makeShape(
        [
          [0, 0],
          [0.22, 0],
          [0.22, 0.42],
          [0.38, 0.42],
          [0.52, 0],
          [0.74, 0],
          [0.58, 0.47],
          [0.72, 0.6],
          [0.72, 0.9],
          [0.55, 1.05],
          [0, 1.05],
        ],
        [
          [0.22, 0.6],
          [0.48, 0.6],
          [0.52, 0.68],
          [0.52, 0.82],
          [0.46, 0.86],
          [0.22, 0.86],
        ]
      ),
    },
  ];

  const gap = 0.14;
  const totalWidth = glyphs.reduce((a, g) => a + g.width, 0) + gap * (glyphs.length - 1);

  const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.75 });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.55,
    roughness: 0.28,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.28,
  });
  const edgeGlowMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.4,
    roughness: 0.35,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.85,
  });

  const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(totalWidth + 0.65, 0.38, 0.42), standMat);
  basePlinth.position.set(0, 0.19, 0);
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  group.add(basePlinth);

  [-totalWidth / 2 + 0.35, totalWidth / 2 - 0.35].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 1.5, 10), standMat);
    post.position.set(px, 0.75, -0.08);
    group.add(post);
  });

  const backingBar = new THREE.Mesh(new THREE.BoxGeometry(totalWidth + 0.4, 0.12, 0.1), standMat);
  backingBar.position.set(0, 0.72, -0.08);
  group.add(backingBar);

  const extrudeOpts: THREE.ExtrudeGeometryOptions = {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  };

  let cx = -totalWidth / 2;
  glyphs.forEach((g) => {
    const geo = new THREE.ExtrudeGeometry(g.shape, extrudeOpts);
    const mesh = new THREE.Mesh(geo, [faceMat, edgeGlowMat]);
    mesh.position.set(cx, 0.44, -0.1);
    mesh.castShadow = true;
    group.add(mesh);
    cx += g.width + gap;
  });

  return { group, edgeGlowMat };
}

function buildGuardDog(x: number, z: number): THREE.Group {
  const dog = new THREE.Group();
  dog.position.set(x, 0.05, z);
  // Facing -Z (toward the street / MEJÍA SAC)
  dog.rotation.y = Math.PI;

  const coatMat = new THREE.MeshStandardMaterial({ color: 0x9c6635, roughness: 0.85, metalness: 0.0 });
  const darkCoatMat = new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.86, metalness: 0.0 });
  const chestMat = new THREE.MeshStandardMaterial({ color: 0xd6b084, roughness: 0.86, metalness: 0.0 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.15 });
  const tagMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.8 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2, metalness: 0.1 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.62), coatMat);
  body.position.set(0, 0.36, 0);
  body.castShadow = true;
  dog.add(body);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.14, 0.36), darkCoatMat);
  saddle.position.set(0, 0.44, -0.02);
  dog.add(saddle);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.18), chestMat);
  chest.position.set(0, 0.34, 0.28);
  dog.add(chest);

  const legGeo = new THREE.CylinderGeometry(0.045, 0.038, 0.28, 8);
  [
    [-0.1, 0.22],
    [0.1, 0.22],
    [-0.1, -0.22],
    [0.1, -0.22],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(lx, 0.14, lz);
    leg.castShadow = true;
    dog.add(leg);

    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.1), chestMat);
    paw.position.set(lx, 0.02, lz + 0.02);
    dog.add(paw);
  });

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.2, 10), coatMat);
  neck.position.set(0, 0.51, 0.27);
  neck.rotation.x = 0.28;
  dog.add(neck);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 16), collarMat);
  collar.position.set(0, 0.49, 0.27);
  collar.rotation.x = Math.PI / 2 - 0.28;
  dog.add(collar);

  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 10), tagMat);
  tag.position.set(0, 0.44, 0.38);
  tag.rotation.x = Math.PI / 2;
  dog.add(tag);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.24), coatMat);
  head.position.set(0, 0.62, 0.34);
  head.castShadow = true;
  dog.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.16), darkCoatMat);
  snout.position.set(0, 0.58, 0.49);
  dog.add(snout);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.03), eyeMat);
  nose.position.set(0, 0.61, 0.57);
  dog.add(nose);

  [-0.06, 0.06].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
    eye.position.set(ex, 0.65, 0.46);
    dog.add(eye);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 4), darkCoatMat);
    ear.position.set(ex * 1.35, 0.76, 0.3);
    ear.rotation.y = Math.PI / 4;
    dog.add(ear);
  });

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, 0.28, 8), darkCoatMat);
  tail.position.set(0, 0.48, -0.36);
  tail.rotation.x = -0.7;
  dog.add(tail);

  return dog;
}

function buildBasicBathroomFixtures(xCenter: number, zCenter: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(xCenter, 0.06, zCenter);

  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.05 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.88 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.1 });

  // Toilet (Inodoro) positioned against east/back corner
  const toiletGroup = new THREE.Group();
  toiletGroup.position.set(0.32, 0, 0.45);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.38, 12), porcelainMat);
  pedestal.position.y = 0.19;
  toiletGroup.add(pedestal);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.12, 14), porcelainMat);
  bowl.position.set(0, 0.39, -0.05);
  toiletGroup.add(bowl);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 16), porcelainMat);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(0, 0.45, -0.05);
  toiletGroup.add(seat);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.36, 0.18), porcelainMat);
  tank.position.set(0, 0.56, 0.14);
  toiletGroup.add(tank);
  const flushBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), chromeMat);
  flushBtn.position.set(0, 0.745, 0.14);
  toiletGroup.add(flushBtn);
  g.add(toiletGroup);

  // Sink (Lavamanos) positioned beside toilet
  const sinkGroup = new THREE.Group();
  sinkGroup.position.set(-0.48, 0, 0.48);
  const sinkPed = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.72, 12), porcelainMat);
  sinkPed.position.y = 0.36;
  sinkGroup.add(sinkPed);
  const basin = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.42), porcelainMat);
  basin.position.y = 0.76;
  sinkGroup.add(basin);
  const basinInner = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.28), waterMat);
  basinInner.position.set(0, 0.82, -0.02);
  sinkGroup.add(basinInner);
  const faucetNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.16, 8), chromeMat);
  faucetNeck.position.set(0, 0.9, 0.14);
  sinkGroup.add(faucetNeck);
  const faucetSpout = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.12), chromeMat);
  faucetSpout.position.set(0, 0.96, 0.09);
  sinkGroup.add(faucetSpout);
  g.add(sinkGroup);

  return g;
}

function buildGeneratorUnit(x: number, z: number): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  statusLedMat: THREE.MeshStandardMaterial;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const padMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88, metalness: 0.05 });
  const skidMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.6 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.36, metalness: 0.38 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.78 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.1 });
  const statusLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: new THREE.Color(0x22c55e),
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const concretePad = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 1.25), padMat);
  concretePad.position.y = 0.05;
  concretePad.receiveShadow = true;
  group.add(concretePad);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.1;

  const skid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 0.94), skidMat);
  skid.position.y = 0.05;
  skid.castShadow = true;
  bodyGroup.add(skid);

  const enclosure = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.82, 0.86), canopyMat);
  enclosure.position.y = 0.51;
  enclosure.castShadow = true;
  enclosure.receiveShadow = true;
  bodyGroup.add(enclosure);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.9), skidMat);
  roofCap.position.y = 0.95;
  bodyGroup.add(roofCap);

  // Ventilation louvers on front/back
  for (let i = -2; i <= 2; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.88), skidMat);
    louver.position.set(0.18 + i * 0.12, 0.52, 0);
    bodyGroup.add(louver);
  }

  // Control panel + glowing indicator
  const panelBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.08), darkMetalMat);
  panelBox.position.set(-0.46, 0.55, -0.45);
  bodyGroup.add(panelBox);

  const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), statusLedMat);
  statusLed.position.set(-0.46, 0.66, -0.49);
  bodyGroup.add(statusLed);

  // Exhaust pipe
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.45, 10), darkMetalMat);
  exhaust.position.set(0.45, 1.18, 0.15);
  exhaust.castShadow = true;
  bodyGroup.add(exhaust);

  group.add(bodyGroup);

  // Visible feeder cable connecting generator at (3.8, 0, 13.4) to Leyder east wall (2.44, 1.4, 13.4)
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.73, 0.42, 0),
    new THREE.Vector3(-0.98, 0.18, 0),
    new THREE.Vector3(-1.18, 0.45, 0),
    new THREE.Vector3(-1.35, 1.42, 0),
  ]);
  const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 18, 0.028, 8, false), cableMat);
  group.add(cableMesh);

  // Junction box on Leyder east wall
  const jBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.2), darkMetalMat);
  jBox.position.set(-1.36, 1.42, 0);
  group.add(jBox);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 1.45, 1.4),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, 0.72, 0);
  hitMesh.userData.equipmentType = 'generator';
  group.add(hitMesh);

  return { group, bodyGroup, statusLedMat, hitMesh };
}

function buildHighVoltageCorridor(clickableHitMeshes: THREE.Mesh[]): THREE.Group {
  const hvGroup = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.78 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86, metalness: 0.06 });
  const insulatorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.25 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 });

  const towerXs = [-15.5, -5.2, 5.2, 15.5];
  const towerZ = 9.65;

  const addStrut = (parent: THREE.Group, p1: THREE.Vector3, p2: THREE.Vector3, radius: number, mat: THREE.Material) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.01) return;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 5), mat);
    mesh.position.copy(p1).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    parent.add(mesh);
  };

  const wireAnchorPoints: THREE.Vector3[][] = [[], [], [], []];

  towerXs.forEach((tx) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, towerZ);

    const levels = [
      { y: 0.05, halfW: 0.65 },
      { y: 2.8, halfW: 0.48 },
      { y: 5.6, halfW: 0.34 },
      { y: 8.2, halfW: 0.24 },
      { y: 9.8, halfW: 0.16 },
    ];

    const corners: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];

    // Concrete footings
    corners.forEach(([cx, cz]) => {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), padMat);
      foot.position.set(cx * 0.65, 0.11, cz * 0.65);
      tGroup.add(foot);
    });

    // Lattice bays
    for (let li = 0; li < levels.length - 1; li++) {
      const a = levels[li];
      const b = levels[li + 1];
      for (let c = 0; c < 4; c++) {
        const [cx, cz] = corners[c];
        const [nx, nz] = corners[(c + 1) % 4];
        const pa = new THREE.Vector3(cx * a.halfW, a.y, cz * a.halfW);
        const pb = new THREE.Vector3(cx * b.halfW, b.y, cz * b.halfW);
        const paNext = new THREE.Vector3(nx * a.halfW, a.y, nz * a.halfW);
        const pbNext = new THREE.Vector3(nx * b.halfW, b.y, nz * b.halfW);
        addStrut(tGroup, pa, pb, 0.042, steelMat);
        addStrut(tGroup, pb, pbNext, 0.026, steelMat);
        addStrut(tGroup, pa, pbNext, 0.02, steelMat);
        addStrut(tGroup, paNext, pb, 0.02, steelMat);
      }
    }

    // Peak spire for shield wire
    const peak = new THREE.Vector3(0, 11.15, 0);
    corners.forEach(([cx, cz]) => {
      addStrut(tGroup, new THREE.Vector3(cx * 0.16, 9.8, cz * 0.16), peak, 0.032, steelMat);
    });

    // Crossarms extending in Z (perpendicular to the X-running line)
    const armHeights = [7.6, 9.3];
    const armZSpan = 1.65;
    armHeights.forEach((ay, armIdx) => {
      const armBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, armZSpan * 2), steelMat);
      armBeam.position.set(0, ay, 0);
      armBeam.castShadow = true;
      tGroup.add(armBeam);

      // Diagonal tie supports from mast up to arm tips
      [-armZSpan * 0.85, armZSpan * 0.85].forEach((az) => {
        addStrut(tGroup, new THREE.Vector3(0, ay + 0.58, 0), new THREE.Vector3(0, ay, az), 0.022, steelMat);

        // Suspension insulator chain
        const insChain = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.55, 8), insulatorMat);
        insChain.position.set(0, ay - 0.3, az);
        tGroup.add(insChain);

        if (armIdx === 0) {
          wireAnchorPoints[az < 0 ? 0 : 1].push(new THREE.Vector3(tx, ay - 0.58, towerZ + az));
        } else {
          wireAnchorPoints[2].push(new THREE.Vector3(tx, ay - 0.58, towerZ + (az < 0 ? -armZSpan * 0.85 : armZSpan * 0.85)));
        }
      });
    });
    wireAnchorPoints[3].push(new THREE.Vector3(tx, 11.15, towerZ));

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.0, 11.2, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(0, 5.6, 0);
    hitMesh.userData.equipmentType = 'hv-tower';
    tGroup.add(hitMesh);
    clickableHitMeshes.push(hitMesh);

    hvGroup.add(tGroup);
  });

  // Overhead catenary conductors spanning across towers + outer extensions
  const spanAnchors = [
    towerXs.map((tx) => new THREE.Vector3(tx, 7.02, towerZ - 1.4)),
    towerXs.map((tx) => new THREE.Vector3(tx, 7.02, towerZ + 1.4)),
    towerXs.map((tx) => new THREE.Vector3(tx, 8.72, towerZ - 1.4)),
    towerXs.map((tx) => new THREE.Vector3(tx, 11.15, towerZ)),
  ];

  spanAnchors.forEach((pts) => {
    const extended = [
      new THREE.Vector3(-22, pts[0].y, pts[0].z),
      ...pts,
      new THREE.Vector3(22, pts[pts.length - 1].y, pts[pts.length - 1].z),
    ];
    for (let i = 0; i < extended.length - 1; i++) {
      const p1 = extended[i];
      const p2 = extended[i + 1];
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      mid.y -= 0.55; // realistic catenary sag
      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.018, 5, false), wireMat);
      hvGroup.add(wire);
    }
  });

  return hvGroup;
}

interface LionRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  legFL: THREE.Group;
  legFR: THREE.Group;
  legBL: THREE.Group;
  legBR: THREE.Group;
  tailGroup: THREE.Group;
  x: number;
  dir: number; // +1 moving +X, -1 moving -X
  phase: number;
}

function buildAnimatedLion(): LionRig {
  const group = new THREE.Group();
  group.position.set(-10, 0.03, 5.8);

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const tawnyMat = new THREE.MeshStandardMaterial({ color: 0xd49b4b, roughness: 0.78, metalness: 0.02 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe7c48a, roughness: 0.82, metalness: 0.0 });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0x5c3419, roughness: 0.9, metalness: 0.0 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x26150a, roughness: 0.65, metalness: 0.05 });

  // Torso (lion faces +X in local space)
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.64, 0.58), tawnyMat);
  chest.position.set(0.26, 0.86, 0);
  chest.castShadow = true;
  bodyGroup.add(chest);

  const abdomen = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.5), tawnyMat);
  abdomen.position.set(-0.36, 0.83, 0);
  abdomen.castShadow = true;
  bodyGroup.add(abdomen);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.42), bellyMat);
  belly.position.set(-0.05, 0.58, 0);
  bodyGroup.add(belly);

  // Layered mane around neck and shoulders
  const maneCore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), maneMat);
  maneCore.position.set(0.68, 1.02, 0);
  maneCore.scale.set(0.92, 1.05, 0.96);
  maneCore.castShadow = true;
  bodyGroup.add(maneCore);

  const maneCollar = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), maneMat);
  maneCollar.position.set(0.48, 0.96, 0);
  bodyGroup.add(maneCollar);

  // Head & Muzzle
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.34), tawnyMat);
  head.position.set(0.95, 1.08, 0);
  head.castShadow = true;
  bodyGroup.add(head);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.22), bellyMat);
  muzzle.position.set(1.18, 1.01, 0);
  bodyGroup.add(muzzle);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.1), darkMat);
  nose.position.set(1.3, 1.05, 0);
  bodyGroup.add(nose);

  [-0.14, 0.14].forEach((ez) => {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8), tawnyMat);
    ear.position.set(0.84, 1.27, ez);
    ear.rotation.z = Math.PI / 2;
    bodyGroup.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), darkMat);
    eye.position.set(1.1, 1.13, ez * 0.85);
    bodyGroup.add(eye);
  });

  // Articulated legs pivoted at hip/shoulder (y = 0.68)
  const makeLeg = (xPos: number, zPos: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xPos, 0.68, zPos);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.36, 10), tawnyMat);
    upper.position.y = -0.18;
    upper.castShadow = true;
    leg.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.34, 10), tawnyMat);
    lower.position.y = -0.5;
    lower.castShadow = true;
    leg.add(lower);

    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.16), bellyMat);
    paw.position.set(0.04, -0.64, 0);
    leg.add(paw);

    return leg;
  };

  const legFL = makeLeg(0.45, 0.22);
  const legFR = makeLeg(0.45, -0.22);
  const legBL = makeLeg(-0.56, 0.2);
  const legBR = makeLeg(-0.56, -0.2);
  bodyGroup.add(legFL, legFR, legBL, legBR);

  // Articulated Tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-0.74, 0.94, 0);
  const tailShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.72, 8), tawnyMat);
  tailShaft.position.set(-0.3, -0.12, 0);
  tailShaft.rotation.z = -1.1;
  tailGroup.add(tailShaft);

  const tailTuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), darkMat);
  tailTuft.position.set(-0.63, -0.26, 0);
  tailGroup.add(tailTuft);
  bodyGroup.add(tailGroup);

  return {
    group,
    bodyGroup,
    legFL,
    legFR,
    legBL,
    legBR,
    tailGroup,
    x: -10,
    dir: 1,
    phase: 0,
  };
}

// Monumental 3D Extruded "MEJÍA SAC" architectural skyline sign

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
  generatorOn,
  selectedLuminaireId,
  selectedEquipment,
  onSelectLuminaire,
  onSelectEquipment,
  navInputRef,
  focusTargetRequest,
  resetCameraSeq,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const cameraModeRef = useRef<WorldCameraMode>(cameraMode);
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const luminaireStatesRef = useRef<Record<string, boolean>>(luminaireStates);
  const generatorOnRef = useRef<boolean>(generatorOn);
  const selectedIdRef = useRef<string | null>(selectedLuminaireId);
  const selectedEquipmentRef = useRef<EquipmentType | null>(selectedEquipment);
  const onSelectRef = useRef(onSelectLuminaire);
  const onSelectEquipmentRef = useRef(onSelectEquipment);

  cameraModeRef.current = cameraMode;
  timeOfDayRef.current = timeOfDay;
  luminaireStatesRef.current = luminaireStates;
  generatorOnRef.current = generatorOn;
  selectedIdRef.current = selectedLuminaireId;
  selectedEquipmentRef.current = selectedEquipment;
  onSelectRef.current = onSelectLuminaire;
  onSelectEquipmentRef.current = onSelectEquipment;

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
    const calaminaTex = createCalaminaTextures(maxAniso);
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

    // House Furniture (Casa 1, Casa 2, Casa 3)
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

    // ================= CASA DE "LEYDER" (Across the street, opposite MEJÍA SAC) =================
    const leyderGroup = new THREE.Group();
    const leyXMin = -2.4;
    const leyXMax = 2.4;
    const leyZMin = 11.4;
    const leyZMax = 16.2;
    const leyDoorX = -0.6;
    const leyWallH = 2.55;

    const leySlab = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.06, 5.1), slabMat);
    leySlab.position.set(0, 0.03, 13.8);
    leySlab.receiveShadow = true;
    leyderGroup.add(leySlab);

    const leyWalkway = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 1.3), sidewalkMat);
    leyWalkway.position.set(leyDoorX, 0.025, 10.75);
    leyWalkway.receiveShadow = true;
    leyderGroup.add(leyWalkway);

    // Bedroom wood floor (left half: x -2.4 .. 0.3) & Basic Bathroom ceramic tile floor (right half: x 0.3 .. 2.4)
    const leyWoodMat = new THREE.MeshStandardMaterial({
      map: wood.map,
      bumpMap: wood.bump,
      bumpScale: 0.016,
      roughness: 0.65,
      metalness: 0.04,
    });
    const leyDormFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.66, 4.74), leyWoodMat);
    leyDormFloor.rotation.x = -Math.PI / 2;
    leyDormFloor.position.set(-1.05, 0.062, 13.8);
    leyDormFloor.receiveShadow = true;
    leyderGroup.add(leyDormFloor);

    const leyBathMat = new THREE.MeshStandardMaterial({
      map: ceramic.map,
      bumpMap: ceramic.bump,
      bumpScale: 0.016,
      roughness: 0.45,
      metalness: 0.05,
    });
    const leyBathFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.06, 4.74), leyBathMat);
    leyBathFloor.rotation.x = -Math.PI / 2;
    leyBathFloor.position.set(1.35, 0.062, 13.8);
    leyBathFloor.receiveShadow = true;
    leyderGroup.add(leyBathFloor);

    // Semi-transparent collision-free walls (front entrance faces -Z at z = 11.4)
    addWallSegment(leyderGroup, leyXMin, leyZMax, leyXMax, leyZMax, leyWallH);
    addWallSegment(leyderGroup, leyXMin, leyZMin, leyXMin, leyZMax, leyWallH);
    addWallSegment(leyderGroup, leyXMax, leyZMin, leyXMax, leyZMax, leyWallH);
    addWallSegment(leyderGroup, leyXMin, leyZMin, leyDoorX - 0.5, leyZMin, leyWallH);
    addWallSegment(leyderGroup, leyDoorX + 0.5, leyZMin, leyXMax, leyZMin, leyWallH);
    // Partition wall between bedroom and bathroom (with open doorway between z=12.4 and z=13.5)
    addWallSegment(leyderGroup, 0.3, leyZMin, 0.3, 12.4, leyWallH);
    addWallSegment(leyderGroup, 0.3, 13.5, 0.3, leyZMax, leyWallH);

    // Door jambs
    const leyDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.14), wallTrimMat);
    leyDoorL.position.set(leyDoorX - 0.5, 1.1, leyZMin);
    leyderGroup.add(leyDoorL);
    const leyDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.14), wallTrimMat);
    leyDoorR.position.set(leyDoorX + 0.5, 1.1, leyZMin);
    leyderGroup.add(leyDoorR);

    // Triangular gable end walls (semi-transparent so interior stays clearly visible)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-2.4, 0);
    gableShape.lineTo(2.4, 0);
    gableShape.lineTo(0, 1.25);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.1, bevelEnabled: false });

    const frontGable = new THREE.Mesh(gableGeo, wallSemiMat);
    frontGable.position.set(0, leyWallH + 0.05, leyZMin - 0.05);
    leyderGroup.add(frontGable);

    const backGable = new THREE.Mesh(gableGeo, wallSemiMat);
    backGable.position.set(0, leyWallH + 0.05, leyZMax - 0.05);
    leyderGroup.add(backGable);

    // Corrugated galvanized metal gable roof (Techo a dos aguas estilo calamina metálica corrugada)
    const calaminaMat = new THREE.MeshStandardMaterial({
      map: calaminaTex.map,
      bumpMap: calaminaTex.bump,
      bumpScale: 0.05,
      color: 0xdbeafe,
      roughness: 0.36,
      metalness: 0.72,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });
    const slopeAngle = Math.atan2(1.25, 2.4);
    const slopeWidth = Math.hypot(2.4, 1.25) + 0.42;

    const leftRoofSlope = new THREE.Mesh(new THREE.BoxGeometry(slopeWidth, 0.04, 5.45), calaminaMat);
    leftRoofSlope.position.set(-1.26, leyWallH + 0.65, 13.8);
    leftRoofSlope.rotation.z = slopeAngle;
    leftRoofSlope.castShadow = true;
    leyderGroup.add(leftRoofSlope);

    const rightRoofSlope = new THREE.Mesh(new THREE.BoxGeometry(slopeWidth, 0.04, 5.45), calaminaMat);
    rightRoofSlope.position.set(1.26, leyWallH + 0.65, 13.8);
    rightRoofSlope.rotation.z = -slopeAngle;
    rightRoofSlope.castShadow = true;
    leyderGroup.add(rightRoofSlope);

    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 5.5), wallTrimMat);
    ridgeCap.position.set(0, leyWallH + 1.29, 13.8);
    leyderGroup.add(ridgeCap);

    // Leyder Interior: ONLY bed + basic bathroom (toilet + sink)
    leyderGroup.add(buildBed(-1.15, 14.3, Math.PI));
    leyderGroup.add(buildBasicBathroomFixtures(1.35, 14.3));

    scene.add(leyderGroup);

    // Rear 3D Sign "LEYDER"
    const leyderSign = buildLeyderRearSign();
    scene.add(leyderSign.group);

    // Static 3D Guard Dog beside Leyder's entrance door
    scene.add(buildGuardDog(0.58, 10.95));

    // Trees & Shrubs (keep Leyder yard and front sightline unobstructed)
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
      [-11.5, 11.4, 0.95],
      [-6.8, 12.6, 1.02],
      [11.0, 11.2, 0.92],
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

    // Luminaires (12 north LED + 2 Leyder incandescent + 5 street poles)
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

    // Grupo Electrógeno GE-01 beside Casa de Leyder + HV Lattice Towers + Animated Lion
    const generatorUnit = buildGeneratorUnit(3.8, 13.4);
    scene.add(generatorUnit.group);
    clickableHitMeshes.push(generatorUnit.hitMesh);

    const hvCorridor = buildHighVoltageCorridor(clickableHitMeshes);
    scene.add(hvCorridor);

    const lionRig = buildAnimatedLion();
    scene.add(lionRig.group);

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
        const isSouthPole = spec.id === 'ap-5';
        const poleBaseZ = isSouthPole ? 8.85 : 2.75;
        const poleGroup = new THREE.Group();
        poleGroup.position.set(lx, 0, poleBaseZ);
        if (isSouthPole) {
          poleGroup.rotation.y = Math.PI;
        }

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

        const spotZ = isSouthPole ? 7.75 : 3.85;
        const targetZ = spec.targetPosition ? spec.targetPosition[2] : 5.6;
        const spot = new THREE.SpotLight(
          new THREE.Color(spec.lightColorHex),
          isSoftwareGl ? 32 : 34,
          14,
          Math.PI / 3.1,
          0.58,
          1.45
        );
        spot.position.set(lx, 4.9, spotZ);
        spot.target.position.set(lx, 0, targetZ);
        scene.add(spot);
        scene.add(spot.target);

        const halo = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.8, 16, 1, true), haloMat);
        halo.position.set(lx, 2.55, isSouthPole ? 7.3 : 4.3);
        halo.rotation.x = isSouthPole ? 0.18 : -0.18;
        scene.add(halo);

        const hitMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 5.2, 8),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.set(lx, 2.6, isSouthPole ? 8.35 : 3.35);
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
        } else if (spec.category === 'incandescente') {
          const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.85 });
          const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 12), darkPoleMat);
          canopy.position.y = 0.25;
          fixGroup.add(canopy);
          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), darkPoleMat);
          cord.position.y = 0.14;
          fixGroup.add(cord);
          const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.06, 12), brassMat);
          socket.position.y = 0.03;
          fixGroup.add(socket);
          const bulbNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.072, 0.07, 14), bulbMat);
          bulbNeck.position.y = -0.03;
          fixGroup.add(bulbNeck);
          const bulbSphere = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), bulbMat);
          bulbSphere.position.y = -0.095;
          fixGroup.add(bulbSphere);
        } else {
          const mountPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.06), darkPoleMat);
          fixGroup.add(mountPlate);
          const diffuser = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), bulbMat);
          diffuser.position.set(0, -0.04, 0.07);
          fixGroup.add(diffuser);
        }
        scene.add(fixGroup);

        const baseInt =
          spec.category === 'braquete'
            ? 5.5
            : spec.category === 'incandescente'
            ? spec.watts >= 100
              ? 10.5
              : 7.8
            : spec.watts >= 20
            ? 11.5
            : 8.5;
        const point = new THREE.PointLight(
          new THREE.Color(spec.lightColorHex),
          baseInt,
          spec.category === 'braquete' ? 5.5 : 7.0,
          1.6
        );
        point.position.set(lx, ly - 0.14, spec.category === 'braquete' ? lz + 0.18 : lz);
        scene.add(point);

        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), haloMat);
        halo.position.set(lx, ly - 0.08, lz);
        scene.add(halo);

        const hitMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.46, 10, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.set(lx, ly - 0.05, lz);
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
          const hitObj = hits[0].object;
          const eqType = hitObj.userData.equipmentType as EquipmentType | undefined;
          if (eqType) {
            onSelectRef.current(null);
            onSelectEquipmentRef.current(eqType);
          } else {
            const hitId = hitObj.userData.luminaireId as string;
            const found = LUMINAIRES.find((l) => l.id === hitId) || null;
            onSelectEquipmentRef.current(null);
            onSelectRef.current(found);
          }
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

      // Monumental "MEJÍA SAC" and rear "LEYDER" signs glow
      const targetSignGlow = isNight ? 1.45 : isSunset ? 0.85 : 0.25;
      brandSign.backGlowMat.emissiveIntensity = THREE.MathUtils.damp(
        brandSign.backGlowMat.emissiveIntensity,
        targetSignGlow,
        lambda,
        dt
      );
      leyderSign.edgeGlowMat.emissiveIntensity = THREE.MathUtils.damp(
        leyderSign.edgeGlowMat.emissiveIntensity,
        isNight ? 1.5 : isSunset ? 0.9 : 0.35,
        lambda,
        dt
      );

      // Grupo Electrógeno status & engine micro-vibration
      const genActive = generatorOnRef.current;
      generatorUnit.statusLedMat.color.setHex(genActive ? 0x22c55e : 0xef4444);
      generatorUnit.statusLedMat.emissive.setHex(genActive ? 0x22c55e : 0x7f1d1d);
      generatorUnit.statusLedMat.emissiveIntensity = genActive ? 2.1 : 0.4;
      if (genActive) {
        generatorUnit.bodyGroup.position.y = 0.1 + Math.sin(now * 0.045) * 0.004;
      } else {
        generatorUnit.bodyGroup.position.y = 0.1;
      }

      // Animated 3D Lion patrolling back & forth along the street
      lionRig.x += lionRig.dir * 2.1 * dt;
      if (lionRig.x >= 15.2) {
        lionRig.x = 15.2;
        lionRig.dir = -1;
      } else if (lionRig.x <= -15.2) {
        lionRig.x = -15.2;
        lionRig.dir = 1;
      }
      lionRig.group.position.x = lionRig.x;
      const targetLionYaw = lionRig.dir > 0 ? 0 : Math.PI;
      lionRig.group.rotation.y = THREE.MathUtils.damp(lionRig.group.rotation.y, targetLionYaw, 8, dt);

      lionRig.phase += dt * 7.5;
      const stride = Math.sin(lionRig.phase) * 0.42;
      lionRig.legFL.rotation.z = stride;
      lionRig.legBR.rotation.z = stride;
      lionRig.legFR.rotation.z = -stride;
      lionRig.legBL.rotation.z = -stride;
      lionRig.bodyGroup.position.y = Math.abs(Math.sin(lionRig.phase * 2)) * 0.03;
      lionRig.tailGroup.rotation.y = Math.sin(lionRig.phase * 0.85) * 0.28;

      const targetSunY = tod === 'day' ? 28 : isSunset ? 6.5 : 16;
      const targetSunX = tod === 'day' ? 18 : isSunset ? -26 : -14;
      sunLight.position.y = THREE.MathUtils.damp(sunLight.position.y, targetSunY, lambda, dt);
      sunLight.position.x = THREE.MathUtils.damp(sunLight.position.x, targetSunX, lambda, dt);

      const boostFactor = isNight ? 1.38 : isSunset ? 1.15 : 0.75;
      const states = luminaireStatesRef.current;
      const selId = selectedIdRef.current;
      const selEq = selectedEquipmentRef.current;
      let selRig: LuminaireRig | null = null;

      for (let i = 0; i < luminaireRigs.length; i++) {
        const rig = luminaireRigs[i];
        const rawOn = states[rig.spec.id] ?? true;
        const isOn = rig.spec.houseId === 'leyder' ? rawOn && genActive : rawOn;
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
        const isSouthPole = selRig.spec.id === 'ap-5';
        selectionRing.position.set(
          selRig.spec.position[0],
          selRig.spec.category === 'vial' ? 0.14 : 0.08,
          selRig.spec.category === 'vial' ? (isSouthPole ? 8.85 : 2.75) : selRig.spec.position[2]
        );
        selectionRing.scale.setScalar(selRig.spec.category === 'vial' ? 1.45 : 1.0);
      } else if (selEq === 'generator') {
        selectionRing.visible = true;
        selectionRing.position.set(3.8, 0.14, 13.4);
        selectionRing.scale.setScalar(2.6);
      } else if (selEq === 'hv-tower') {
        selectionRing.visible = true;
        selectionRing.position.set(5.2, 0.14, 9.65);
        selectionRing.scale.setScalar(2.4);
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
        calaminaTex.map,
        calaminaTex.bump,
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
