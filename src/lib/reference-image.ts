const maxImageBytes = 5 * 1024 * 1024;
const mimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
export const imageAccept = mimeTypes.join(',');
const dataPrefix = /^data:image\/(?:jpeg|png|webp|gif|avif);base64,/;

export function transferredImage(data: DataTransfer | null) {
  if (!data) return undefined;
  return Array.from(data.files).find(file => file.type.startsWith('image/'))
    ?? Array.from(data.items).find(item => item.kind === 'file' && item.type.startsWith('image/'))?.getAsFile()
    ?? undefined;
}

export function isLocalReferenceImage(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 4 * Math.ceil(maxImageBytes / 3) + 32) return false;
  const prefix = dataPrefix.exec(value);
  if (!prefix) return false;
  const encoded = value.slice(prefix[0].length);
  if (!encoded.length || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return false;
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  return encoded.length / 4 * 3 - padding <= maxImageBytes;
}

export async function readReferenceImage(file: File): Promise<string> {
  if (!mimeTypes.includes(file.type)) throw Error('Choose a JPEG, PNG, WebP, GIF or AVIF image.');
  if (!file.size) throw Error('Choose a non-empty image.');
  const preview = new Image();
  const objectUrl = URL.createObjectURL(file);
  preview.src = objectUrl;
  try { await preview.decode(); }
  catch { throw Error('This file could not be opened as an image.'); }
  finally { URL.revokeObjectURL(objectUrl); }
  const scale = Math.min(1, 1400 / preview.naturalWidth, 1400 / preview.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(preview.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(preview.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw Error('Could not process this image.');
  context.drawImage(preview, 0, 0, canvas.width, canvas.height);
  const compressed = canvas.toDataURL('image/webp', 0.82);
  if (!isLocalReferenceImage(compressed)) throw Error('This image is too large to save.');
  return compressed;
}
