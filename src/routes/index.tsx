import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Search, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { EmptyState, ErrorNote, fieldClass } from "@/components/wasit";
import { Button } from "@/components/ui/button";
import { formatIQD } from "@/lib/format";
import { getMarket } from "@/lib/market.functions";

type MarketSearch = { q?: string; cat?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const marketQuery = (deps: MarketSearch) =>
  queryOptions({
    queryKey: ["market", deps.q ?? "", deps.cat ?? ""],
    queryFn: () => getMarket({ data: deps }),
  });

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): MarketSearch => {
    const rawQ = s["q"];
    const q =
      typeof rawQ === "string" || typeof rawQ === "number" ? String(rawQ).trim().slice(0, 100) : "";
    const cat = s["cat"];
    return {
      ...(q ? { q } : {}),
      ...(typeof cat === "string" && UUID.test(cat) ? { cat } : {}),
    };
  },
  loaderDeps: ({ search }): MarketSearch => ({
    ...(search.q ? { q: search.q } : {}),
    ...(search.cat ? { cat: search.cat } : {}),
  }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(marketQuery(deps)),
  head: () => ({
    meta: [
      { title: "وسيط WASIT — سوق حسابات الألعاب" },
      {
        name: "description",
        content:
          "سوق عراقي متخصص في حسابات الألعاب. نسّق الصفقة والتسليم عبر وسيط WASIT، وتحقق من شروط نقل الحساب لدى ناشر اللعبة.",
      },
      { property: "og:title", content: "وسيط WASIT — سوق حسابات الألعاب" },
      {
        property: "og:description",
        content: "بيع وشراء حسابات الألعاب مع تنسيق يدوي للصفقة والتسليم.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: MarketError,
  notFoundComponent: () => <EmptyState title="الصفحة غير موجودة" />,
});

function MarketError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="space-y-4">
      <ErrorNote message="تعذّر تحميل السوق. حاول مجدداً." />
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

const steps = [
  {
    n: "1",
    title: "اتفقا على الصفقة",
    text: "ابدأ صفقة داخل WASIT وتحقق من السعر وبيانات حساب اللعبة وشروط نقل ملكيته.",
  },
  {
    n: "2",
    title: "إثبات الدفع والتحقق",
    text: "ترفع إثبات التحويل وتراجعه الإدارة يدوياً؛ رفع الإيصال وحده لا يعني استلام المال.",
  },
  {
    n: "3",
    title: "تسليم ثم إقفال يدوي",
    text: "بعد تحقق الدفع، يسلّم البائع الحساب، ويؤكد المشتري الاستلام، ثم تُنسّق الإدارة صرف المبلغ يدوياً.",
  },
];

function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(marketQuery(search));
  const [term, setTerm] = useState(search.q ?? "");
  const filtered = Boolean(search.q || search.cat);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const q = term.trim();
    void navigate({
      to: ".",
      search: { ...(q ? { q } : {}), ...(search.cat ? { cat: search.cat } : {}) },
    });
  }

  const chip =
    "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors border-border bg-surface text-muted-foreground hover:text-foreground";
  const chipActive =
    "shrink-0 rounded-full border px-4 py-1.5 text-sm font-bold border-primary bg-primary text-primary-foreground";

  return (
    <div className="space-y-7">
      <section className="hero-grid -mx-4 -mt-5 border-b border-border px-4 pb-8 pt-10 text-center">
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          <ShieldCheck className="size-4" />
          وسيط لحسابات الألعاب فقط
        </p>
        <h1 className="mx-auto mt-4 max-w-xl text-3xl font-extrabold leading-snug sm:text-5xl sm:leading-tight">
          حسابات ألعاب، وصفقات <span className="text-primary text-glow">أوضح</span>
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground sm:text-base">
          سوق متخصص بحسابات الألعاب بالدينار العراقي. الدفع والتحقق وصرف مستحق البائع تتم يدوياً،
          وليست هناك تحويلات آلية داخل التطبيق.
        </p>
        <form
          onSubmit={onSearch}
          className="mx-auto mt-6 grid max-w-xl grid-cols-[minmax(0,1fr)_auto] gap-2"
        >
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="ابحث عن لعبة أو حساب..."
            aria-label="ابحث عن لعبة أو حساب"
            className={fieldClass}
          />
          <Button type="submit" className="h-auto rounded-xl px-5 neon-glow">
            <Search />
            بحث
          </Button>
        </form>
      </section>

      <section aria-label="الأقسام" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link
          to="/"
          search={search.q ? { q: search.q } : {}}
          className={search.cat ? chip : chipActive}
        >
          الكل
        </Link>
        {data.categories.map((c) => (
          <Link
            key={c.id}
            to="/"
            search={{ ...(search.q ? { q: search.q } : {}), cat: c.id }}
            className={search.cat === c.id ? chipActive : chip}
          >
            {c.name}
          </Link>
        ))}
      </section>

      <section aria-label="الإعلانات">
        {data.failed ? (
          <ErrorNote message="تعذّر تحميل الإعلانات. حدّث الصفحة." />
        ) : data.listings.length === 0 ? (
          <EmptyState
            title={filtered ? "لا توجد نتائج مطابقة" : "لا توجد إعلانات منشورة بعد"}
            hint={
              filtered
                ? "جرّب كلمة أخرى أو قسماً آخر."
                : "كن أول من ينشر إعلاناً. كل إعلان يُراجَع من الإدارة قبل ظهوره هنا."
            }
            action={
              <Button asChild className="rounded-xl">
                <Link to="/sell">أضف إعلاناً</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {data.listings.map((l, i) => (
              <Link
                key={l.id}
                to="/listing/$id"
                params={{ id: l.id }}
                className="group overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/60"
              >
                <div className="aspect-[4/3] bg-muted">
                  {l.cover ? (
                    <img
                      src={l.cover}
                      alt={l.title}
                      width={400}
                      height={300}
                      loading={i < 4 ? "eager" : "lazy"}
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-xs text-muted-foreground">
                      بدون صورة
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <h2 className="line-clamp-2 min-h-10 text-sm font-bold leading-5">{l.title}</h2>
                  <p className="mt-2 text-base font-extrabold text-primary">
                    {formatIQD(l.price_iqd)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="كيف يعمل الوسيط">
        {steps.map((s) => (
          <div key={s.n} className="rounded-2xl border border-border bg-surface p-4">
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground">
              {s.n}
            </span>
            <h3 className="mt-3 font-bold">{s.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
          </div>
        ))}
      </section>

      <p className="text-center text-xs leading-6 text-muted-foreground">
        يُسمح فقط بحسابات الألعاب التي يملكها البائع ويجيز ناشرها نقلها. لا تضع كلمات مرور أو رموز
        تحقق في الإعلان أو المحادثة. بيع الحسابات قد يخالف شروط بعض الألعاب؛ تحقّق من سياسة الناشر
        قبل المتابعة.
      </p>
    </div>
  );
}
