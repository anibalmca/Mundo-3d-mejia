import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUILDINGS,
  BuildingSpec,
  HOUSES,
  LUMINAIRES,
  LuminaireSpec,
  SUBSTATION_SPEC,
  WIND_TURBINES,
  WindTurbineSpec,
} from '../data/lightingData';
import {
  buildSyntheticFootballPitch,
  createPhotometricLuxHeatmap,
  createSyntheticPitchTextures,
  updateFootballAnimation,
  updatePhotometricLuxHeatmap,
} from './pitchAndHeatmap3D';
import { buildEvChargingStation } from './evStation3D';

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

export type EquipmentType =
  | 'generator'
  | 'hv-tower'
  | 'wind-turbine-1'
  | 'wind-turbine-2'
  | 'substation'
  | 'ev-charger';

interface Neighborhood3DProps {
  cameraMode: WorldCameraMode;
  timeOfDay: TimeOfDay;
  luminaireStates: Record<string, boolean>;
  generatorOn: boolean;
  evChargingOn?: boolean;
  showLuxHeatmap?: boolean;
  fluidMode?: boolean;
  selectedLuminaireId: string | null;
  selectedEquipment: EquipmentType | null;
  selectedBuildingId: string | null;
  onSelectLuminaire: (luminaire: LuminaireSpec | null) => void;
  onSelectEquipment: (equipment: EquipmentType | null) => void;
  onSelectBuilding: (building: BuildingSpec | null) => void;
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
  poolMesh: THREE.Mesh;
  poolMaterial: THREE.MeshBasicMaterial;
  hitMesh: THREE.Mesh;
  baseIntensity: number;
  zoneKey: 'houses' | 'leyderGalpon' | 'streetEv' | 'cancha';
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

function createLightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.38, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

function createPoultryBeddingTextures(maxAniso: number): {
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

  ctx.fillStyle = '#9a7b4f';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 83) % 512;
    const y = (i * 151 + Math.floor(i / 6) * 19) % 512;
    const ang = (i * 0.73) % Math.PI;
    const len = 6 + (i % 9);
    const tone = i % 3;
    ctx.strokeStyle = tone === 0 ? '#c9a66b' : tone === 1 ? '#b08b50' : '#735733';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    const bv = 100 + ((i * 29) % 120);
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 8);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(8, 8);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function createWireMeshTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.88)';
  ctx.lineWidth = 3;
  const step = 32;
  for (let i = -128; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function createGravelTextures(maxAniso: number): {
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

  ctx.fillStyle = '#646b73';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9000; i++) {
    const x = (i * 79) % 512;
    const y = (i * 143 + Math.floor(i / 8) * 17) % 512;
    const v = 78 + ((i * 31) % 62);
    const sz = 2 + (i % 3);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, sz, sz);

    const bv = 80 + ((i * 43) % 140);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, sz, sz);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(10, 10);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(10, 10);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

// Monumental 2-line 3D Extruded Sign: "Colaboraciones Mejía" / "Leyder"
function buildMonumentalBrandSign(): {
  group: THREE.Group;
  backGlowMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  // Relocated from behind the 3 north houses to the open background behind Galpón Avícola & right (-X) of the wind turbines
  group.position.set(-36.5, 0, 56.5);
  group.rotation.y = Math.PI - 0.28;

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

  type GlyphDef = { width: number; shapes: THREE.Shape[] };

  const getGlyph = (ch: string): GlyphDef => {
    switch (ch) {
      case ' ':
        return { width: 0.42, shapes: [] };
      case 'C':
        return {
          width: 0.82,
          shapes: [
            makeShape([
              [0.08, 0],
              [0.74, 0],
              [0.82, 0.12],
              [0.82, 0.3],
              [0.6, 0.3],
              [0.6, 0.18],
              [0.24, 0.18],
              [0.24, 0.82],
              [0.6, 0.82],
              [0.6, 0.7],
              [0.82, 0.7],
              [0.82, 0.88],
              [0.74, 1.0],
              [0.08, 1.0],
              [0, 0.88],
              [0, 0.12],
            ]),
          ],
        };
      case 'M':
        return {
          width: 0.98,
          shapes: [
            makeShape([
              [0, 0],
              [0.2, 0],
              [0.2, 0.66],
              [0.49, 0.3],
              [0.78, 0.66],
              [0.78, 0],
              [0.98, 0],
              [0.98, 1.0],
              [0.76, 1.0],
              [0.49, 0.62],
              [0.22, 1.0],
              [0, 1.0],
            ]),
          ],
        };
      case 'L':
        return {
          width: 0.74,
          shapes: [
            makeShape([
              [0, 0],
              [0.74, 0],
              [0.74, 0.2],
              [0.22, 0.2],
              [0.22, 1.0],
              [0, 1.0],
            ]),
          ],
        };
      case 'a':
        return {
          width: 0.68,
          shapes: [
            makeShape(
              [
                [0.08, 0],
                [0.68, 0],
                [0.68, 0.64],
                [0.58, 0.72],
                [0.1, 0.72],
                [0.1, 0.55],
                [0.48, 0.55],
                [0.48, 0.42],
                [0.08, 0.42],
                [0, 0.34],
                [0, 0.08],
              ],
              [
                [0.18, 0.15],
                [0.48, 0.15],
                [0.48, 0.28],
                [0.18, 0.28],
              ]
            ),
          ],
        };
      case 'b':
        return {
          width: 0.68,
          shapes: [
            makeShape(
              [
                [0, 0],
                [0.58, 0],
                [0.68, 0.1],
                [0.68, 0.62],
                [0.58, 0.72],
                [0.2, 0.72],
                [0.2, 1.0],
                [0, 1.0],
              ],
              [
                [0.2, 0.16],
                [0.48, 0.16],
                [0.48, 0.56],
                [0.2, 0.56],
              ]
            ),
          ],
        };
      case 'c':
        return {
          width: 0.62,
          shapes: [
            makeShape([
              [0.08, 0],
              [0.62, 0],
              [0.62, 0.17],
              [0.2, 0.17],
              [0.2, 0.55],
              [0.62, 0.55],
              [0.62, 0.72],
              [0.08, 0.72],
              [0, 0.62],
              [0, 0.1],
            ]),
          ],
        };
      case 'd':
        return {
          width: 0.68,
          shapes: [
            makeShape(
              [
                [0.1, 0],
                [0.68, 0],
                [0.68, 1.0],
                [0.48, 1.0],
                [0.48, 0.72],
                [0.1, 0.72],
                [0, 0.62],
                [0, 0.1],
              ],
              [
                [0.2, 0.16],
                [0.48, 0.16],
                [0.48, 0.56],
                [0.2, 0.56],
              ]
            ),
          ],
        };
      case 'e':
        return {
          width: 0.66,
          shapes: [
            makeShape(
              [
                [0.08, 0],
                [0.64, 0],
                [0.64, 0.16],
                [0.2, 0.16],
                [0.2, 0.3],
                [0.66, 0.3],
                [0.66, 0.62],
                [0.56, 0.72],
                [0.08, 0.72],
                [0, 0.62],
                [0, 0.1],
              ],
              [
                [0.2, 0.44],
                [0.48, 0.44],
                [0.48, 0.56],
                [0.2, 0.56],
              ]
            ),
          ],
        };
      case 'i':
        return {
          width: 0.24,
          shapes: [
            makeShape([
              [0.02, 0],
              [0.22, 0],
              [0.22, 0.72],
              [0.02, 0.72],
            ]),
            makeShape([
              [0.02, 0.82],
              [0.22, 0.82],
              [0.22, 1.0],
              [0.02, 1.0],
            ]),
          ],
        };
      case 'í':
        return {
          width: 0.28,
          shapes: [
            makeShape([
              [0.04, 0],
              [0.24, 0],
              [0.24, 0.72],
              [0.04, 0.72],
            ]),
            makeShape([
              [0.06, 0.82],
              [0.22, 0.82],
              [0.34, 1.02],
              [0.16, 1.02],
            ]),
          ],
        };
      case 'j':
        return {
          width: 0.34,
          shapes: [
            makeShape([
              [0, -0.14],
              [0.28, -0.14],
              [0.34, -0.06],
              [0.34, 0.72],
              [0.14, 0.72],
              [0.14, 0.03],
              [0, 0.03],
            ]),
            makeShape([
              [0.14, 0.82],
              [0.34, 0.82],
              [0.34, 1.0],
              [0.14, 1.0],
            ]),
          ],
        };
      case 'l':
        return {
          width: 0.24,
          shapes: [
            makeShape([
              [0.02, 0],
              [0.22, 0],
              [0.22, 1.0],
              [0.02, 1.0],
            ]),
          ],
        };
      case 'n':
        return {
          width: 0.66,
          shapes: [
            makeShape([
              [0, 0],
              [0.2, 0],
              [0.2, 0.54],
              [0.46, 0.54],
              [0.46, 0],
              [0.66, 0],
              [0.66, 0.62],
              [0.56, 0.72],
              [0, 0.72],
            ]),
          ],
        };
      case 'o':
        return {
          width: 0.68,
          shapes: [
            makeShape(
              [
                [0.08, 0],
                [0.6, 0],
                [0.68, 0.1],
                [0.68, 0.62],
                [0.6, 0.72],
                [0.08, 0.72],
                [0, 0.62],
                [0, 0.1],
              ],
              [
                [0.2, 0.16],
                [0.48, 0.16],
                [0.48, 0.56],
                [0.2, 0.56],
              ]
            ),
          ],
        };
      case 'ó':
        return {
          width: 0.68,
          shapes: [
            makeShape(
              [
                [0.08, 0],
                [0.6, 0],
                [0.68, 0.1],
                [0.68, 0.62],
                [0.6, 0.72],
                [0.08, 0.72],
                [0, 0.62],
                [0, 0.1],
              ],
              [
                [0.2, 0.16],
                [0.48, 0.16],
                [0.48, 0.56],
                [0.2, 0.56],
              ]
            ),
            makeShape([
              [0.26, 0.8],
              [0.42, 0.8],
              [0.56, 0.98],
              [0.38, 0.98],
            ]),
          ],
        };
      case 'r':
        return {
          width: 0.52,
          shapes: [
            makeShape([
              [0, 0],
              [0.2, 0],
              [0.2, 0.54],
              [0.52, 0.54],
              [0.52, 0.72],
              [0, 0.72],
            ]),
          ],
        };
      case 's':
        return {
          width: 0.62,
          shapes: [
            makeShape([
              [0, 0.08],
              [0.08, 0],
              [0.54, 0],
              [0.62, 0.08],
              [0.62, 0.34],
              [0.54, 0.42],
              [0.2, 0.42],
              [0.2, 0.56],
              [0.44, 0.56],
              [0.44, 0.49],
              [0.62, 0.49],
              [0.62, 0.64],
              [0.54, 0.72],
              [0.08, 0.72],
              [0, 0.64],
              [0, 0.36],
              [0.08, 0.28],
              [0.42, 0.28],
              [0.42, 0.16],
              [0.18, 0.16],
              [0.18, 0.23],
              [0, 0.23],
            ]),
          ],
        };
      case 'y':
        return {
          width: 0.66,
          shapes: [
            makeShape([
              [0.06, -0.14],
              [0.3, -0.14],
              [0.66, 0.72],
              [0.46, 0.72],
              [0.32, 0.3],
              [0.18, 0.72],
              [0, 0.72],
              [0.22, 0.14],
              [0.16, 0.02],
              [0.06, 0.02],
            ]),
          ],
        };
      default:
        return { width: 0.5, shapes: [] };
    }
  };

  const line1Text = 'Colaboraciones Mejía';
  const line2Text = 'Leyder';
  const line1Scale = 1.65;
  const line2Scale = 2.0;
  const gap1 = 0.22;
  const gap2 = 0.28;

  const measureLine = (text: string, scale: number, gap: number) => {
    const glyphs = Array.from(text).map((ch) => getGlyph(ch));
    const width = glyphs.reduce((sum, g) => sum + g.width * scale, 0) + gap * Math.max(0, glyphs.length - 1);
    return { glyphs, width };
  };

  const line1 = measureLine(line1Text, line1Scale, gap1);
  const line2 = measureLine(line2Text, line2Scale, gap2);
  const frameWidth = Math.max(line1.width, line2.width) + 3.2;

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.75,
    metalness: 0.22,
  });
  const plinthTrimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.78,
  });

  // Grounded monument plinth + twin vertical structural pillars framing the two lines
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(frameWidth, 0.9, 1.6), plinthMat);
  plinth.position.set(0, 0.45, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(frameWidth + 0.25, 0.12, 1.74), plinthTrimMat);
  plinthCap.position.set(0, 0.96, 0);
  group.add(plinthCap);

  [-frameWidth / 2 + 0.65, frameWidth / 2 - 0.65].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.52), plinthMat);
    pillar.position.set(px, 3.45, -0.25);
    pillar.castShadow = true;
    group.add(pillar);
  });

  // Horizontal mounting beams supporting Line 1 (upper) and Line 2 (lower)
  const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(frameWidth - 0.9, 0.22, 0.28), plinthTrimMat);
  lowerBeam.position.set(0, 1.95, -0.24);
  group.add(lowerBeam);

  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(frameWidth - 0.9, 0.22, 0.28), plinthTrimMat);
  upperBeam.position.set(0, 4.55, -0.24);
  group.add(upperBeam);

  const frontFaceMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.78,
    roughness: 0.22,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.2,
  });

  const backGlowMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.48,
    roughness: 0.32,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.6,
  });

  const extrudeOpts: THREE.ExtrudeGeometryOptions = {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 6,
  };

  const placeLine = (
    line: { glyphs: GlyphDef[]; width: number },
    scale: number,
    gap: number,
    baseY: number
  ) => {
    let cx = -line.width / 2;
    line.glyphs.forEach((g) => {
      g.shapes.forEach((shape) => {
        const geo = new THREE.ExtrudeGeometry(shape, extrudeOpts);
        geo.scale(scale, scale, 1);
        const mesh = new THREE.Mesh(geo, [frontFaceMat, backGlowMat]);
        mesh.position.set(cx, baseY, -0.24);
        mesh.castShadow = true;
        group.add(mesh);
      });
      cx += g.width * scale + gap;
    });
  };

  // Top line: "Colaboraciones Mejía" | Bottom line: "Leyder"
  placeLine(line1, line1Scale, gap1, 3.85);
  placeLine(line2, line2Scale, gap2, 1.38);

  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(frameWidth - 0.8, 0.05, 0.14), backGlowMat);
  glowStrip.position.set(0, 1.04, 0.56);
  group.add(glowStrip);

  return { group, backGlowMat };
}

