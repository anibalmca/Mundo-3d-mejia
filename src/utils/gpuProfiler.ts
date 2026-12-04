export interface GpuProfileResult {
  isLowEnd: boolean;
  isMobile: boolean;
  isSoftwareGl: boolean;
  gpuRenderer: string;
  reason: string;
}

export function detectLowEndDevice(): GpuProfileResult {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isLowEnd: false,
      isMobile: false,
      isSoftwareGl: false,
      gpuRenderer: 'unknown',
      reason: 'Entorno estándar',
    };
  }

  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const isMobile = isMobileUa || (isCoarsePointer && window.innerWidth <= 1024);

  const cores = navigator.hardwareConcurrency ?? 8;
  const memoryGb = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;

  let gpuRenderer = '';
  let isSoftwareGl = false;

  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      isSoftwareGl = true;
      gpuRenderer = 'no-webgl';
    } else {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      gpuRenderer = String(gl.getParameter(param) ?? '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|GDI Generic/i.test(
        gpuRenderer
      );
    }
  } catch {
    isSoftwareGl = true;
    gpuRenderer = 'probe-error';
  }

  const isIntegratedOrLegacyGpu =
    /Intel.*(HD|UHD|Graphics\s*[2-6]\d\d|GMA)|Mali-|Adreno\s*\(TM\)\s*[345]\d\d|PowerVR|Apple\s*A[89]|Apple\s*A10|Mesa/i.test(
      gpuRenderer
    );

  if (isSoftwareGl) {
    return {
      isLowEnd: true,
      isMobile,
      isSoftwareGl,
      gpuRenderer,
      reason: 'Renderizado WebGL por software detectado',
    };
  }

  if (isMobile) {
    return {
      isLowEnd: true,
      isMobile,
      isSoftwareGl,
      gpuRenderer,
      reason: 'Dispositivo móvil o táctil detectado',
    };
  }

  if (cores <= 4 || memoryGb <= 4 || isIntegratedOrLegacyGpu) {
    return {
      isLowEnd: true,
      isMobile,
      isSoftwareGl,
      gpuRenderer,
      reason: 'GPU integrada o hardware ligero detectado',
    };
  }

  return {
    isLowEnd: false,
    isMobile,
    isSoftwareGl,
    gpuRenderer,
    reason: 'GPU de escritorio estándar detectada',
  };
}
