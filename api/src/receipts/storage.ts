import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireConfig } from "../config.js";

const RECEIPTS_BUCKET = "receipts";

let client: SupabaseClient | null = null;

function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(requireConfig("SUPABASE_URL"), requireConfig("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/** {businessId}/{yyyy-mm}/{sha256}.{ext} dentro del bucket privado `receipts`. */
export function receiptObjectPath(businessId: string, sha: string, ext: string, at = new Date()): string {
  const bogota = new Date(at.getTime() - 5 * 60 * 60 * 1000);
  const ym = `${bogota.getUTCFullYear()}-${String(bogota.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${businessId}/${ym}/${sha}.${ext}`;
}

export async function uploadReceipt(path: string, bytes: Buffer, contentType: string): Promise<void> {
  const { error } = await supabase()
    .storage.from(RECEIPTS_BUCKET)
    .upload(path, bytes, { contentType, upsert: true });
  if (error) throw new Error(`No se pudo subir el comprobante: ${error.message}`);
}

export async function downloadReceipt(path: string): Promise<{ bytes: Buffer; contentType: string }> {
  const { data, error } = await supabase().storage.from(RECEIPTS_BUCKET).download(path);
  if (error || !data) throw new Error(`No se pudo bajar el comprobante: ${error?.message ?? "vacío"}`);
  const bytes = Buffer.from(await data.arrayBuffer());
  const contentType = data.type || guessContentType(path);
  return { bytes, contentType };
}

function guessContentType(path: string): string {
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}
