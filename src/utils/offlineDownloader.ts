export const OFFLINE_HTML_FILENAME = 'Presentacion_Planos_Electricos_Offline.html';

export async function downloadOfflineHtmlApp(): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`/${OFFLINE_HTML_FILENAME}`, { cache: 'no-store' });
    if (!res.ok) {
      return {
        ok: false,
        error: `No se pudo obtener el paquete offline (HTTP ${res.status}).`,
      };
    }
    const blob = await res.blob();
    const htmlBlob =
      blob.type === 'text/html'
        ? blob
        : new Blob([await blob.arrayBuffer()], { type: 'text/html;charset=utf-8' });

    const url = URL.createObjectURL(htmlBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = OFFLINE_HTML_FILENAME;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Error al descargar el archivo HTML autónomo.',
    };
  }
}
