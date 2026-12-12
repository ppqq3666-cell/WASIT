import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowLeftRight, CreditCard, Gamepad2, MapPin, Search, ShieldCheck } from "lucide-react";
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
    return { ...(q ? { q } : {}), ...(typeof cat === "string" && UUID.test(cat) ? { cat } : {}) };
  },
  loaderDeps: ({ search }): MarketSearch => ({
    ...(search.q ? { q: search.q } : {}),
    ...(search.cat ? { cat: search.cat } : {}),
  }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(marketQuery(deps)),
  head: () => ({
    meta: [
      { title: "WASIT — سوق حسابات الألعاب في العراق" },
      {
        name: "description",
        content:
          "سوق عراقي متخصص في حسابات الألعاب بالدينار العراقي، مع مراجعة يدوية للصفقات وإجراءات واضحة للطرفين.",
      },
      { property: "og:title", content: "WASIT — سوق حسابات الألعاب في العراق" },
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
    icon: ShieldCheck,
    title: "اتفقا على الصفقة",
    text: "ابدأ صفقة داخل WASIT وتحقق من السعر وتفاصيل حساب اللعبة وشروط نقل ملكيته.",
  },
  {
    n: "2",
    icon: CreditCard,
    title: "إثبات الدفع والتحقق",
    text: "ترفع إثبات التحويل وتراجعه الإدارة يدوياً؛ رفع الإيصال وحده لا يعني استلام المال.",
  },
  {
    n: "3",
    icon: ArrowLeftRight,
    title: "تسليم ثم إقفال يدوي",
    text: "بعد تحقق الدفع يسلّم البائع الحساب، ويؤكد المشتري الاستلام، ثم تُنسّق الإدارة صرف المبلغ يدوياً.",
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
    "shrink-0 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground";
  const chipActive =
    "shrink-0 rounded-full border border-primary bg-primary px-4 py-2 text-sm font-bold text-primary-foreground";

  return (
    <div className="space-y-9 pb-4">
      <section className="hero-grid relative isolate -mx-4 -mt-5 overflow-hidden border-b border-border px-4 py-8 sm:mx-0 sm:rounded-3xl sm:border">
        <img
          src="/game-market-hero.jpg"
          alt="يد تحكم ألعاب وسط أجواء خضراء"
          width={728}
          height={408}
          fetchPriority="high"
          className="pointer-events-none absolute inset-0 -z-20 size-full object-cover opacity-20 dark:opacity-35"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-l from-background via-background/90 to-background/35" />
        <div className="mx-auto grid max-w-5xl items-center gap-8 py-4 md:grid-cols-[1.2fr_0.8fr] md:py-8">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/35 bg-primary/10 px-3 py-1.5 text-xs font-extrabold text-primary">
              <Gamepad2 className="size-4" /> سوق حسابات الألعاب في العراق
            </p>
            <h1 className="mt-5 text-3xl font-black leading-tight sm:text-5xl sm:leading-[1.2]">
              حسابك القادم، <span className="text-primary text-glow">بصفقة أوضح</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
              اكتشف حسابات ألعاب من لاعبين عراقيين، قارن السعر والتفاصيل، وابدأ صفقتك بخطوات مفهومة.
              الأسعار بالدينار العراقي، ومراجعة الدفع والصرف تتم يدوياً.
            </p>
            <form
              onSubmit={onSearch}
              className="mt-6 grid max-w-xl grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-2xl border border-border bg-card/90 p-2 shadow-xl backdrop-blur"
            >
              <input
                type="search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="ابحث باسم اللعبة أو المنصة..."
                aria-label="ابحث عن حساب لعبة"
                className={`${fieldClass} border-0 bg-transparent focus:ring-0`}
              />
              <Button type="submit" className="h-auto rounded-xl px-5 font-bold neon-glow">
                <Search className="size-4" />
                بحث
              </Button>
            </form>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5 text-primary" /> مصمم للاعبين في العراق · الدينار العراقي
              · واجهة عربية RTL
            </p>
          </div>
          <div className="hidden md:block">
            <div className="mx-auto max-w-xs rounded-3xl border border-border/70 bg-card/75 p-5 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
                  WASIT PLAY
                </span>
                <ShieldCheck className="size-5 text-primary" />
              </div>
              <p className="mt-8 text-xs text-muted-foreground">العروض الظاهرة الآن</p>
              <p className="mt-1 text-4xl font-black tabular-nums">{data.listings.length}</p>
              <p className="mt-1 text-sm text-muted-foreground">نتيجة متاحة ضمن بحثك</p>
              <div className="mt-6 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-background/80 p-3">
                  <span className="block font-bold">الدفع</span>
                  <span className="mt-1 block text-muted-foreground">مراجعة يدوية</span>
                </div>
                <div className="rounded-xl bg-background/80 p-3">
                  <span className="block font-bold">العملة</span>
                  <span className="mt-1 block text-muted-foreground">دينار عراقي</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="الأقسام" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold">تصفّح السوق</h2>
            <p className="mt-1 text-xs text-muted-foreground">اختر تصنيفاً أو اعرض كل العروض</p>
          </div>
          <span className="text-xs text-muted-foreground">{data.listings.length} نتيجة</span>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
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
        </div>
      </section>

      <section aria-label="إعلانات حسابات الألعاب" className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold">حسابات معروضة</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              تفاصيل السعر والحساب تظهر قبل بدء أي صفقة
            </p>
          </div>
          <Link
            to="/sell"
            className="hidden text-sm font-bold text-primary hover:underline sm:block"
          >
            أضف حسابك للبيع
          </Link>
        </div>
        {data.failed ? (
          <ErrorNote message="تعذّر تحميل الإعلانات. حدّث الصفحة." />
        ) : data.listings.length === 0 ? (
          <EmptyState
            title={filtered ? "لا توجد نتائج مطابقة" : "السوق بانتظار أول إعلان"}
            hint={
              filtered
                ? "جرّب البحث باسم اللعبة أو أزل الفلتر."
                : "أضف حساب لعبة تملكه وتسمح سياسة ناشرها بنقله. سيخضع الإعلان لمراجعة الإدارة."
            }
            action={
              <Button asChild className="rounded-xl">
                <Link to="/sell">أضف حساب لعبة</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {data.listings.map((l, i) => (
              <Link
                key={l.id}
                to="/listing/$id"
                params={{ id: l.id }}
                className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition duration-200 hover:-translate-y-1 hover:border-primary/60 hover:shadow-lg"
              >
                <div className="aspect-[4/3] overflow-hidden bg-muted">
                  {l.cover ? (
                    <img
                      src={l.cover}
                      alt={l.title}
                      width={400}
                      height={300}
                      loading={i < 4 ? "eager" : "lazy"}
                      className="size-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-xs text-muted-foreground">
                      <Gamepad2 className="me-2 size-4" />
                      بدون صورة
                    </div>
                  )}
                </div>
                <div className="p-3 sm:p-4">
                  <h3 className="line-clamp-2 min-h-10 text-sm font-bold leading-5 group-hover:text-primary">
                    {l.title}
                  </h3>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <p className="text-base font-extrabold text-primary">
                      {formatIQD(l.price_iqd)}
                    </p>
                    <span className="text-[11px] text-muted-foreground">عرض التفاصيل</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4" aria-label="كيف يعمل الوسيط">
        <div className="text-center">
          <h2 className="text-xl font-extrabold">خطوات بسيطة، وتوقعات واضحة</h2>
          <p className="mt-1 text-sm text-muted-foreground">نعرض ما يحدث في كل مرحلة قبل أن تبدأ</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {steps.map((step) => (
            <div key={step.n} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <step.icon className="size-5" />
                </span>
                <span className="text-sm font-black text-muted-foreground">0{step.n}</span>
              </div>
              <h3 className="mt-4 font-bold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-warning/30 bg-warning/5 px-4 py-4 text-xs leading-6 text-muted-foreground">
        <p className="font-bold text-foreground">تذكير أمان</p>
        يُسمح فقط بحسابات الألعاب التي يملكها البائع ويجيز ناشرها نقلها. لا تشارك كلمات المرور أو
        رموز التحقق في الإعلان. بيع الحسابات قد يخالف شروط بعض الألعاب؛ تحقق من سياسة الناشر قبل
        المتابعة. مراجعة الدفع وصرف المستحقات تتم يدوياً.
      </section>
    </div>
  );
}
