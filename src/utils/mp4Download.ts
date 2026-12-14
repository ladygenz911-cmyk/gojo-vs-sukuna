export interface VerifiedMp4Download {
  blob: Blob;
  blobUrl: string;
  filename: string;
  sizeBytes: number;
  sizeMb: string;
}

/**
 * Verifies an ISO Base Media File Format (MP4) header:
 * bytes [4..7] must equal ASCII "ftyp", and total size must be substantial
 * (rejects tiny HTML auth/error pages accidentally saved as .mp4).
 */
export function isValidMp4Header(headerBytes: Uint8Array, totalBytes?: number): boolean {
  if (headerBytes.length < 12) return false;
  if (typeof totalBytes === 'number' && totalBytes < 50_000) return false;
  return (
    headerBytes[4] === 0x66 && // 'f'
    headerBytes[5] === 0x74 && // 't'
    headerBytes[6] === 0x79 && // 'y'
    headerBytes[7] === 0x70 // 'p'
  );
}

export function triggerSameOriginBlobDownload(blobUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function fetchVerifiedMp4Blob(
  url: string,
  filename: string,
  onProgress?: (pct: number) => void
): Promise<VerifiedMp4Download> {
  const resp = await fetch(url, {
    credentials: 'include',
    cache: 'no-store',
  });

  const contentType = (resp.headers.get('content-type') || '').toLowerCase();
  if (!resp.ok) {
    let serverErr = `Download failed (${resp.status})`;
    if (contentType.includes('application/json')) {
      const json = (await resp.json().catch(() => ({}))) as { error?: string };
      if (json.error) serverErr = json.error;
    }
    throw new Error(serverErr);
  }

  if (contentType.includes('text/html')) {
    throw new Error(
      'Preview iframe session blocked the file download. Open the app URL directly in a browser tab and download again.'
    );
  }

  const totalHeader = Number(resp.headers.get('content-length') || '0');
  let blob: Blob;

  if (resp.body && typeof resp.body.getReader === 'function') {
    const reader = resp.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        chunks.push(value);
        received += value.byteLength;
        if (onProgress && totalHeader > 0) {
          onProgress(Math.max(2, Math.min(98, Math.round((received / totalHeader) * 100))));
        }
      }
    }

    blob = new Blob(chunks as BlobPart[], { type: 'video/mp4' });
  } else {
    blob = await resp.blob();
    if (blob.type !== 'video/mp4') {
      blob = new Blob([blob], { type: 'video/mp4' });
    }
  }

  const headBuf = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  if (!isValidMp4Header(headBuf, blob.size)) {
    throw new Error('Downloaded response was not a valid playable MP4 video.');
  }

  onProgress?.(100);
  const blobUrl = URL.createObjectURL(blob);
  return {
    blob,
    blobUrl,
    filename,
    sizeBytes: blob.size,
    sizeMb: (blob.size / (1024 * 1024)).toFixed(1),
  };
}

export function canUseNativeFileShare(blob: Blob, filename: string): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof File === 'undefined') {
    return false;
  }
  try {
    const file = new File([blob], filename, { type: 'video/mp4' });
    return typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
  } catch {
    return false;
  }
}

export async function shareMp4FileNative(blob: Blob, filename: string): Promise<void> {
  const file = new File([blob], filename, { type: 'video/mp4' });
  await navigator.share({
    title: 'Gojo vs Sukuna AMV',
    files: [file],
  });
}
