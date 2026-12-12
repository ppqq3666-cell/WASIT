import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Handshake, Search } from "lucide-react";
import { useState } from "react";
import {
  EmptyState,
  ErrorNote,
  LoadingBlock,
  PageTitle,
  StatusBadge,
  cardClass,
} from "@/components/wasit";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { DEAL_STATUS, formatDate, formatIQD } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/deals/")({
  head: () => ({
    meta: [{ title: "صفقاتي — وسيط WASIT" }, { name: "robots", content: "noindex" }],
  }),
  component: DealsPage,
});

function DealsPage() {
  const { auth } = useAuth();
  const [filter, setFilter] = useState<"all" | "active" | "closed">("all");
  const query = useQuery({
    queryKey: ["deals", auth?.userId],
    enabled: Boolean(auth?.userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("deals")
        .select("id,deal_number,listing_title,price_iqd,status,buyer_id,seller_id,created_at")
        .or(`buyer_id.eq.${auth!.userId},seller_id.eq.${auth!.userId}`)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const items = (query.data ?? []).filter((deal) => {
    if (filter === "active") return !["completed", "cancelled", "refunded"].includes(deal.status);
    if (filter === "closed") return ["completed", "cancelled", "refunded"].includes(deal.status);
    return true;
  });
  const filters = [
    { id: "all", label: "الكل" },
    { id: "active", label: "جارية" },
    { id: "closed", label: "منتهية" },
  ] as const;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageTitle title="صفقاتي" hint="تابع الدفع والتسليم وحالة كل صفقة من مكان واحد." />
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="تصفية الصفقات">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold transition ${filter === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
          >
            {item.label}
            {item.id === "all" ? (
              <span className="ms-2 opacity-75">{query.data?.length ?? "—"}</span>
            ) : null}
          </button>
        ))}
      </div>
      {query.isPending ? (
        <LoadingBlock />
      ) : query.error ? (
        <ErrorNote message="تعذر تحميل الصفقات. حاول مجدداً." />
      ) : items.length === 0 ? (
        <EmptyState
          title={filter === "all" ? "لا توجد صفقات بعد" : "لا توجد صفقات بهذا التصنيف"}
          hint={
            filter === "all"
              ? "عندما تبدأ صفقة، ستجد جميع تفاصيلها وتحديثاتها هنا."
              : "جرّب تصنيفاً آخر لعرض الصفقات."
          }
          action={
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground"
            >
              <Search className="size-4" />
              استكشف السوق
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((deal) => (
            <Link
              key={deal.id}
              to="/deals/$id"
              params={{ id: deal.id }}
              className={`${cardClass} block transition hover:border-primary/50 hover:shadow-md`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Handshake className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-extrabold">{deal.listing_title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {deal.deal_number} · {formatDate(deal.created_at)} ·{" "}
                      {deal.buyer_id === auth?.userId ? "مشتري" : "بائع"}
                    </p>
                  </div>
                </div>
                <StatusBadge {...DEAL_STATUS[deal.status]} />
              </div>
              <div className="mt-4 flex items-end justify-between border-t border-border pt-3">
                <span className="text-xs text-muted-foreground">قيمة الصفقة</span>
                <span className="text-lg font-black text-primary">{formatIQD(deal.price_iqd)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
