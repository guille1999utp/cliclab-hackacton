const LARGE = 4_000_000;

const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);
export const isReceiptFile = (file: File) => file.type.startsWith("image/") || isPdf(file) || /\.hei[cf]$/i.test(file.name);

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No pudimos abrir esa imagen."))), "image/jpeg", 0.88));

/** La primera página del PDF como imagen: el lector de comprobantes solo ve imágenes. */
async function pdfToImage(file: File): Promise<Blob> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const page = await (await task.promise).getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(3, 2000 / Math.max(base.width, base.height)) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return await toJpeg(canvas);
  } catch (err) {
    const locked = err instanceof Error && err.name === "PasswordException";
    throw new Error(locked ? "Ese PDF tiene clave. Ábrelo y sube una captura." : "No pudimos abrir ese PDF. Sube una captura.");
  } finally {
    void task.destroy();
  }
}

/** Las fotos muy pesadas se achican antes de subir. Si el navegador no sabe abrirla, va como está. */
async function lighten(file: File): Promise<Blob> {
  if (file.size <= LARGE) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await toJpeg(canvas);
  } catch {
    return file;
  }
}

/** Lo que de verdad se sube: siempre una imagen. */
export const receiptImage = (file: File): Promise<Blob> => (isPdf(file) ? pdfToImage(file) : lighten(file));
