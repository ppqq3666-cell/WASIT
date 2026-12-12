import { supabase } from "@/integrations/supabase/client";

export async function fetchNames(ids: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  const out: Record<string, string> = {};
  if (unique.length === 0) return out;
  const { data } = await supabase.from("profiles").select("id,display_name").in("id", unique);
  for (const row of data ?? []) out[row.id] = row.display_name;
  return out;
}