function buildPathwayAndPoultryBarn(
  beddingTex: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture },
  calaminaTex: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture },
  wireMeshTex: THREE.CanvasTexture,
  sidewalkMat: THREE.Material
): THREE.Group {
  const barnGroup = new THREE.Group();

  // Dedicated stone/concrete pathway behind Leyder's house connecting to the corral entrance
  const pathSlabMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.84,
    metalness: 0.04,
  });
  const pathBorderMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.88,
    metalness: 0.05,
  });

  // Side connector path running along the west side of Leyder's house (z: 10.2 -> 18.2) to the rear path
  const sidePath = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 8.2), sidewalkMat);
  sidePath.position.set(-3.35, 0.025, 14.3);
  sidePath.receiveShadow = true;
  barnGroup.add(sidePath);

  const crossPath = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.05, 1.5), sidewalkMat);
  crossPath.position.set(-1.7, 0.025, 17.65);
  crossPath.receiveShadow = true;
  barnGroup.add(crossPath);

  // Main rear path from behind Leyder house (z = 16.3) straight into the corral gate (z = 21.8)
  const mainPath = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.055, 5.7), sidewalkMat);
  mainPath.position.set(0, 0.028, 19.05);
  mainPath.receiveShadow = true;
  barnGroup.add(mainPath);

  // Stepping pavers on the main path
  for (let pz = 16.7; pz <= 21.3; pz += 0.92) {
    const paver = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.02, 0.62), pathSlabMat);
    paver.position.set(0, 0.062, pz);
    paver.receiveShadow = true;
    barnGroup.add(paver);
  }
  [-1.0, 1.0].forEach((bx) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 5.5), pathBorderMat);
    curb.position.set(bx, 0.045, 19.0);
    barnGroup.add(curb);
  });

  // ================= GRAN CORRAL / GALPÓN AVÍCOLA (20m x 20m: x -10..10, z 21.5..41.5) =================
  const xMin = -10.0;
  const xMax = 10.0;
  const zMin = 21.5;
  const zMax = 41.5;
  const centerZ = 31.5;
  const wallH = 2.8;

  const beddingMat = new THREE.MeshStandardMaterial({
    map: beddingTex.map,
    bumpMap: beddingTex.bump,
    bumpScale: 0.035,
    roughness: 0.94,
    metalness: 0.0,
  });
  const concreteFloorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.88,
    metalness: 0.04,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.42,
    metalness: 0.72,
  });
  const meshFenceMat = new THREE.MeshStandardMaterial({
    map: wireMeshTex,
    transparent: true,
    alphaTest: 0.2,
    roughness: 0.45,
    metalness: 0.6,
    side: THREE.DoubleSide,
  });
  const barnRoofMat = new THREE.MeshStandardMaterial({
    map: calaminaTex.map,
    bumpMap: calaminaTex.bump,
    bumpScale: 0.04,
    color: 0xdbeafe,
    roughness: 0.4,
    metalness: 0.65,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Base apron + textured poultry bedding inside the 20m x 20m corral
  const concreteApron = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.06, 20.6), concreteFloorMat);
  concreteApron.position.set(0, 0.03, centerZ);
  concreteApron.receiveShadow = true;
  barnGroup.add(concreteApron);

  const beddingFloor = new THREE.Mesh(new THREE.PlaneGeometry(19.5, 19.5), beddingMat);
  beddingFloor.rotation.x = -Math.PI / 2;
  beddingFloor.position.set(0, 0.064, centerZ);
  beddingFloor.receiveShadow = true;
  barnGroup.add(beddingFloor);

  // Perimeter low concrete curb + wire mesh fencing (leave 3.2m front gate open at x: -1.6..1.6, z=21.5)
  const addFenceRun = (fx1: number, fz1: number, fx2: number, fz2: number) => {
    const dx = fx2 - fx1;
    const dz = fz2 - fz1;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const midX = (fx1 + fx2) / 2;
    const midZ = (fz1 + fz2) / 2;
    const rotY = -Math.atan2(dz, dx);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, 0.2), concreteFloorMat);
    curb.position.set(midX, 0.14, midZ);
    curb.rotation.y = rotY;
    curb.receiveShadow = true;
    barnGroup.add(curb);

    const wire = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.48), meshFenceMat);
    wire.position.set(midX, 0.98, midZ);
    wire.rotation.y = rotY;
    barnGroup.add(wire);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.06), steelMat);
    topRail.position.set(midX, 1.72, midZ);
    topRail.rotation.y = rotY;
    barnGroup.add(topRail);

    const steps = Math.max(2, Math.round(len / 2.5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.76, 8), steelMat);
      post.position.set(fx1 + dx * t, 0.9, fz1 + dz * t);
      post.castShadow = true;
      barnGroup.add(post);
    }
  };

  addFenceRun(xMin, zMin, -1.6, zMin);
  addFenceRun(1.6, zMin, xMax, zMin);
  addFenceRun(xMin, zMax, xMax, zMax);
  addFenceRun(xMin, zMin, xMin, zMax);
  addFenceRun(xMax, zMin, xMax, zMax);

  // Open corral entrance gate leaves
  [-1.6, 1.6].forEach((gx) => {
    const gatePost = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 1.9, 10), steelMat);
    gatePost.position.set(gx, 0.95, zMin);
    barnGroup.add(gatePost);

    const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.35, 1.35), steelMat);
    gateLeaf.position.set(gx < 0 ? gx - 0.12 : gx + 0.12, 0.82, zMin - 0.68);
    barnGroup.add(gateLeaf);
  });

  // Steel truss columns & pitched semi-transparent corrugated canopy (y = 2.8 .. 4.2m)
  const trussZs = [22.0, 26.75, 31.5, 36.25, 41.0];
  trussZs.forEach((tz) => {
    [-9.75, 9.75].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, wallH, 0.16), steelMat);
      col.position.set(cx, wallH / 2 + 0.05, tz);
      col.castShadow = true;
      barnGroup.add(col);
    });

    // Bottom horizontal chord + diagonal rafters
    const chord = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.09, 0.09), steelMat);
    chord.position.set(0, wallH + 0.06, tz);
    barnGroup.add(chord);

    const rafterLen = Math.hypot(9.85, 1.35);
    const rafterAng = Math.atan2(1.35, 9.85);
    [-1, 1].forEach((side) => {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(rafterLen, 0.09, 0.09), steelMat);
      rafter.position.set(side * 4.92, wallH + 0.72, tz);
      rafter.rotation.z = side < 0 ? rafterAng : -rafterAng;
      barnGroup.add(rafter);
    });

    const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 0.08), steelMat);
    kingPost.position.set(0, wallH + 0.72, tz);
    barnGroup.add(kingPost);
  });

  // Longitudinal ridge & eave purlins + electrical conduit rails at x = ±4.5, y = 3.22
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 20.0), steelMat);
  ridgeBeam.position.set(0, 4.2, centerZ);
  barnGroup.add(ridgeBeam);

  const conduitMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45, metalness: 0.6 });
  [-4.5, 4.5].forEach((lx) => {
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 13.0, 8), conduitMat);
    conduit.rotation.x = Math.PI / 2;
    conduit.position.set(lx, 3.22, centerZ);
    barnGroup.add(conduit);
  });
  // Cross feeder conduit + poultry barn sub-panel box T-AV near entrance
  const crossConduit = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 9.0, 8), conduitMat);
  crossConduit.rotation.z = Math.PI / 2;
  crossConduit.position.set(0, 3.22, 25.5);
  barnGroup.add(crossConduit);

  const subPanel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.16), steelMat);
  subPanel.position.set(-1.62, 1.5, 21.65);
  barnGroup.add(subPanel);

  // Semi-transparent corrugated metal roof slopes so interior chickens, nests & bulbs stay visible
  const barnSlopeLen = Math.hypot(10.0, 1.4) + 0.6;
  const barnSlopeAng = Math.atan2(1.4, 10.0);
  const leftCanopy = new THREE.Mesh(new THREE.BoxGeometry(barnSlopeLen, 0.04, 20.6), barnRoofMat);
  leftCanopy.position.set(-5.05, wallH + 0.74, centerZ);
  leftCanopy.rotation.z = barnSlopeAng;
  barnGroup.add(leftCanopy);

  const rightCanopy = new THREE.Mesh(new THREE.BoxGeometry(barnSlopeLen, 0.04, 20.6), barnRoofMat);
  rightCanopy.position.set(5.05, wallH + 0.74, centerZ);
  rightCanopy.rotation.z = -barnSlopeAng;
  barnGroup.add(rightCanopy);

  // ================= INTERIOR LOWER LEVEL: NESTS / BROODING BOXES, FEEDERS & CHICKENS =================
  const woodBoxMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.78, metalness: 0.04 });
  const strawMat = new THREE.MeshStandardMaterial({ color: 0xd9b36c, roughness: 0.95, metalness: 0.0 });
  const feederRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.1 });
  const feederWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, metalness: 0.05 });

  // Two rows of nesting / brooding boxes (nidos / cajones de crianza) along East & West sides
  [-8.4, 8.4].forEach((nx) => {
    const faceSign = nx < 0 ? 1 : -1;
    for (let nz = 23.6; nz <= 39.2; nz += 2.6) {
      const boxGroup = new THREE.Group();
      boxGroup.position.set(nx, 0.06, nz);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 2.2), woodBoxMat);
      base.position.y = 0.06;
      base.castShadow = true;
      boxGroup.add(base);

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 2.2), woodBoxMat);
      backWall.position.set(-faceSign * 0.43, 0.37, 0);
      boxGroup.add(backWall);

      const topLid = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 2.24), woodBoxMat);
      topLid.position.set(0, 0.68, 0);
      topLid.rotation.z = -faceSign * 0.12;
      boxGroup.add(topLid);

      // 4 cubby dividers per bank
      [-1.08, -0.36, 0.36, 1.08].forEach((dz) => {
        const div = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.06), woodBoxMat);
        div.position.set(0, 0.38, dz);
        boxGroup.add(div);
      });

      const strawPad = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.09, 2.04), strawMat);
      strawPad.position.set(faceSign * 0.04, 0.15, 0);
      boxGroup.add(strawPad);

      barnGroup.add(boxGroup);
    }
  });

  // Two rows of circular poultry feeders + drinker bells along x = ±2.8
  [-2.8, 2.8].forEach((fx) => {
    [24.8, 28.8, 32.8, 36.8].forEach((fz) => {
      const feeder = new THREE.Group();
      feeder.position.set(fx, 0.06, fz);

      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.1, 14), feederRedMat);
      pan.position.y = 0.05;
      pan.castShadow = true;
      feeder.add(pan);

      const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.48, 12), feederWhiteMat);
      hopper.position.y = 0.32;
      hopper.castShadow = true;
      feeder.add(hopper);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 12), feederRedMat);
      cap.position.y = 0.62;
      feeder.add(cap);

      barnGroup.add(feeder);
    });
  });

  // Composite 3D Chickens rendered via InstancedMesh (~30 birds across the corral)
  const chickenSpots: [number, number, number, number][] = [
    [-4.8, 24.4, 0.4, 1.0],
    [-3.6, 25.1, 1.9, 0.92],
    [-1.9, 24.6, -0.8, 1.05],
    [1.8, 24.9, 2.4, 0.96],
    [3.8, 25.3, -2.1, 1.02],
    [5.6, 24.5, 1.2, 0.95],
    [-6.3, 27.1, 0.7, 1.04],
    [-4.1, 28.2, -1.5, 0.92],
    [-1.7, 28.6, 0.5, 1.0],
    [1.6, 28.4, 2.8, 0.98],
    [3.9, 28.9, -2.6, 1.05],
    [6.1, 27.6, 1.6, 0.9],
    [-6.6, 30.8, -0.4, 0.97],
    [-4.2, 31.6, 2.1, 1.08],
    [-1.4, 31.2, -1.2, 0.94],
    [1.3, 31.9, 0.9, 1.02],
    [4.4, 32.1, -1.9, 0.95],
    [6.4, 30.6, 2.7, 1.0],
    [-5.8, 34.4, 1.4, 1.03],
    [-3.5, 33.4, -2.4, 0.92],
    [-1.8, 35.2, 0.2, 1.06],
    [1.9, 34.8, 2.2, 0.96],
    [4.1, 35.8, -0.7, 1.01],
    [6.2, 34.2, -2.8, 0.93],
    [-6.5, 38.2, 0.8, 1.05],
    [-3.9, 37.6, -1.3, 0.98],
    [-1.4, 38.9, 2.5, 0.92],
    [1.5, 38.5, -2.0, 1.04],
    [4.3, 37.4, 1.1, 0.97],
    [6.6, 38.6, -0.9, 1.02],
  ];

  const cCount = chickenSpots.length;
  const bodyGeo = new THREE.SphereGeometry(0.18, 10, 8);
  bodyGeo.scale(1.3, 0.95, 0.92);
  const headGeo = new THREE.SphereGeometry(0.1, 8, 8);
  const combGeo = new THREE.BoxGeometry(0.08, 0.06, 0.03);
  const beakGeo = new THREE.ConeGeometry(0.032, 0.08, 6);
  beakGeo.rotateZ(-Math.PI / 2);
  const tailGeo = new THREE.ConeGeometry(0.08, 0.18, 6);
  tailGeo.rotateZ(0.65);
  const legsGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.16, 5);

  const featherMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.0 });
  const combMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });

  const bodyInst = new THREE.InstancedMesh(bodyGeo, featherMat, cCount);
  const headInst = new THREE.InstancedMesh(headGeo, featherMat, cCount);
  const combInst = new THREE.InstancedMesh(combGeo, combMat, cCount);
  const beakInst = new THREE.InstancedMesh(beakGeo, beakMat, cCount);
  const tailInst = new THREE.InstancedMesh(tailGeo, featherMat, cCount);
  const legLInst = new THREE.InstancedMesh(legsGeo, beakMat, cCount);
  const legRInst = new THREE.InstancedMesh(legsGeo, beakMat, cCount);

  const dummy = new THREE.Object3D();
  const cTint = new THREE.Color();
  const cQuat = new THREE.Quaternion();
  const cEuler = new THREE.Euler();
  const localOff = new THREE.Vector3();

  const featherPalette = [0xfefce8, 0xfef3c7, 0xd97706, 0xf8fafc, 0xc2783e];

  chickenSpots.forEach(([cx, cz, ry, sc], idx) => {
    cEuler.set(0, ry, 0);
    cQuat.setFromEuler(cEuler);
    cTint.setHex(featherPalette[idx % featherPalette.length]);

    const placePart = (inst: THREE.InstancedMesh, ox: number, oy: number, oz: number, colored = false) => {
      localOff.set(ox * sc, oy * sc, oz * sc).applyQuaternion(cQuat);
      dummy.position.set(cx + localOff.x, 0.06 + localOff.y, cz + localOff.z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      if (colored) inst.setColorAt(idx, cTint);
    };

    placePart(bodyInst, 0, 0.27, 0, true);
    placePart(headInst, 0.19, 0.43, 0, true);
    placePart(combInst, 0.18, 0.54, 0, false);
    placePart(beakInst, 0.3, 0.42, 0, false);
    placePart(tailInst, -0.22, 0.36, 0, true);
    placePart(legLInst, 0.02, 0.09, 0.06, false);
    placePart(legRInst, 0.02, 0.09, -0.06, false);
  });

  [bodyInst, headInst, combInst, beakInst, tailInst, legLInst, legRInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = true;
    barnGroup.add(inst);
  });

  return barnGroup;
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

  const towerXs = [-15.5, -5.2, 5.2, 15.5, 27.6];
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

  const buildLatticeTowerAt = (tx: number, tz: number, yaw = 0) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);
    tGroup.rotation.y = yaw;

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

    corners.forEach(([cx, cz]) => {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), padMat);
      foot.position.set(cx * 0.65, 0.11, cz * 0.65);
      tGroup.add(foot);
    });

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

    const peak = new THREE.Vector3(0, 11.15, 0);
    corners.forEach(([cx, cz]) => {
      addStrut(tGroup, new THREE.Vector3(cx * 0.16, 9.8, cz * 0.16), peak, 0.032, steelMat);
    });

    const armHeights = [7.6, 9.3];
    const armZSpan = 1.65;
    armHeights.forEach((ay) => {
      const armBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, armZSpan * 2), steelMat);
      armBeam.position.set(0, ay, 0);
      armBeam.castShadow = true;
      tGroup.add(armBeam);

      [-armZSpan * 0.85, armZSpan * 0.85].forEach((az) => {
        addStrut(tGroup, new THREE.Vector3(0, ay + 0.58, 0), new THREE.Vector3(0, ay, az), 0.022, steelMat);

        const insChain = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.55, 8), insulatorMat);
        insChain.position.set(0, ay - 0.3, az);
        tGroup.add(insChain);
      });
    });

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.0, 11.2, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(0, 5.6, 0);
    hitMesh.userData.equipmentType = 'hv-tower';
    tGroup.add(hitMesh);
    clickableHitMeshes.push(hitMesh);

    hvGroup.add(tGroup);
  };

  towerXs.forEach((tx) => buildLatticeTowerAt(tx, towerZ, 0));

  // Transition lattice tower linking HV corridor (x=27.6, z=9.65) to Substation North Gantry (x=42, z=19.5)
  buildLatticeTowerAt(37.2, 13.4, -Math.PI / 4);

  const addCatenaryWire = (p1: THREE.Vector3, p2: THREE.Vector3, sag = 0.55) => {
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.018, 4, false), wireMat);
    hvGroup.add(wire);
  };

  // Overhead catenary conductors spanning across street towers (west edge x=-22 to x=27.6)
  const spanAnchors = [
    towerXs.map((tx) => new THREE.Vector3(tx, 7.02, towerZ - 1.4)),
    towerXs.map((tx) => new THREE.Vector3(tx, 7.02, towerZ + 1.4)),
    towerXs.map((tx) => new THREE.Vector3(tx, 8.72, towerZ - 1.4)),
    towerXs.map((tx) => new THREE.Vector3(tx, 11.15, towerZ)),
  ];

  spanAnchors.forEach((pts) => {
    const extended = [new THREE.Vector3(-22, pts[0].y, pts[0].z), ...pts];
    for (let i = 0; i < extended.length - 1; i++) {
      addCatenaryWire(extended[i], extended[i + 1], 0.55);
    }
  });

  // Tramo 2: Substation North Outgoing Gantry (x=38.5/42/45.5, y=8.2, z=19.5) -> Transition tower (37.2, 13.4) -> Corridor tower (27.6, 9.65)
  const transPts = [
    new THREE.Vector3(36.2, 7.02, 14.4),
    new THREE.Vector3(37.2, 8.72, 13.4),
    new THREE.Vector3(38.2, 7.02, 12.4),
  ];
  const corridorEndPts = [
    new THREE.Vector3(27.6, 7.02, towerZ + 1.4),
    new THREE.Vector3(27.6, 8.72, towerZ - 1.4),
    new THREE.Vector3(27.6, 7.02, towerZ - 1.4),
  ];
  const subOutGantryPts = [
    new THREE.Vector3(38.5, 8.2, 19.5),
    new THREE.Vector3(42.0, 8.2, 19.5),
    new THREE.Vector3(45.5, 8.2, 19.5),
  ];

  for (let p = 0; p < 3; p++) {
    addCatenaryWire(subOutGantryPts[p], transPts[p], 0.45);
    addCatenaryWire(transPts[p], corridorEndPts[p], 0.5);
  }
  // Shield wire from Substation North Gantry spire -> Transition tower peak -> Corridor tower peak
  addCatenaryWire(new THREE.Vector3(42.0, 10.2, 19.5), new THREE.Vector3(37.2, 11.15, 13.4), 0.3);
  addCatenaryWire(new THREE.Vector3(37.2, 11.15, 13.4), new THREE.Vector3(27.6, 11.15, towerZ), 0.35);

  return hvGroup;
}

