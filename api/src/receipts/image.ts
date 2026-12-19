import { createHash } from "node:crypto";
import sharp from "sharp";

export type ImageKind = "jpeg" | "png" | "webp" | "heic" | "gif" | "unknown";

export const EXT: Record<Exclude<ImageKind, "unknown" | "gif">, string> = {
  jpeg: "jpg",
  png: "png",
  webp: "webp",
  heic: "jpg", // el HEIC se guarda ya convertido a JPEG: el navegador no lo abre
};

export const MIME: Record<Exclude<ImageKind, "unknown" | "gif" | "heic">, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** Mira los primeros bytes: no se confía en el mimeType que declara WhatsApp. */
export function sniffImage(bytes: Buffer): ImageKind {
  if (bytes.length < 12) return "unknown";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (bytes.toString("ascii", 0, 4) === "GIF8") return "gif";
  if (bytes.toString("ascii", 4, 8) === "ftyp") {
    const brand = bytes.toString("ascii", 8, 12);
    if (["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1", "heif"].includes(brand)) return "heic";
  }
  return "unknown";
}

export function sha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** El HEIC no se pudo convertir: se responde «Ese formato no lo reconozco». */
export class UnsupportedImageError extends Error {}

/**
 * WhatsApp casi siempre entrega las fotos como JPEG, así que el HEIC es raro.
 * sharp precompilado no trae decodificador HEVC; si algún día se instala `heic-convert`
 * (pedírselo a Kevin), se usa. Sin él, el HEIC se rechaza con un mensaje claro.
 */
async function heicToJpeg(bytes: Buffer): Promise<Buffer> {
  try {
    return await sharp(bytes).jpeg({ quality: 90 }).toBuffer();
  } catch {
    // sigue con heic-convert
  }
  try {
    const specifier = "heic-convert";
    const mod: any = await import(specifier);
    const convert = mod.default ?? mod;
    return Buffer.from(await convert({ buffer: bytes, format: "JPEG", quality: 0.9 }));
  } catch {
    throw new UnsupportedImageError("No hay cómo convertir HEIC en este servidor");
  }
}

/** Imagen lista para guardar: la original, salvo HEIC que pasa a JPEG. */
export async function storableImage(
  bytes: Buffer,
  kind: Exclude<ImageKind, "unknown" | "gif">,
): Promise<{ bytes: Buffer; mimeType: string; ext: string }> {
  if (kind === "heic") return { bytes: await heicToJpeg(bytes), mimeType: "image/jpeg", ext: "jpg" };
  return { bytes, mimeType: MIME[kind], ext: EXT[kind] };
}

/** Para la IA: lado largo de 1568 px, JPEG calidad 80, respetando la rotación EXIF. */
export async function imageForAi(storable: Buffer): Promise<{ bytes: Buffer; mimeType: "image/jpeg" }> {
  const out = await sharp(storable)
    .rotate()
    .resize({ width: 1568, height: 1568, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();
  return { bytes: out, mimeType: "image/jpeg" };
}
