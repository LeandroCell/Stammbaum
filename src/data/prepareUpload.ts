import { readBytes } from "./readBytes";

export type UploadKind = "photo" | "document";

export interface Upload {
  file: Blob;
  // Photos only.
  thumb?: Blob;
}

const PHOTO_EDGE = 1600;
const THUMB_EDGE = 320;
const MAX_PDF_BYTES = 4 * 1024 * 1024;

// Rejects with a message for the user.
export function prepareUpload(kind: UploadKind, file: File): Promise<Upload> {
  return kind === "photo" ? preparePhoto(file) : prepareDocument(file);
}

// Drawing the photo anew leaves everything behind that isn't picture, above
// all the place where it was taken.
async function preparePhoto(file: File): Promise<Upload> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("Dieses Bild lässt sich hier nicht öffnen. Am besten klappt es mit JPEG oder PNG.");
  });
  const photo = shrink(image, image.width, image.height, PHOTO_EDGE);
  image.close();
  const thumb = shrink(photo, photo.width, photo.height, THUMB_EDGE);
  return { file: await toJpeg(photo), thumb: await toJpeg(thumb) };
}

async function prepareDocument(file: File): Promise<Upload> {
  if (file.size > MAX_PDF_BYTES) throw new Error("Diese PDF-Datei ist zu groß. Möglich sind höchstens 4 MB.");
  const start = String.fromCharCode(...(await readBytes(file.slice(0, 5))));
  if (start !== "%PDF-") throw new Error("Hier sind nur PDF-Dateien möglich.");
  return { file };
}

function shrink(image: CanvasImageSource, width: number, height: number, maxEdge: number): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency and would show it black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const done = (blob: Blob | null) => (blob ? resolve(blob) : reject(new Error("Das Bild ließ sich nicht verkleinern.")));
    canvas.toBlob(done, "image/jpeg", 0.85);
  });
}