interface WindTurbineRig {
  rotorGroup: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  speedRadPerSec: number;
  phase: number;
}

function buildWindTurbine(
  spec: WindTurbineSpec,
  clickableHitMeshes: THREE.Mesh[]
): { group: THREE.Group; rig: WindTurbineRig } {
  const [wx, , wz] = spec.position;
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88, metalness: 0.05 });
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.94, metalness: 0.02 });
  const towerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.36, metalness: 0.25 });
  const nacelleAccentMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4, metalness: 0.35 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.44, metalness: 0.72 });
  const bladeTipMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.1 });
  const txBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.42, metalness: 0.48 });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.2 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });

  // Ground pad + reinforced circular plinth
  const sitePad = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.05, 8.6), gravelMat);
  sitePad.position.y = 0.025;
  sitePad.receiveShadow = true;
  group.add(sitePad);

  const footing = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.52, 12), concreteMat);
  footing.position.y = 0.26;
  footing.receiveShadow = true;
  footing.castShadow = true;
  group.add(footing);

  const flangeRing = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.48, 0.16, 12), darkMetalMat);
  flangeRing.position.y = 0.58;
  group.add(flangeRing);

  // Tapered tubular steel mast (y: 0.6 -> 24.4 m)
  const towerH = spec.hubHeightM - 0.6;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.24, towerH, 12), towerWhiteMat);
  mast.position.y = 0.6 + towerH / 2;
  mast.castShadow = true;
  mast.receiveShadow = true;
  group.add(mast);

  // Structural flange collars & base access door
  [6.8, 13.2, 19.6].forEach((fy, idx) => {
    const t = fy / spec.hubHeightM;
    const r = THREE.MathUtils.lerp(1.24, 0.62, t) + 0.05;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 12), idx === 0 ? nacelleAccentMat : darkMetalMat);
    collar.position.y = fy;
    group.add(collar);
  });

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.7, 0.16), darkMetalMat);
  door.position.set(0, 1.45, -1.16);
  group.add(door);

  // Step-up pad-mounted transformer (690V -> 22.9kV / 60kV) beside turbine base
  const txPad = new THREE.Group();
  txPad.position.set(2.85, 0.05, -2.0);
  const txConcrete = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 1.8), concreteMat);
  txConcrete.position.y = 0.09;
  txPad.add(txConcrete);
  const txBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.35, 1.15), txBlueMat);
  txBody.position.y = 0.85;
  txBody.castShadow = true;
  txPad.add(txBody);
  const txRad = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.95, 0.72), darkMetalMat);
  txRad.position.y = 0.82;
  txPad.add(txRad);
  [-0.4, 0, 0.4].forEach((bx) => {
    const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.48, 8), porcelainMat);
    bushing.position.set(bx, 1.72, 0);
    txPad.add(bushing);
  });
  // Cable conduit from turbine base into step-up transformer
  const baseCable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), darkMetalMat);
  baseCable.rotation.z = Math.PI / 2;
  baseCable.position.set(-1.35, 0.28, 0.35);
  txPad.add(baseCable);
  group.add(txPad);

  // Nacelle (Góndola) at hub height facing -Z (toward neighborhood & substation)
  const nacelleGroup = new THREE.Group();
  nacelleGroup.position.set(0, spec.hubHeightM, 0);

  const yawCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.68, 0.36, 10), darkMetalMat);
  yawCollar.position.y = -0.3;
  nacelleGroup.add(yawCollar);

  const nacelleBody = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.55, 4.1), towerWhiteMat);
  nacelleBody.position.set(0, 0.3, 0.45);
  nacelleBody.castShadow = true;
  nacelleGroup.add(nacelleBody);

  const nacelleStripe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.24, 3.85), nacelleAccentMat);
  nacelleStripe.position.set(0, 0.45, 0.45);
  nacelleGroup.add(nacelleStripe);

  const coolerUnit = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.42, 1.35), darkMetalMat);
  coolerUnit.position.set(0, 1.18, 1.55);
  nacelleGroup.add(coolerUnit);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), beaconMat);
  beacon.position.set(0, 1.52, 1.9);
  nacelleGroup.add(beacon);

  // Rotating 3-blade rotor assembly (pivots around Z axis)
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 0.3, -1.75);

  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.74, 1.65, 12), towerWhiteMat);
  noseCone.rotation.x = -Math.PI / 2;
  noseCone.position.z = -0.65;
  noseCone.castShadow = true;
  rotorGroup.add(noseCone);

  const bladeLen = spec.rotorDiameterM / 2;
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.18, 0);
  bladeShape.lineTo(0.24, 0);
  bladeShape.lineTo(0.32, bladeLen * 0.26);
  bladeShape.lineTo(0.11, bladeLen * 0.86);
  bladeShape.lineTo(-0.08, bladeLen * 0.86);
  bladeShape.lineTo(-0.16, bladeLen * 0.26);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  bladeGeo.translate(0, 0, -0.05);

  const tipShape = new THREE.Shape();
  tipShape.moveTo(-0.08, bladeLen * 0.86);
  tipShape.lineTo(0.11, bladeLen * 0.86);
  tipShape.lineTo(0.04, bladeLen);
  tipShape.lineTo(-0.04, bladeLen);
  tipShape.closePath();
  const tipGeo = new THREE.ExtrudeGeometry(tipShape, { depth: 0.08, bevelEnabled: false });
  tipGeo.translate(0, 0, -0.04);

  for (let b = 0; b < 3; b++) {
    const bladeWrap = new THREE.Group();
    bladeWrap.rotation.z = (b * Math.PI * 2) / 3;

    const rootHub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.6, 8), darkMetalMat);
    rootHub.position.y = 0.45;
    bladeWrap.add(rootHub);

    const bladeMesh = new THREE.Mesh(bladeGeo, towerWhiteMat);
    bladeMesh.rotation.y = 0.22; // aerodynamic pitch angle
    bladeMesh.castShadow = true;
    bladeWrap.add(bladeMesh);

    const tipMesh = new THREE.Mesh(tipGeo, bladeTipMat);
    tipMesh.rotation.y = 0.22;
    bladeWrap.add(tipMesh);

    rotorGroup.add(bladeWrap);
  }

  nacelleGroup.add(rotorGroup);
  group.add(nacelleGroup);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.8, spec.hubHeightM + 4, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, (spec.hubHeightM + 4) / 2, 0);
  hitMesh.userData.equipmentType = spec.id;
  group.add(hitMesh);
  clickableHitMeshes.push(hitMesh);

  return {
    group,
    rig: {
      rotorGroup,
      beaconMat,
      speedRadPerSec: spec.id === 'wind-turbine-1' ? 1.15 : 1.08,
      phase: spec.id === 'wind-turbine-1' ? 0 : 1.1,
    },
  };
}

