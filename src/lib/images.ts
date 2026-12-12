import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const LISTING_BUCKET = "listing-images";
export const PROOF_BUCKET = "payment-proofs";

/** Buckets are private, so images are shown through short-lived signed URLs. */
export async function signPaths(
  sb: SupabaseClient<Database>,
  bucket: string,
  paths: string[],
  seconds = 60 * 60 * 24,
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  const out: Record<string, string> = {};
  if (unique.length === 0) return out;
  const { data } = await sb.storage.from(bucket).createSignedUrls(unique, seconds);
  for (const row of data ?? []) {
    if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  }
  return out;
}

export function fileExtension(file: File): string {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return /^[a-z0-9]{2,5}$/.test(ext) ? ext : "jpg";
}
