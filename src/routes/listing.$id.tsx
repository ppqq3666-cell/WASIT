import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import {
  Link,
  createFileRoute,
  notFound,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { MessageCircle, ShieldCheck, Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmButton, EmptyState, ErrorNote, cardClass } from "@/components/wasit";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { errorText, formatDate, formatIQD } from "@/lib/format";
import { getListingDetail } from "@/lib/market.functions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const listingQuery = (id: string) =>
  queryOptions({
    queryKey: ["listing", id],
    queryFn: async () => {
      const data = await getListingDetail({ data: { id } });
      if (!data) throw notFound();
      return data;
    },
  });

export const Route = createFileRoute("/listing/$id")({
  loader: ({ context, params }) => {
    if (!UUID.test(params.id)) throw notFound();
    return context.queryClient.ensureQueryData(listingQuery(params.id));
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — وسيط WASIT` },
          {
            name: "description",
            content: `${loaderData.title} بسعر ${loaderData.price_iqd} دينار عراقي عبر وسيط WASIT.`,
          },
          { property: "og:title", content: `${loaderData.title} — وسيط WASIT` },
          {
            property: "og:description",
            content: loaderData.description.slice(0, 150) || loaderData.title,
          },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "إعلان — وسيط WASIT" }, { name: "robots", content: "noindex" }],
  }),
  component: ListingPage,
  notFoundComponent: () => (
    <EmptyState
      title="الإعلان غير متاح"
      hint="قد يكون الإعلان مباعاً أو قيد المراجعة أو محذوفاً."
      action={
        <Button asChild>
          <Link to="/">العودة للسوق</Link>
        </Button>
      }
    />
  ),
  errorComponent: ListingError,
});

function ListingError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="space-y-4">
      <ErrorNote message="تعذّر تحميل الإعلان." />
      <Button
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        إعادة المحاولة
      </Button>
    </div>
  );
}

function ListingPage() {
  const { id } = Route.useParams();
  const { data: l } = useSuspenseQuery(listingQuery(id));
  const { auth, loading } = useAuth();
  const navigate = useNavigate();
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const mine = auth?.userId === l.seller.id;
  const image = l.images[active] ?? l.images[0];

  async function buy() {
    setBusy(true);
    const { data, error } = await supabase.rpc("create_deal", { _listing_id: l.id });
    setBusy(false);
    if (error || !data) {
      toast.error(errorText(error?.message));
      return;
    }
    toast.success("تم إنشاء الصفقة");
    void navigate({ to: "/deals/$id", params: { id: data } });
  }

  async function message() {
    setBusy(true);
    const { data, error } = await supabase.rpc("start_conversation", { _listing_id: l.id });
    setBusy(false);
    if (error || !data) {
      toast.error(errorText(error?.message));
      return;
    }
    void navigate({ to: "/messages/$id", params: { id: data } });
  }

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div>
        <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-muted">
          {image ? (
            <img
              src={image}
              alt={l.title}
              width={800}
              height={600}
              fetchPriority="high"
              className="size-full object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
              بدون صورة
            </div>
          )}
        </div>
        {l.images.length > 1 ? (
          <div className="mt-2 flex gap-2 overflow-x-auto">
            {l.images.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setActive(i)}
                aria-label={`الصورة ${i + 1}`}
                className={`size-16 shrink-0 overflow-hidden rounded-xl border-2 ${i === active ? "border-primary" : "border-border"}`}
              >
                <img
                  src={src}
                  alt=""
                  width={64}
                  height={64}
                  loading="lazy"
                  className="size-full object-cover"
                />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="space-y-4">
        <div>
          {l.category ? <p className="text-sm font-medium text-primary">{l.category}</p> : null}
          <h1 className="mt-1 text-2xl font-extrabold leading-snug">{l.title}</h1>
          <p className="mt-3 text-3xl font-extrabold text-primary text-glow">
            {formatIQD(l.price_iqd)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">نُشر في {formatDate(l.created_at)}</p>
        </div>

        <div className={cardClass}>
          <p className="text-xs text-muted-foreground">البائع</p>
          <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <p className="truncate font-bold">{l.seller.name}</p>
            <p className="flex shrink-0 items-center gap-1 text-sm">
              <Star className="size-4 fill-primary text-primary" />
              {l.seller.ratingAvg !== null
                ? `${l.seller.ratingAvg} (${l.seller.ratingCount})`
                : "لا تقييمات بعد"}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="h-12 animate-pulse rounded-xl bg-muted" />
        ) : mine ? (
          <Button asChild variant="outline" className="h-12 w-full rounded-xl">
            <Link to="/edit-listing/$id" params={{ id: l.id }}>
              هذا إعلانك — تعديل
            </Link>
          </Button>
        ) : auth ? (
          <div className="grid gap-2">
            <ConfirmButton
              className="h-12 w-full rounded-xl text-base font-extrabold neon-glow"
              disabled={busy}
              title="بدء صفقة عبر الوسيط؟"
              description={`سيُحجز الإعلان لك وتُنشأ صفقة بمبلغ ${formatIQD(l.price_iqd)}. الدفع ومراجعة إثبات التحويل وصرف مستحق البائع تتم يدوياً؛ رفع الإيصال لا يعني تأكيد وصول المال.`}
              confirmLabel="ابدأ الصفقة"
              onConfirm={buy}
            >
              <ShieldCheck />
              اشترِ عبر الوسيط
            </ConfirmButton>
            <Button
              variant="outline"
              className="h-12 w-full rounded-xl"
              disabled={busy}
              onClick={() => void message()}
            >
              <MessageCircle />
              راسل البائع
            </Button>
          </div>
        ) : (
          <Button asChild className="h-12 w-full rounded-xl text-base font-extrabold neon-glow">
            <Link to="/auth">سجّل الدخول للشراء أو المراسلة</Link>
          </Button>
        )}

        <div className={cardClass}>
          <h2 className="font-bold">الوصف والتفاصيل</h2>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">
            {l.description || "لم يُضف البائع وصفاً."}
          </p>
        </div>

        {l.reviews.length > 0 ? (
          <div className={cardClass}>
            <h2 className="font-bold">آخر تقييمات البائع</h2>
            <ul className="mt-2 divide-y divide-border">
              {l.reviews.map((r) => (
                <li key={r.id} className="py-2 text-sm">
                  <p className="flex items-center gap-1 font-bold text-primary">
                    <Star className="size-3.5 fill-primary" />
                    {r.rating} / 5
                  </p>
                  {r.comment ? <p className="mt-1 text-muted-foreground">{r.comment}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="text-xs leading-6 text-muted-foreground">
          لا تضع بيانات الدخول أو رموز التحقق في الإعلان. تحقق من شروط ناشر اللعبة بخصوص نقل الحساب،
          ولا تتابع إذا كان البيع ممنوعاً. الدفع ومراجعة الإيصال والصرف تتم يدوياً؛ الوسيط لا يضمن أي
          اتفاق أو تحويل يتم خارج إجراءات المنصة.
        </p>
      </div>
    </div>
  );
}