interface SubstationFloodRig {
  spot: THREE.SpotLight;
  lensMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  baseIntensity: number;
}

function buildElectricalSubstation(
  gravelTex: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture },
  wireMeshTex: THREE.CanvasTexture,
  clickableHitMeshes: THREE.Mesh[],
  isSoftwareGl: boolean
): { group: THREE.Group; floodRigs: SubstationFloodRig[] } {
  const subGroup = new THREE.Group();
  const { xMin, xMax, zMin, zMax } = SUBSTATION_SPEC.bounds; // 28..56, 16.5..45.5
  const cx = (xMin + xMax) / 2; // 42.0
  const cz = (zMin + zMax) / 2; // 31.0
  const w = xMax - xMin; // 28.0
  const d = zMax - zMin; // 29.0

  const gravelMat = new THREE.MeshStandardMaterial({
    map: gravelTex.map,
    bumpMap: gravelTex.bump,
    bumpScale: 0.035,
    roughness: 0.94,
    metalness: 0.02,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.86, metalness: 0.04 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.36, metalness: 0.78 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.76 });
  const transformerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.44, metalness: 0.55 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.85 });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.22 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
  const fenceMeshMat = new THREE.MeshStandardMaterial({
    map: wireMeshTex,
    transparent: true,
    alphaTest: 0.2,
    roughness: 0.45,
    metalness: 0.6,
    side: THREE.DoubleSide,
  });

  // Crushed gravel switchyard apron + concrete perimeter curb
  const basePad = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.06, d + 0.6), concreteMat);
  basePad.position.set(cx, 0.03, cz);
  basePad.receiveShadow = true;
  subGroup.add(basePad);

  const gravelBed = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.5, d - 0.5), gravelMat);
  gravelBed.rotation.x = -Math.PI / 2;
  gravelBed.position.set(cx, 0.065, cz);
  gravelBed.receiveShadow = true;
  subGroup.add(gravelBed);

  // Concrete cable trench connecting Control House -> Bays -> Transformer
  const trenchMain = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 21.0), concreteMat);
  trenchMain.position.set(37.2, 0.075, 31.0);
  trenchMain.receiveShadow = true;
  subGroup.add(trenchMain);

  const trenchCross = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.03, 0.9), concreteMat);
  trenchCross.position.set(40.5, 0.075, 31.0);
  trenchCross.receiveShadow = true;
  subGroup.add(trenchCross);

  // Perimeter security fence (open 4.8m vehicular gate on West side: x=28, z=28.6..33.4)
  const addFence = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const ry = -Math.atan2(dz, dx);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.26, 0.24), concreteMat);
    curb.position.set(mx, 0.16, mz);
    curb.rotation.y = ry;
    subGroup.add(curb);

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.15), fenceMeshMat);
    mesh.position.set(mx, 1.34, mz);
    mesh.rotation.y = ry;
    subGroup.add(mesh);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.07), steelMat);
    rail.position.set(mx, 2.42, mz);
    rail.rotation.y = ry;
    subGroup.add(rail);

    const count = Math.max(2, Math.round(len / 3.2));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.55, 8), darkSteelMat);
      post.position.set(x1 + dx * t, 1.3, z1 + dz * t);
      post.castShadow = true;
      subGroup.add(post);
    }
  };

  addFence(xMin, zMin, xMax, zMin); // North
  addFence(xMin, zMax, xMax, zMax); // South
  addFence(xMax, zMin, xMax, zMax); // East
  addFence(xMin, zMin, xMin, 28.6); // West North
  addFence(xMin, 33.4, xMin, zMax); // West South

  // Open gate posts & folded gate leaves (collision-free entry)
  [28.6, 33.4].forEach((gz) => {
    const gPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.75, 10), darkSteelMat);
    gPost.position.set(xMin, 1.4, gz);
    subGroup.add(gPost);

    const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 0.08), steelMat);
    gateLeaf.position.set(xMin + 1.1, 1.15, gz < 31 ? gz - 0.18 : gz + 0.18);
    subGroup.add(gateLeaf);
  });

  // High-Voltage Steel Gantries (Pórticos): South Incoming (z=42.5) & North Outgoing (z=19.5)
  const buildGantry = (gz: number) => {
    const gGroup = new THREE.Group();
    gGroup.position.set(42.0, 0, gz);

    [-6.5, 0, 6.5].forEach((colX) => {
      const colFoot = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.3, 0.85), concreteMat);
      colFoot.position.set(colX, 0.15, 0);
      gGroup.add(colFoot);

      const towerCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 8.8, 0.42), steelMat);
      towerCol.position.set(colX, 4.55, 0);
      towerCol.castShadow = true;
      gGroup.add(towerCol);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.35, 4), steelMat);
      spire.position.set(colX, 9.6, 0);
      gGroup.add(spire);
    });

    // Horizontal truss girder at y = 8.6m
    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.48, 0.45), steelMat);
    upperBeam.position.set(0, 8.6, 0);
    upperBeam.castShadow = true;
    gGroup.add(upperBeam);

    // 3 Phase insulator strings at x = -3.5, 0, +3.5 (world x = 38.5, 42.0, 45.5)
    [-3.5, 0, 3.5].forEach((px) => {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.65, 8), porcelainMat);
      ins.position.set(px, 8.2, 0);
      gGroup.add(ins);
    });

    subGroup.add(gGroup);
  };

  buildGantry(42.5); // South Incoming Gantry
  buildGantry(19.5); // North Outgoing Gantry

  // Rigid Busbars (Barras Colectoras R-S-T) supported on porcelain post insulators
  const phaseXs = [38.5, 42.0, 45.5];
  [35.2, 26.8].forEach((bz) => {
    const busBridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.18, 0.22), steelMat);
    busBridgeBeam.position.set(42.0, 3.4, bz);
    subGroup.add(busBridgeBeam);

    [38.0, 46.0].forEach((legX) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 0.22), steelMat);
      leg.position.set(legX, 1.75, bz);
      subGroup.add(leg);
    });

    phaseXs.forEach((px) => {
      const postIns = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.82, 8), porcelainMat);
      postIns.position.set(px, 3.9, bz);
      subGroup.add(postIns);
    });
  });

  // Rigid horizontal aluminum busbars linking phase bays
  phaseXs.forEach((px) => {
    const barSouth = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 5.2, 8), copperMat);
    barSouth.rotation.x = Math.PI / 2;
    barSouth.position.set(px, 4.35, 37.8);
    subGroup.add(barSouth);

    const barNorth = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 5.2, 8), copperMat);
    barNorth.rotation.x = Math.PI / 2;
    barNorth.position.set(px, 4.35, 24.2);
    subGroup.add(barNorth);
  });

  // Grand 3-Phase Power Transformer (10 / 12.5 MVA) at (42.0, 0, 31.0)
  const txGroup = new THREE.Group();
  txGroup.position.set(42.0, 0.06, 31.0);

  const txPad = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 4.6), concreteMat);
  txPad.position.y = 0.11;
  txPad.receiveShadow = true;
  txGroup.add(txPad);

  const mainTank = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 2.4), transformerMat);
  mainTank.position.y = 1.62;
  mainTank.castShadow = true;
  mainTank.receiveShadow = true;
  txGroup.add(mainTank);

  const tankLid = new THREE.Mesh(new THREE.BoxGeometry(4.36, 0.14, 2.56), darkSteelMat);
  tankLid.position.y = 3.08;
  txGroup.add(tankLid);

  // Cooling Radiator Fin Banks on East & West sides
  [-2.65, 2.65].forEach((rx) => {
    for (let f = -3; f <= 3; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.09), steelMat);
      fin.position.set(rx, 1.65, f * 0.28);
      fin.castShadow = true;
      txGroup.add(fin);
    }
    const manifoldTop = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.0, 8), darkSteelMat);
    manifoldTop.rotation.x = Math.PI / 2;
    manifoldTop.position.set(rx, 2.55, 0);
    txGroup.add(manifoldTop);
  });

  // Overhead Cylindrical Conservator Tank (Tanque Conservador)
  const conservator = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 2.8, 14), transformerMat);
  conservator.rotation.z = Math.PI / 2;
  conservator.position.set(-0.6, 3.85, 0.45);
  conservator.castShadow = true;
  txGroup.add(conservator);

  [-1.3, 0.1].forEach((bx) => {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), darkSteelMat);
    bracket.position.set(bx, 3.45, 0.45);
    txGroup.add(bracket);
  });

  // 3 HV Bushings (South side) + 3 MV Bushings (North side)
  [-1.3, 0, 1.3].forEach((bx) => {
    const hvBush = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.15, 10), porcelainMat);
    hvBush.position.set(bx, 3.65, 0.85);
    hvBush.rotation.x = 0.18;
    txGroup.add(hvBush);

    const mvBush = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.88, 10), porcelainMat);
    mvBush.position.set(bx, 3.5, -0.85);
    mvBush.rotation.x = -0.15;
    txGroup.add(mvBush);
  });

  subGroup.add(txGroup);

  // SF6 Circuit Breakers, Blade Disconnectors & ZnO Surge Arresters (South & North bays)
  const buildSwitchgearBay = (bayZ: number, dirSign: number) => {
    phaseXs.forEach((px) => {
      // SF6 Power Breaker pole
      const brBase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.45, 0.65), steelMat);
      brBase.position.set(px, 0.78, bayZ);
      brBase.castShadow = true;
      subGroup.add(brBase);

      const brCol = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.65, 10), porcelainMat);
      brCol.position.set(px, 2.32, bayZ);
      subGroup.add(brCol);

      const brHead = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.95, 10), darkSteelMat);
      brHead.rotation.x = Math.PI / 2;
      brHead.position.set(px, 3.22, bayZ);
      subGroup.add(brHead);

      // Tripolar Disconnector + Surge Arrester outward toward gantry
      const discZ = bayZ + dirSign * 2.2;
      const discPed = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.65, 0.45), steelMat);
      discPed.position.set(px, 0.88, discZ);
      subGroup.add(discPed);

      const discInsA = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 1.15, 8), porcelainMat);
      discInsA.position.set(px, 2.28, discZ - 0.32);
      subGroup.add(discInsA);

      const discInsB = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 1.15, 8), porcelainMat);
      discInsB.position.set(px, 2.28, discZ + 0.32);
      subGroup.add(discInsB);

      const knifeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.72), copperMat);
      knifeBlade.position.set(px, 2.88, discZ);
      subGroup.add(knifeBlade);

      // ZnO Surge Arrester (Pararrayos)
      const arrZ = bayZ + dirSign * 3.8;
      const arrPed = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.5, 0.36), steelMat);
      arrPed.position.set(px, 0.8, arrZ);
      subGroup.add(arrPed);
      const arrCol = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.3, 8), porcelainMat);
      arrCol.position.set(px, 2.2, arrZ);
      subGroup.add(arrCol);
    });
  };

  buildSwitchgearBay(36.8, 1);  // South Incoming Bay (SF6 + Disconnectors + Arresters)
  buildSwitchgearBay(25.2, -1); // North Outgoing Bay (SF6 + Disconnectors + Arresters)

  // Overhead jumper conductors inside substation linking Gantries <-> Bays <-> Transformer
  const addSubWire = (p1: THREE.Vector3, p2: THREE.Vector3, sag = 0.25) => {
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
    subGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.018, 4, false), wireMat));
  };

  phaseXs.forEach((px, idx) => {
    const txOff = (idx - 1) * 1.3 + 42.0;
    // South Gantry -> South Disconnector -> SF6 -> Transformer HV
    addSubWire(new THREE.Vector3(px, 8.0, 42.5), new THREE.Vector3(px, 2.9, 40.6), 0.35);
    addSubWire(new THREE.Vector3(px, 2.9, 39.0), new THREE.Vector3(px, 3.25, 36.8), 0.12);
    addSubWire(new THREE.Vector3(px, 4.35, 35.2), new THREE.Vector3(txOff, 4.22, 31.95), 0.22);
    // Transformer MV -> North SF6 -> North Disconnector -> North Gantry
    addSubWire(new THREE.Vector3(txOff, 3.95, 30.08), new THREE.Vector3(px, 4.35, 26.8), 0.2);
    addSubWire(new THREE.Vector3(px, 3.25, 25.2), new THREE.Vector3(px, 2.9, 23.0), 0.12);
    addSubWire(new THREE.Vector3(px, 2.9, 21.4), new THREE.Vector3(px, 8.0, 19.5), 0.35);
  });

  // Control & SCADA House (Sala de Control y Medición) at NW corner (x: 30.8..35.8, z: 20.2..25.6)
  const ctrlGroup = new THREE.Group();
  ctrlGroup.position.set(33.3, 0.06, 22.9);

  const ctrlSlab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 5.6), concreteMat);
  ctrlSlab.position.y = 0.07;
  ctrlSlab.receiveShadow = true;
  ctrlGroup.add(ctrlSlab);

  const ctrlWallMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.78,
    metalness: 0.06,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const cwBack = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.0, 0.14), ctrlWallMat);
  cwBack.position.set(0, 1.64, -2.6);
  ctrlGroup.add(cwBack);
  const cwLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.0, 5.2), ctrlWallMat);
  cwLeft.position.set(-2.45, 1.64, 0);
  ctrlGroup.add(cwLeft);
  const cwRight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.0, 5.2), ctrlWallMat);
  cwRight.position.set(2.45, 1.64, 0);
  ctrlGroup.add(cwRight);
  const cwFrontL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.0, 0.14), ctrlWallMat);
  cwFrontL.position.set(-1.6, 1.64, 2.6);
  ctrlGroup.add(cwFrontL);
  const cwFrontR = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.0, 0.14), ctrlWallMat);
  cwFrontR.position.set(1.6, 1.64, 2.6);
  ctrlGroup.add(cwFrontR);

  const ctrlRoof = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 5.8), ctrlWallMat);
  ctrlRoof.position.y = 3.2;
  ctrlGroup.add(ctrlRoof);

  // SCADA Protection Cabinets & Battery Rack inside Control House
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 });
  const scadaLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 1.4,
  });
  [-1.5, -0.5, 0.5, 1.5].forEach((rx) => {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.65), cabinetMat);
    rack.position.set(rx, 1.2, -1.8);
    rack.castShadow = true;
    ctrlGroup.add(rack);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.25), scadaLedMat);
    screen.position.set(rx, 1.55, -1.46);
    ctrlGroup.add(screen);
  });

  subGroup.add(ctrlGroup);

  // Exclusive Internal Substation High-Mast Industrial LED Floodlights (4 inside perimeter ONLY)
  const floodRigs: SubstationFloodRig[] = [];
  const floodCorners: [number, number][] = [
    [xMin + 1.8, zMin + 1.8],
    [xMax - 1.8, zMin + 1.8],
    [xMin + 1.8, zMax - 1.8],
    [xMax - 1.8, zMax - 1.8],
  ];

  floodCorners.forEach(([fx, fz]) => {
    const mastGroup = new THREE.Group();
    mastGroup.position.set(fx, 0, fz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.36, 10), concreteMat);
    base.position.y = 0.18;
    mastGroup.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 9.0, 10), darkSteelMat);
    pole.position.y = 4.68;
    pole.castShadow = true;
    mastGroup.add(pole);

    const headMount = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.25), steelMat);
    headMount.position.set(0, 9.18, 0);
    headMount.lookAt(cx - fx, 9.18, cz - fz);
    mastGroup.add(headMount);

    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xe0f2fe),
      emissiveIntensity: 2.4,
      roughness: 0.2,
    });
    const floodFace = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.32, 0.14), lensMat);
    floodFace.position.set(0, 9.05, 0);
    floodFace.lookAt(cx - fx, 0, cz - fz);
    mastGroup.add(floodFace);

    subGroup.add(mastGroup);

    const spot = new THREE.SpotLight(
      new THREE.Color(0xf0f9ff),
      isSoftwareGl ? 62 : 68,
      36,
      Math.PI / 2.6,
      0.55,
      1.35
    );
    spot.position.set(fx, 9.0, fz);
    spot.target.position.set(cx, 0.5, cz);
    subGroup.add(spot);
    subGroup.add(spot.target);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const haloMesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), haloMat);
    haloMesh.position.set(fx, 9.05, fz);
    subGroup.add(haloMesh);

    floodRigs.push({
      spot,
      lensMat,
      haloMesh,
      haloMat,
      baseIntensity: 68,
    });
  });

  // Simplified collision-free hitboxes for Power Transformer, Control Room, Gantries/Switchgear, and Substation Yard
  const subHitConfigs: { pos: [number, number, number]; size: [number, number, number] }[] = [
    { pos: [cx, 2.2, cz], size: [6.4, 4.4, 4.4] },          // Power Transformer
    { pos: [33.3, 1.7, 22.9], size: [5.4, 3.4, 5.8] },      // Control & SCADA Room
    { pos: [cx, 4.5, 40.5], size: [14.0, 9.0, 5.0] },       // South HV Gantry & Switchgear Bay
    { pos: [cx, 4.5, 21.5], size: [14.0, 9.0, 5.0] },       // North HV Gantry & Switchgear Bay
    { pos: [cx, 0.45, cz], size: [w - 0.6, 0.9, d - 0.6] }, // Switchyard footprint
  ];
  subHitConfigs.forEach(({ pos, size }) => {
    const hMesh = new THREE.Mesh(
      new THREE.BoxGeometry(size[0], size[1], size[2]),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hMesh.position.set(pos[0], pos[1], pos[2]);
    hMesh.userData.equipmentType = 'substation';
    subGroup.add(hMesh);
    clickableHitMeshes.push(hMesh);
  });

  return { group: subGroup, floodRigs };
}

