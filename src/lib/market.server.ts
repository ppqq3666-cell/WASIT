import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { LISTING_BUCKET, signPaths } from "./images";

function publicClient(): SupabaseClient<Database> {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

// Signed URLs are built on the server URL; the browser must load them from the public URL.
function toBrowserUrl(url: string): string {
  const server = process.env["SUPABASE_URL"]?.replace(/\/+$/, "");
  const browser = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.replace(/\/+$/, "");
  return server && browser && server !== browser && url.startsWith(server)
    ? browser + url.slice(server.length)
    : url;
}

async function signed(sb: SupabaseClient<Database>, paths: string[]) {
  const map = await signPaths(sb, LISTING_BUCKET, paths);
  const out: Record<string, string> = {};
  for (const [path, url] of Object.entries(map)) out[path] = toBrowserUrl(url);
  return out;
}

export async function fetchMarket(input: { q?: string | undefined; cat?: string | undefined }) {
  const sb = publicClient();
  const { data: categories, error: categoryError } = await sb
    .from("categories")
    .select("id,name")
    .eq("is_active", true);
  const accountCategory = categories?.find((category) => category.name.trim() === "حسابات");
  if (categoryError || !accountCategory || (input.cat && input.cat !== accountCategory.id)) {
    return {
      categories: accountCategory ? [accountCategory] : [],
      failed: Boolean(categoryError),
      listings: [],
    };
  }
  let query = sb
    .from("listings")
    .select("id,title,price_iqd,images,category_id,created_at")
    .eq("status", "approved")
    .eq("category_id", accountCategory.id)
    .order("created_at", { ascending: false })
    .limit(60);
  const term = input.q?.replace(/[%_,()\\*"]/g, " ").trim();
  if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);

  const rows = await query;
  if (rows.error) console.error("market listings", rows.error.message);
  const listings = rows.data ?? [];
  const covers = await signed(
    sb,
    listings.map((l) => l.images[0] ?? ""),
  );
  return {
    categories: [accountCategory],
    failed: Boolean(rows.error),
    listings: listings.map((l) => ({
      id: l.id,
      title: l.title,
      price_iqd: l.price_iqd,
      category_id: l.category_id,
      cover: covers[l.images[0] ?? ""] ?? null,
    })),
  };
}

export async function fetchListingDetail(id: string) {
  const sb = publicClient();
  const { data: l } = await sb
    .from("listings")
    .select("id,title,description,price_iqd,images,category_id,seller_id,created_at")
    .eq("id", id)
    .eq("status", "approved")
    .maybeSingle();
  if (!l) return null;
  const [seller, category, ratings, recent, urls] = await Promise.all([
    sb.from("profiles").select("id,display_name,created_at").eq("id", l.seller_id).maybeSingle(),
    l.category_id
      ? sb.from("categories").select("name").eq("id", l.category_id).maybeSingle()
      : Promise.resolve({ data: null }),
    sb.from("reviews").select("rating").eq("reviewee_id", l.seller_id).limit(1000),
    sb
      .from("reviews")
      .select("id,rating,comment,created_at")
      .eq("reviewee_id", l.seller_id)
      .order("created_at", { ascending: false })
      .limit(5),
    signed(sb, l.images),
  ]);
  if (category.data?.name.trim() !== "حسابات") return null;
  const all = ratings.data ?? [];
  const total = all.reduce((sum, r) => sum + r.rating, 0);
  return {
    id: l.id,
    title: l.title,
    description: l.description,
    price_iqd: l.price_iqd,
    created_at: l.created_at,
    category: category.data?.name ?? null,
    images: l.images.map((p) => urls[p]).filter((u): u is string => Boolean(u)),
    seller: {
      id: l.seller_id,
      name: seller.data?.display_name ?? "بائع",
      since: seller.data?.created_at ?? null,
      ratingCount: all.length,
      ratingAvg: all.length ? Math.round((total / all.length) * 10) / 10 : null,
    },
    reviews: recent.data ?? [],
  };
}