function buildWindToSubstationLines(): THREE.Group {
  const lineGroup = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6, metalness: 0.55 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.05 });
  const insMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.2 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });

  // Intermediate collector & transmission poles carrying power from AE-01 & AE-02 to Substation South Gantry (z=42.5)
  const lineTowers: { x: number; z: number; yaw: number }[] = [
    { x: -8.2, z: 49.5, yaw: 0.4 },
    { x: 13.8, z: 49.5, yaw: 0.35 },
    { x: 27.4, z: 47.6, yaw: 0.25 },
    { x: 37.5, z: 46.8, yaw: 0.45 },
  ];

  lineTowers.forEach(({ x, z, yaw }) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(x, 0, z);
    pGroup.rotation.y = yaw;

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.36, 10), padMat);
    foot.position.y = 0.18;
    pGroup.add(foot);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 9.2, 10), poleMat);
    pole.position.y = 4.6;
    pole.castShadow = true;
    pGroup.add(pole);

    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 0.16), poleMat);
    crossArm.position.set(0, 8.75, 0);
    pGroup.add(crossArm);

    [-1.5, 0, 1.5].forEach((ix) => {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.45, 8), insMat);
      ins.position.set(ix, 9.02, 0);
      pGroup.add(ins);
    });

    lineGroup.add(pGroup);
  });

  const addLineSpan = (p1: THREE.Vector3, p2: THREE.Vector3, sag = 0.5) => {
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
    lineGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.02, 4, false), wireMat));
  };

  // Tramo 1A: Wind Turbine AE-01 step-up Tx (-8.15, 1.95, 54.0) -> Pole (-8.2, 9.2, 49.5) -> Pole (13.8, 9.2, 49.5)
  [-0.4, 0, 0.4].forEach((bx, i) => {
    const offX = (i - 1) * 1.45;
    addLineSpan(new THREE.Vector3(-8.15 + bx, 1.95, 54.0), new THREE.Vector3(-8.2 + offX, 9.22, 49.5), 0.3);
    addLineSpan(new THREE.Vector3(-8.2 + offX, 9.22, 49.5), new THREE.Vector3(13.8 + offX, 9.22, 49.5), 0.65);
  });

  // Tramo 1B: Wind Turbine AE-02 step-up Tx (13.85, 1.95, 54.0) -> Pole (13.8, 9.2, 49.5) -> Pole (27.4, 47.6) -> Pole (37.5, 46.8) -> Substation South Gantry (z=42.5)
  const subGantryXs = [38.5, 42.0, 45.5];
  [-0.4, 0, 0.4].forEach((bx, i) => {
    const offX = (i - 1) * 1.45;
    addLineSpan(new THREE.Vector3(13.85 + bx, 1.95, 54.0), new THREE.Vector3(13.8 + offX, 9.22, 49.5), 0.3);
    addLineSpan(new THREE.Vector3(13.8 + offX, 9.22, 49.5), new THREE.Vector3(27.4 + offX, 9.22, 47.6), 0.45);
    addLineSpan(new THREE.Vector3(27.4 + offX, 9.22, 47.6), new THREE.Vector3(37.5 + offX * 0.9, 9.22, 46.8), 0.42);
    addLineSpan(new THREE.Vector3(37.5 + offX * 0.9, 9.22, 46.8), new THREE.Vector3(subGantryXs[i], 8.2, 42.5), 0.32);
  });

  return lineGroup;
}

const _lionPos = new THREE.Vector3();
const _lionTan = new THREE.Vector3();

interface LionRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  legFL: THREE.Group;
  legFR: THREE.Group;
  legBL: THREE.Group;
  legBR: THREE.Group;
  tailGroup: THREE.Group;
  roadCurve: THREE.CatmullRomCurve3;
  curveLength: number;
  u: number;
  dir: 1 | -1; // +1 forward along roadCurve, -1 return along roadCurve
  yaw: number;
  phase: number;
}

function buildAnimatedLion(): LionRig {
  const group = new THREE.Group();

  const roadCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-17.4, 0.03, 5.8),
      new THREE.Vector3(-10.0, 0.03, 5.8),
      new THREE.Vector3(0.0, 0.03, 5.8),
      new THREE.Vector3(10.0, 0.03, 5.8),
      new THREE.Vector3(16.5, 0.03, 5.8),
      new THREE.Vector3(19.8, 0.03, 5.8),
      new THREE.Vector3(21.2, 0.03, 6.08),
      new THREE.Vector3(22.35, 0.03, 6.85),
      new THREE.Vector3(23.12, 0.03, 8.0),
      new THREE.Vector3(23.4, 0.03, 9.4),
      new THREE.Vector3(23.4, 0.03, 18.0),
      new THREE.Vector3(23.4, 0.03, 27.0),
      new THREE.Vector3(24.2, 0.03, 31.0),
      new THREE.Vector3(23.4, 0.03, 35.5),
      new THREE.Vector3(23.4, 0.03, 46.5),
      new THREE.Vector3(23.4, 0.03, 56.5),
      new THREE.Vector3(23.6, 0.03, 59.6),
      new THREE.Vector3(24.5, 0.03, 61.1),
      new THREE.Vector3(25.8, 0.03, 61.5),
    ],
    false,
    'centripetal',
    0.5
  );
  const curveLength = roadCurve.getLength();
  const initialU = 0.09;
  roadCurve.getPointAt(initialU, _lionPos);
  roadCurve.getTangentAt(initialU, _lionTan);
  const initialYaw = Math.atan2(-_lionTan.z, _lionTan.x);
  group.position.copy(_lionPos);
  group.rotation.y = initialYaw;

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
    roadCurve,
    curveLength,
    u: initialU,
    dir: 1,
    yaw: initialYaw,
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
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 12), tableWood);
    top.position.y = 0.74;
    top.receiveShadow = true;
    g.add(top);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.72, 10), legMetal);
    pedestal.position.y = 0.36;
    g.add(pedestal);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.04, 12), legMetal);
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
  evChargingOn = true,
  showLuxHeatmap = false,
  fluidMode = false,
  selectedLuminaireId,
  selectedEquipment,
  selectedBuildingId,
  onSelectLuminaire,
  onSelectEquipment,
  onSelectBuilding,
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
  const evChargingOnRef = useRef<boolean>(evChargingOn);
  const showLuxHeatmapRef = useRef<boolean>(showLuxHeatmap);
  const fluidModeRef = useRef<boolean>(fluidMode);
  const selectedIdRef = useRef<string | null>(selectedLuminaireId);
  const selectedEquipmentRef = useRef<EquipmentType | null>(selectedEquipment);
  const selectedBuildingIdRef = useRef<string | null>(selectedBuildingId);
  const onSelectRef = useRef(onSelectLuminaire);
  const onSelectEquipmentRef = useRef(onSelectEquipment);
  const onSelectBuildingRef = useRef(onSelectBuilding);

  cameraModeRef.current = cameraMode;
  timeOfDayRef.current = timeOfDay;
  luminaireStatesRef.current = luminaireStates;
  generatorOnRef.current = generatorOn;
  evChargingOnRef.current = evChargingOn;
  showLuxHeatmapRef.current = showLuxHeatmap;
  fluidModeRef.current = fluidMode;
  selectedIdRef.current = selectedLuminaireId;
  selectedEquipmentRef.current = selectedEquipment;
  selectedBuildingIdRef.current = selectedBuildingId;
  onSelectRef.current = onSelectLuminaire;
  onSelectEquipmentRef.current = onSelectEquipment;
  onSelectBuildingRef.current = onSelectBuilding;

  const sceneBridgeRef = useRef<{
    applyCameraMode: (mode: WorldCameraMode) => void;
    focusLuminaire: (id: string) => void;
    resetCamera: () => void;
    applyFluidMode: (fluid: boolean) => void;
  } | null>(null);

  useEffect(() => {
    sceneBridgeRef.current?.applyCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    sceneBridgeRef.current?.applyFluidMode(fluidMode);
  }, [fluidMode]);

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

    const initialFluid = fluidModeRef.current || isSoftwareGl;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(initialFluid ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !initialFluid;
    renderer.shadowMap.autoUpdate = !initialFluid;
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
    scene.fog = new THREE.FogExp2(0x8ec5ea, 0.0058);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 340);
    camera.position.set(0, 14, 18);

    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enableDamping = !initialFluid;
    orbitControls.dampingFactor = 0.07;
    orbitControls.minDistance = 4;
    orbitControls.maxDistance = 128;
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
    sunLight.position.set(22, 32, 20);
    sunLight.castShadow = !initialFluid;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 145;
    sunLight.shadow.camera.left = -36;
    sunLight.shadow.camera.right = 62;
    sunLight.shadow.camera.top = 38;
    sunLight.shadow.camera.bottom = -54;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    sunLight.target.position.set(14, 0, 22);
    scene.add(sunLight);
    scene.add(sunLight.target);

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
    grass.map.repeat.set(28, 28);
    grass.bump.repeat.set(28, 28);
    const sidewalk = createSidewalkTextures(maxAniso);
    const beddingTex = createPoultryBeddingTextures(maxAniso);
    const wireMeshTex = createWireMeshTexture(maxAniso);
    const gravelTex = createGravelTextures(maxAniso);
    const turfTex = createSyntheticPitchTextures(maxAniso);

    // Ground (expanded around neighborhood, wind park, road curve & substation)
    const groundMat = new THREE.MeshStandardMaterial({
      map: grass.map,
      bumpMap: grass.bump,
      bumpScale: 0.02,
      roughness: 0.94,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(280, 280), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(16, 0, 24);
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

    // Asphalt Road + Lateral Curve Extension toward Substation SE-01
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: asphalt.map,
      bumpMap: asphalt.bump,
      bumpScale: 0.022,
      roughness: 0.84,
      metalness: 0.04,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(39, 5.6), asphaltMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0.5, 0.025, 5.8);
    road.receiveShadow = true;
    scene.add(road);

    // Quarter-circle bend centered at (19.8, 0.025, 9.4) connecting East end (z=5.8) to Southbound avenue (x=23.4)
    const bendGeo = new THREE.RingGeometry(0.8, 6.4, 18, 1, 0, Math.PI / 2);
    const bendRoad = new THREE.Mesh(bendGeo, asphaltMat);
    bendRoad.rotation.x = -Math.PI / 2;
    bendRoad.position.set(19.8, 0.026, 9.4);
    bendRoad.receiveShadow = true;
    scene.add(bendRoad);

    // Southbound asphalt avenue extending past Substation SE-01 to Synthetic Football Pitch (x: 20.6..26.2, z: 9.4..64.3)
    const southRoad = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 55.0), asphaltMat);
    southRoad.rotation.x = -Math.PI / 2;
    southRoad.position.set(23.4, 0.025, 36.9);
    southRoad.receiveShadow = true;
    scene.add(southRoad);

    // Vehicular access spur into Substation gate (x: 26.2..28.4, z: 28.6..33.4)
    const gateSpur = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.8), asphaltMat);
    gateSpur.rotation.x = -Math.PI / 2;
    gateSpur.position.set(27.3, 0.027, 31.0);
    gateSpur.receiveShadow = true;
    scene.add(gateSpur);

    // Vehicular & pedestrian access spur into Synthetic Football Pitch West gate (x: 26.2..27.6, z: 58.7..64.3)
    const pitchSpur = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5.6), asphaltMat);
    pitchSpur.rotation.x = -Math.PI / 2;
    pitchSpur.position.set(26.8, 0.027, 61.5);
    pitchSpur.receiveShadow = true;
    scene.add(pitchSpur);

    const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72, metalness: 0.0 });
    for (let dx = -15; dx <= 18.8; dx += 2.6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.12), yellowLineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(dx, 0.032, 5.8);
      scene.add(dash);
    }
    // Curve centerline dashes
    for (let a = 0.22; a <= 1.35; a += 0.36) {
      const cDash = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.12), yellowLineMat);
      cDash.rotation.x = -Math.PI / 2;
      cDash.rotation.z = a - Math.PI / 2;
      cDash.position.set(19.8 + Math.cos(a) * 3.6, 0.033, 9.4 - Math.sin(a) * 3.6);
      scene.add(cDash);
    }
    // Southbound centerline dashes extending all the way to the Synthetic Pitch entrance
    for (let dz = 10.6; dz <= 61.2; dz += 2.6) {
      const sDash = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.3), yellowLineMat);
      sDash.rotation.x = -Math.PI / 2;
      sDash.position.set(23.4, 0.032, dz);
      scene.add(sDash);
    }
    // Turn dash into Synthetic Pitch entrance
    const pitchTurnDash = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.12), yellowLineMat);
    pitchTurnDash.rotation.x = -Math.PI / 2;
    pitchTurnDash.position.set(25.6, 0.033, 61.5);
    scene.add(pitchTurnDash);
    const whitePaintMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68, metalness: 0.0 });
    for (let dz = 3.5; dz <= 8.1; dz += 0.65) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), whitePaintMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(-4.1, 0.032, dz);
      scene.add(stripe);
    }
    // Substation entry threshold line
    const gateStopLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 4.4), whitePaintMat);
    gateStopLine.rotation.x = -Math.PI / 2;
    gateStopLine.position.set(27.6, 0.033, 31.0);
    scene.add(gateStopLine);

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

    // Dedicated pathway & Gran Corral / Galpón Avícola behind Calamina House
    const poultryBarn = buildPathwayAndPoultryBarn(beddingTex, calaminaTex, wireMeshTex, sidewalkMat);
    scene.add(poultryBarn);

    // Static 3D Guard Dog beside Leyder's entrance door
    scene.add(buildGuardDog(0.58, 10.95));

    // Trees & Shrubs (keep Leyder yard, pathway, and corral unobstructed)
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
      [-12.2, 11.4, 0.95],
      [-7.2, 12.6, 1.02],
      [11.4, 11.2, 0.92],
      [-13.0, 24.5, 1.08],
      [13.0, 25.5, 1.05],
      [-13.2, 36.5, 1.12],
      [13.2, 37.5, 1.1],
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

    // Monumental 2-Line 3D Background Sign: "Colaboraciones Mejía" / "Leyder"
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
    const buildingHitMeshes: THREE.Mesh[] = [];

    // Clickable hitboxes for all 5 buildings (tested only if no luminaire/equipment was clicked first)
    BUILDINGS.forEach((b) => {
      const cx = (b.bounds.xMin + b.bounds.xMax) / 2;
      const cz = (b.bounds.zMin + b.bounds.zMax) / 2;
      const h = b.ridgeHeightM ?? b.wallHeightM;
      const bHit = new THREE.Mesh(
        new THREE.BoxGeometry(b.widthM, h, b.lengthM),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      bHit.position.set(cx, h / 2, cz);
      bHit.userData.buildingId = b.id;
      scene.add(bHit);
      buildingHitMeshes.push(bHit);
    });

    // Grupo Electrógeno GE-01 beside Casa de Leyder + HV Lattice Towers + Animated Lion
    const generatorUnit = buildGeneratorUnit(3.8, 13.4);
    scene.add(generatorUnit.group);
    clickableHitMeshes.push(generatorUnit.hitMesh);

    const hvCorridor = buildHighVoltageCorridor(clickableHitMeshes);
    scene.add(hvCorridor);

    // Wind Park (2 Giant Wind Turbines behind Galpón Avícola) + Open-Air Power Substation SE-01 + Overhead Interconnection
    const windTurbineRigs: WindTurbineRig[] = [];
    WIND_TURBINES.forEach((wtSpec) => {
      const wt = buildWindTurbine(wtSpec, clickableHitMeshes);
      scene.add(wt.group);
      windTurbineRigs.push(wt.rig);
    });

    const substationObj = buildElectricalSubstation(
      gravelTex,
      wireMeshTex,
      clickableHitMeshes,
      isSoftwareGl
    );
    scene.add(substationObj.group);
    scene.add(buildWindToSubstationLines());

    // Synthetic Football Pitch + 2 Animated Passing Players + EV Supercharger Station + Real-Time Photometric Lux Heatmap
    const pitchObj = buildSyntheticFootballPitch(turfTex, wireMeshTex, clickableHitMeshes);
    scene.add(pitchObj.group);

    const evStation = buildEvChargingStation({
      asphaltMat,
      sidewalkMat,
      curbMat,
      yellowLineMat,
      maxAniso,
      clickableHitMeshes,
    });
    scene.add(evStation.group);

    const luxHeatmap = createPhotometricLuxHeatmap();
    scene.add(luxHeatmap.mesh);

    const lionRig = buildAnimatedLion();
    scene.add(lionRig.group);

    const selectionRingGeo = new THREE.RingGeometry(0.32, 0.42, 20);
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

    // Building footprint perimeter highlight (1x1x1 base scaled dynamically)
    const buildingHighlightMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const buildingHighlightMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), buildingHighlightMat);
    buildingHighlightMesh.rotation.x = -Math.PI / 2;
    buildingHighlightMesh.visible = false;
    scene.add(buildingHighlightMesh);

    // Modo Fluido: 5 Zonal Lights + shared radial glow pool texture (replacing 35 active Point/SpotLights)
    const lightPoolTex = createLightPoolTexture();
    const sharedPoolGeo = new THREE.PlaneGeometry(1, 1);

    const zoneLights = {
      houses: new THREE.PointLight(0xfff1d6, 0, 28, 1.25),
      leyderGalpon: new THREE.PointLight(0xffcf87, 0, 36, 1.25),
      streetEv: new THREE.PointLight(0xeef6ff, 0, 44, 1.2),
      substation: new THREE.PointLight(0xe0f2fe, 0, 38, 1.2),
      cancha: new THREE.PointLight(0xf0f9ff, 0, 34, 1.2),
    };
    zoneLights.houses.position.set(0, 4.2, -2.5);
    zoneLights.leyderGalpon.position.set(0, 5.2, 24.5);
    zoneLights.streetEv.position.set(10, 8.0, -2.0);
    zoneLights.substation.position.set(42, 11.5, 31.0);
    zoneLights.cancha.position.set(41.5, 11.0, 61.5);
    scene.add(
      zoneLights.houses,
      zoneLights.leyderGalpon,
      zoneLights.streetEv,
      zoneLights.substation,
      zoneLights.cancha
    );

    const substationPoolMat = new THREE.MeshBasicMaterial({
      map: lightPoolTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const substationPoolMesh = new THREE.Mesh(sharedPoolGeo, substationPoolMat);
    substationPoolMesh.rotation.x = -Math.PI / 2;
    substationPoolMesh.position.set(42.0, 0.09, 31.0);
    substationPoolMesh.scale.set(24, 24, 1);
    substationPoolMesh.visible = false;
    scene.add(substationPoolMesh);

    const createFloorPool = (
      px: number,
      py: number,
      pz: number,
      diameter: number,
      colorHex: string
    ) => {
      const poolMaterial = new THREE.MeshBasicMaterial({
        map: lightPoolTex,
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const poolMesh = new THREE.Mesh(sharedPoolGeo, poolMaterial);
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.set(px, py, pz);
      poolMesh.scale.set(diameter, diameter, 1);
      poolMesh.visible = false;
      scene.add(poolMesh);
      return { poolMesh, poolMaterial };
    };

    LUMINAIRES.forEach((spec) => {
      const [lx, ly, lz] = spec.position;
      const zoneKey: LuminaireRig['zoneKey'] =
        spec.category === 'reflector'
          ? 'cancha'
          : spec.category === 'vial' || spec.houseId === 'ev'
          ? 'streetEv'
          : spec.houseId === 'leyder' || spec.houseId === 'galpon'
          ? 'leyderGalpon'
          : 'houses';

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

        const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.35, 10), concreteBaseMat);
        footing.position.y = 0.175;
        poleGroup.add(footing);

        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 4.9, 10), darkPoleMat);
        mast.position.y = 2.55;
        mast.castShadow = true;
        poleGroup.add(mast);

        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 4.7, 0),
          new THREE.Vector3(0, 5.08, 0.45),
          new THREE.Vector3(0, 5.02, 1.05),
        ]);
        const armMesh = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 10, 0.04, 6, false), darkPoleMat);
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

        const halo = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.8, 10, 1, true), haloMat);
        halo.position.set(lx, 2.55, isSouthPole ? 7.3 : 4.3);
        halo.rotation.x = isSouthPole ? 0.18 : -0.18;
        scene.add(halo);

        const { poolMesh, poolMaterial } = createFloorPool(lx, 0.042, targetZ, 7.2, spec.lightColorHex);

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
          poolMesh,
          poolMaterial,
          hitMesh,
          baseIntensity: 34,
          zoneKey,
        });
      } else if (spec.category === 'reflector') {
        const tx = spec.targetPosition ? spec.targetPosition[0] : 41.5;
        const tz = spec.targetPosition ? spec.targetPosition[2] : 61.5;

        const mastGroup = new THREE.Group();
        mastGroup.position.set(lx, 0, lz);

        const footing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.38, 0.42, 10),
          concreteBaseMat
        );
        footing.position.y = 0.21;
        mastGroup.add(footing);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.15, 8.2, 10),
          metalFixtureMat
        );
        pole.position.y = 4.3;
        pole.castShadow = true;
        mastGroup.add(pole);

        const headBracket = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.26), darkPoleMat);
        headBracket.position.set(0, 8.35, 0);
        headBracket.lookAt(tx - lx, 8.35, tz - lz);
        mastGroup.add(headBracket);

        const floodHousing = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.38, 0.2), darkPoleMat);
        floodHousing.position.set(0, 8.2, 0);
        floodHousing.lookAt(tx - lx, 0.2, tz - lz);
        mastGroup.add(floodHousing);

        const floodLens = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.3, 0.05), bulbMat);
        floodLens.position.set(0, 8.2, 0);
        floodLens.lookAt(tx - lx, 0.2, tz - lz);
        floodLens.translateZ(0.09);
        mastGroup.add(floodLens);

        scene.add(mastGroup);

        const spot = new THREE.SpotLight(
          new THREE.Color(spec.lightColorHex),
          isSoftwareGl ? 68 : 74,
          38,
          Math.PI / 2.45,
          0.54,
          1.28
        );
        spot.position.set(lx, 8.15, lz);
        spot.target.position.set(tx, 0.2, tz);
        scene.add(spot);
        scene.add(spot.target);

        const beamDir = new THREE.Vector3(tx - lx, -8.15, tz - lz);
        const beamLen = 7.4;
        const halo = new THREE.Mesh(new THREE.ConeGeometry(3.2, beamLen, 10, 1, true), haloMat);
        const beamNorm = beamDir.clone().normalize();
        halo.position.set(
          lx + beamNorm.x * (beamLen * 0.5),
          8.15 + beamNorm.y * (beamLen * 0.5),
          lz + beamNorm.z * (beamLen * 0.5)
        );
        halo.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), beamNorm);
        scene.add(halo);

        const { poolMesh, poolMaterial } = createFloorPool(tx, 0.086, tz, 15.0, spec.lightColorHex);

        const hitMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.65, 0.65, 8.6, 8),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.set(lx, 4.3, lz);
        hitMesh.userData.luminaireId = spec.id;
        scene.add(hitMesh);
        clickableHitMeshes.push(hitMesh);

        luminaireRigs.push({
          spec,
          light: spot,
          bulbMaterial: bulbMat,
          haloMesh: halo,
          haloMaterial: haloMat,
          poolMesh,
          poolMaterial,
          hitMesh,
          baseIntensity: 74,
          zoneKey,
        });
      } else if (spec.houseId === 'ev') {
        const evIdx = spec.id === 'ev-led1' ? 0 : 1;
        const canopyLight = evStation.canopyLights[evIdx];
        const canopyBulbMat = evStation.canopyBulbMats[evIdx];
        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), haloMat);
        halo.position.set(lx, ly - 0.14, lz);
        scene.add(halo);

        const { poolMesh, poolMaterial } = createFloorPool(lx, 0.048, lz, 5.4, spec.lightColorHex);

        luminaireRigs.push({
          spec,
          light: canopyLight,
          bulbMaterial: canopyBulbMat,
          haloMesh: halo,
          haloMaterial: haloMat,
          poolMesh,
          poolMaterial,
          hitMesh: halo,
          baseIntensity: 3.4,
          zoneKey,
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
          const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 12), metalFixtureMat);
          fixGroup.add(bezel);
          const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 12), bulbMat);
          diffuser.position.y = -0.02;
          fixGroup.add(diffuser);
        } else if (spec.category === 'incandescente') {
          const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.85 });
          const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 10), darkPoleMat);
          canopy.position.y = 0.25;
          fixGroup.add(canopy);
          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), darkPoleMat);
          cord.position.y = 0.14;
          fixGroup.add(cord);
          const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.06, 10), brassMat);
          socket.position.y = 0.03;
          fixGroup.add(socket);
          const bulbNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.072, 0.07, 10), bulbMat);
          bulbNeck.position.y = -0.03;
          fixGroup.add(bulbNeck);
          const bulbSphere = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), bulbMat);
          bulbSphere.position.y = -0.095;
          fixGroup.add(bulbSphere);
        } else {
          const mountPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.06), darkPoleMat);
          fixGroup.add(mountPlate);
          const diffuser = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), bulbMat);
          diffuser.position.set(0, -0.04, 0.07);
          fixGroup.add(diffuser);
        }
        scene.add(fixGroup);

        const baseInt =
          spec.category === 'braquete'
            ? 5.5
            : spec.category === 'incandescente'
            ? spec.houseId === 'galpon'
              ? 13.5
              : spec.watts >= 100
              ? 10.5
              : 7.8
            : spec.watts >= 20
            ? 11.5
            : 8.5;
        const point = new THREE.PointLight(
          new THREE.Color(spec.lightColorHex),
          baseInt,
          spec.houseId === 'galpon' ? 12.5 : spec.category === 'braquete' ? 5.5 : 7.0,
          1.6
        );
        point.position.set(lx, ly - 0.14, spec.category === 'braquete' ? lz + 0.18 : lz);
        scene.add(point);

        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), haloMat);
        halo.position.set(lx, ly - 0.08, lz);
        scene.add(halo);

        const poolDiameter =
          spec.houseId === 'galpon' ? 7.8 : spec.category === 'braquete' ? 3.8 : 4.8;
        const poolY = spec.houseId === 'galpon' ? 0.078 : 0.074;
        const poolZ = spec.category === 'braquete' ? lz + 0.55 : lz;
        const { poolMesh, poolMaterial } = createFloorPool(lx, poolY, poolZ, poolDiameter, spec.lightColorHex);

        const hitMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.46, 8, 8),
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
          poolMesh,
          poolMaterial,
          hitMesh,
          baseIntensity: baseInt,
          zoneKey,
        });
      }
    });

    // Cache all meshes that cast shadows once for zero-allocation live Modo Fluido switching
    const shadowCastMeshes: THREE.Object3D[] = [];
    scene.traverse((obj) => {
      if (obj !== sunLight && obj.castShadow) {
        shadowCastMeshes.push(obj);
      }
    });

    const applyFluidMode = (fluid: boolean) => {
      const effectiveLowGpu = fluid || isSoftwareGl;
      renderer.setPixelRatio(effectiveLowGpu ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !effectiveLowGpu;
      renderer.shadowMap.autoUpdate = !effectiveLowGpu;
      sunLight.castShadow = !effectiveLowGpu;
      for (let i = 0; i < shadowCastMeshes.length; i++) {
        shadowCastMeshes[i].castShadow = !effectiveLowGpu;
      }
      orbitControls.enableDamping = !effectiveLowGpu;

      for (let i = 0; i < luminaireRigs.length; i++) {
        luminaireRigs[i].light.visible = !effectiveLowGpu;
      }
      for (let f = 0; f < substationObj.floodRigs.length; f++) {
        substationObj.floodRigs[f].spot.visible = !effectiveLowGpu;
      }
      zoneLights.houses.visible = effectiveLowGpu;
      zoneLights.leyderGalpon.visible = effectiveLowGpu;
      zoneLights.streetEv.visible = effectiveLowGpu;
      zoneLights.substation.visible = effectiveLowGpu;
      zoneLights.cancha.visible = effectiveLowGpu;

      if (!effectiveLowGpu) {
        renderer.shadowMap.needsUpdate = true;
      }
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    };

    applyFluidMode(fluidModeRef.current);

    const applyCameraMode = (mode: WorldCameraMode) => {
      cancelTransition();
      if (mode === 'scan') {
        orbitControls.enabled = true;
        camera.fov = 55;
        camera.updateProjectionMatrix();
        camera.position.set(44, 38, 66);
        orbitControls.target.set(16, 1, 25);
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

    sceneBridgeRef.current = { applyCameraMode, focusLuminaire, resetCamera, applyFluidMode };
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
          onSelectBuildingRef.current(null);
          if (eqType) {
            onSelectRef.current(null);
            onSelectEquipmentRef.current(eqType);
          } else {
            const hitId = hitObj.userData.luminaireId as string;
            const found = LUMINAIRES.find((l) => l.id === hitId) || null;
            onSelectEquipmentRef.current(null);
            onSelectRef.current(found);
          }
          return;
        }

        const buildingHits = raycaster.intersectObjects(buildingHitMeshes, false);
        if (buildingHits.length > 0) {
          const bId = buildingHits[0].object.userData.buildingId as string;
          const foundBuilding = BUILDINGS.find((b) => b.id === bId) || null;
          onSelectRef.current(null);
          onSelectEquipmentRef.current(null);
          onSelectBuildingRef.current(foundBuilding);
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
      renderer.setPixelRatio(
        fluidModeRef.current || isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
      );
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

      const isFluid = fluidModeRef.current || isSoftwareGl;
      const targetSunInt = tod === 'day' ? 1.55 : isSunset ? 0.72 : 0.14;
      const targetHemiInt = tod === 'day' ? 0.75 : isSunset ? 0.42 : isFluid ? 0.24 : 0.16;
      const targetEnvInt = tod === 'day' ? 0.8 : isSunset ? 0.44 : isFluid ? 0.22 : 0.15;
      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, targetSunInt, lambda, dt);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetHemiInt, lambda, dt);
      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        targetEnvInt,
        lambda,
        dt
      );

      // Monumental "Colaboraciones Mejía / Leyder" sign glow
      const targetSignGlow = isNight ? 1.45 : isSunset ? 0.85 : 0.25;
      brandSign.backGlowMat.emissiveIntensity = THREE.MathUtils.damp(
        brandSign.backGlowMat.emissiveIntensity,
        targetSignGlow,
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

      // Animated 3D Lion patrolling along the full asphalt road network (Houses -> Curve -> SE-01 -> Cancha)
      lionRig.roadCurve.getTangentAt(lionRig.u, _lionTan);
      const targetLionYaw = Math.atan2(-(_lionTan.z * lionRig.dir), _lionTan.x * lionRig.dir);
      let yawDiff = targetLionYaw - lionRig.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      lionRig.yaw += yawDiff * (1 - Math.exp(-7.5 * dt));
      lionRig.group.rotation.y = lionRig.yaw;

      const turnSlowdown = Math.max(0.18, 1 - Math.abs(yawDiff) / Math.PI);
      const lionSpeedMps = 3.2 * turnSlowdown;
      lionRig.u += (lionRig.dir * lionSpeedMps * dt) / lionRig.curveLength;
      if (lionRig.u >= 1) {
        lionRig.u = 1;
        lionRig.dir = -1;
      } else if (lionRig.u <= 0) {
        lionRig.u = 0;
        lionRig.dir = 1;
      }
      lionRig.roadCurve.getPointAt(lionRig.u, _lionPos);
      lionRig.group.position.set(_lionPos.x, 0.03, _lionPos.z);

      lionRig.phase += dt * (7.2 + turnSlowdown * 1.6);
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

      let housesOn = 0;
      let housesTotal = 0;
      let leyderGalponOn = 0;
      let leyderGalponTotal = 0;
      let streetEvOn = 0;
      let streetEvTotal = 0;
      let canchaOn = 0;
      let canchaTotal = 0;

      for (let i = 0; i < luminaireRigs.length; i++) {
        const rig = luminaireRigs[i];
        const rawOn = states[rig.spec.id] ?? true;
        const isOn = rig.spec.houseId === 'leyder' ? rawOn && genActive : rawOn;

        if (rig.zoneKey === 'houses') {
          housesTotal++;
          if (isOn) housesOn++;
        } else if (rig.zoneKey === 'leyderGalpon') {
          leyderGalponTotal++;
          if (isOn) leyderGalponOn++;
        } else if (rig.zoneKey === 'streetEv') {
          streetEvTotal++;
          if (isOn) streetEvOn++;
        } else {
          canchaTotal++;
          if (isOn) canchaOn++;
        }

        if (!isFluid) {
          const targetInt = isOn ? rig.baseIntensity * boostFactor : 0;
          rig.light.intensity = THREE.MathUtils.damp(rig.light.intensity, targetInt, 10, dt);
        }

        const targetEmissive = isOn
          ? (isNight ? 3.2 : 2.1) * (isFluid ? 1.24 : 1.0)
          : 0.04;
        rig.bulbMaterial.emissiveIntensity = THREE.MathUtils.damp(
          rig.bulbMaterial.emissiveIntensity,
          targetEmissive,
          10,
          dt
        );

        const targetHaloOp = isOn
          ? (isNight ? 0.28 : isSunset ? 0.18 : 0.06) * (isFluid ? 1.32 : 1.0)
          : 0;
        rig.haloMaterial.opacity = THREE.MathUtils.damp(rig.haloMaterial.opacity, targetHaloOp, 10, dt);
        rig.haloMesh.visible = rig.haloMaterial.opacity > 0.01;

        const targetPoolOp = isFluid && isOn ? (isNight ? 0.34 : isSunset ? 0.22 : 0.05) : 0;
        rig.poolMaterial.opacity = THREE.MathUtils.damp(rig.poolMaterial.opacity, targetPoolOp, 10, dt);
        rig.poolMesh.visible = rig.poolMaterial.opacity > 0.01;

        if (rig.spec.id === selId) {
          selRig = rig;
        }
      }

      if (isFluid) {
        const zBoost = isNight ? 1.35 : isSunset ? 1.05 : 0.45;
        zoneLights.houses.intensity = THREE.MathUtils.damp(
          zoneLights.houses.intensity,
          (housesTotal > 0 ? housesOn / housesTotal : 0) * 32 * zBoost,
          10,
          dt
        );
        zoneLights.leyderGalpon.intensity = THREE.MathUtils.damp(
          zoneLights.leyderGalpon.intensity,
          (leyderGalponTotal > 0 ? leyderGalponOn / leyderGalponTotal : 0) * 38 * zBoost,
          10,
          dt
        );
        zoneLights.streetEv.intensity = THREE.MathUtils.damp(
          zoneLights.streetEv.intensity,
          (streetEvTotal > 0 ? streetEvOn / streetEvTotal : 0) * 44 * zBoost,
          10,
          dt
        );
        zoneLights.cancha.intensity = THREE.MathUtils.damp(
          zoneLights.cancha.intensity,
          (canchaTotal > 0 ? canchaOn / canchaTotal : 0) * 56 * zBoost,
          10,
          dt
        );
      }

      // Wind Turbines continuous blade rotation & aviation warning beacon pulse
      for (let w = 0; w < windTurbineRigs.length; w++) {
        const wt = windTurbineRigs[w];
        wt.rotorGroup.rotation.z -= wt.speedRadPerSec * dt;
        wt.phase += dt * 3.2;
        wt.beaconMat.emissiveIntensity = isNight
          ? 0.9 + 1.3 * Math.max(0, Math.sin(wt.phase))
          : 0.4 + 0.6 * Math.max(0, Math.sin(wt.phase));
      }

      // Animated Football Players passing ball continuously on the Synthetic Pitch
      updateFootballAnimation(pitchObj.animRig, now / 1000, dt);

      // Internal Substation LED Floodlight poles (illuminate switchyard at Sunset/Night when lights are ON)
      let anyLightEnabled = false;
      for (const k in states) {
        if (states[k]) {
          anyLightEnabled = true;
          break;
        }
      }

      // Dynamic Photometric Lux Heatmap Shader (Mapa Lux)
      updatePhotometricLuxHeatmap(
        luxHeatmap,
        states,
        genActive,
        anyLightEnabled,
        showLuxHeatmapRef.current,
        dt
      );
      const subFloodBoost = anyLightEnabled ? (isNight ? 1.45 : isSunset ? 1.15 : 0.25) : 0;
      if (isFluid) {
        zoneLights.substation.intensity = THREE.MathUtils.damp(
          zoneLights.substation.intensity,
          anyLightEnabled ? (isNight ? 58 : isSunset ? 42 : 14) : 0,
          8,
          dt
        );
        substationPoolMat.opacity = THREE.MathUtils.damp(
          substationPoolMat.opacity,
          anyLightEnabled ? (isNight ? 0.3 : isSunset ? 0.18 : 0.04) : 0,
          8,
          dt
        );
        substationPoolMesh.visible = substationPoolMat.opacity > 0.01;
      } else {
        substationPoolMat.opacity = 0;
        substationPoolMesh.visible = false;
      }

      for (let f = 0; f < substationObj.floodRigs.length; f++) {
        const fr = substationObj.floodRigs[f];
        if (!isFluid) {
          fr.spot.intensity = THREE.MathUtils.damp(
            fr.spot.intensity,
            fr.baseIntensity * subFloodBoost,
            8,
            dt
          );
        }
        fr.lensMat.emissiveIntensity = THREE.MathUtils.damp(
          fr.lensMat.emissiveIntensity,
          anyLightEnabled ? (isNight ? 3.2 : isSunset ? 2.4 : 0.6) : 0.04,
          8,
          dt
        );
        fr.haloMat.opacity = THREE.MathUtils.damp(
          fr.haloMat.opacity,
          anyLightEnabled ? (isNight ? 0.26 : isSunset ? 0.16 : 0.02) * (isFluid ? 1.3 : 1.0) : 0,
          8,
          dt
        );
        fr.haloMesh.visible = fr.haloMat.opacity > 0.01;
      }

      // EV Charging Station & Tesla Sedan telemetry LEDs + Canopy Accent Strip
      const evActive = evChargingOnRef.current;
      const evPulse = 0.8 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.005));
      evStation.pilotLedMat.color.setHex(evActive ? 0x22c55e : 0xf59e0b);
      evStation.pilotLedMat.emissive.setHex(evActive ? 0x22c55e : 0xb45309);
      evStation.pilotLedMat.emissiveIntensity = evActive ? 1.5 * evPulse : 0.45;

      evStation.chargerRingMat.color.setHex(evActive ? 0x10b981 : 0xf59e0b);
      evStation.chargerRingMat.emissive.setHex(evActive ? 0x10b981 : 0xd97706);
      evStation.chargerRingMat.emissiveIntensity = evActive ? 1.45 * evPulse : 0.35;

      const evCanopyAnyOn = (states['ev-led1'] ?? true) || (states['ev-led2'] ?? true);
      evStation.canopyStripMat.emissiveIntensity = THREE.MathUtils.damp(
        evStation.canopyStripMat.emissiveIntensity,
        evCanopyAnyOn ? (isNight ? 2.1 : isSunset ? 1.5 : 0.7) : 0.05,
        8,
        dt
      );
      evStation.headlightMat.emissiveIntensity = THREE.MathUtils.damp(
        evStation.headlightMat.emissiveIntensity,
        evActive || isNight || isSunset ? (isNight ? 2.4 : 1.3) : 0.25,
        8,
        dt
      );

      const selBId = selectedBuildingIdRef.current;
      if (selRig) {
        selectionRing.visible = true;
        const isSouthPole = selRig.spec.id === 'ap-5';
        selectionRing.position.set(
          selRig.spec.position[0],
          selRig.spec.category === 'vial' || selRig.spec.category === 'reflector' ? 0.14 : 0.08,
          selRig.spec.category === 'vial'
            ? isSouthPole
              ? 8.85
              : 2.75
            : selRig.spec.position[2]
        );
        selectionRing.scale.setScalar(
          selRig.spec.category === 'reflector'
            ? 1.7
            : selRig.spec.category === 'vial'
            ? 1.45
            : selRig.spec.houseId === 'ev'
            ? 1.35
            : 1.0
        );
      } else if (selEq === 'generator') {
        selectionRing.visible = true;
        selectionRing.position.set(3.8, 0.14, 13.4);
        selectionRing.scale.setScalar(2.6);
      } else if (selEq === 'hv-tower') {
        selectionRing.visible = true;
        selectionRing.position.set(5.2, 0.14, 9.65);
        selectionRing.scale.setScalar(2.4);
      } else if (selEq === 'wind-turbine-1') {
        selectionRing.visible = true;
        selectionRing.position.set(WIND_TURBINES[0].position[0], 0.14, WIND_TURBINES[0].position[2]);
        selectionRing.scale.setScalar(6.5);
      } else if (selEq === 'wind-turbine-2') {
        selectionRing.visible = true;
        selectionRing.position.set(WIND_TURBINES[1].position[0], 0.14, WIND_TURBINES[1].position[2]);
        selectionRing.scale.setScalar(6.5);
      } else if (selEq === 'substation') {
        selectionRing.visible = true;
        selectionRing.position.set(42.0, 0.16, 31.0);
        selectionRing.scale.setScalar(9.5);
      } else if (selEq === 'ev-charger') {
        selectionRing.visible = true;
        selectionRing.position.set(25.95, 0.14, -15.9);
        selectionRing.scale.setScalar(2.6);
      } else {
        selectionRing.visible = false;
      }

      const selBld = selBId ? BUILDINGS.find((b) => b.id === selBId) : null;
      if (selBld) {
        buildingHighlightMat.color.setHex(0x38bdf8);
        buildingHighlightMat.opacity = 0.22;
        buildingHighlightMesh.visible = true;
        buildingHighlightMesh.position.set(
          (selBld.bounds.xMin + selBld.bounds.xMax) / 2,
          0.075,
          (selBld.bounds.zMin + selBld.bounds.zMax) / 2
        );
        buildingHighlightMesh.scale.set(selBld.widthM + 0.4, selBld.lengthM + 0.4, 1);
      } else if (selEq === 'substation') {
        buildingHighlightMat.color.setHex(0xf59e0b);
        buildingHighlightMat.opacity = 0.16;
        buildingHighlightMesh.visible = true;
        buildingHighlightMesh.position.set(42.0, 0.08, 31.0);
        buildingHighlightMesh.scale.set(28.4, 29.4, 1);
      } else if (selEq === 'ev-charger') {
        buildingHighlightMat.color.setHex(0x10b981);
        buildingHighlightMat.opacity = 0.18;
        buildingHighlightMesh.visible = true;
        buildingHighlightMesh.position.set(23.4, 0.075, -15.1);
        buildingHighlightMesh.scale.set(6.8, 9.6, 1);
      } else {
        buildingHighlightMesh.visible = false;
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

        exploreState.pos.y = THREE.MathUtils.clamp(exploreState.pos.y, 0.75, 28);
        exploreState.pos.x = THREE.MathUtils.clamp(exploreState.pos.x, -36, 74);
        exploreState.pos.z = THREE.MathUtils.clamp(exploreState.pos.z, -28, 86);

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
          if (_vecB.length() < 122) {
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
        beddingTex.map,
        beddingTex.bump,
        wireMeshTex,
        gravelTex.map,
        gravelTex.bump,
        turfTex.turfMap,
        turfTex.ballMap,
        lightPoolTex,
        ...evStation.texturesToDispose,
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
