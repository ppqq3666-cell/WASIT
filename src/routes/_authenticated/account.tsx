import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  BadgeCheck,
  Handshake,
  LogOut,
  Pencil,
  PlusCircle,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageTitle, cardClass, fieldClass } from "@/components/wasit";
import { Button } from "@/components/ui/button";
import { AUTH_KEY, useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { errorText, formatIQD, LISTING_STATUS } from "@/lib/format";
import { StatusBadge } from "@/components/wasit";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "حسابي — وسيط WASIT" }, { name: "robots", content: "noindex" }] }),
  component: Account,
});

function Account() {
  const { auth, isSuper, isStaff } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(auth?.displayName ?? "");
  const [saving, setSaving] = useState(false);
  const listings = useQuery({
    queryKey: ["my-listings", auth?.userId],
    enabled: Boolean(auth?.userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listings")
        .select("id,title,price_iqd,status,created_at")
        .eq("seller_id", auth!.userId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });
  useEffect(() => {
    if (auth?.displayName) setDisplayName(auth.displayName);
  }, [auth?.displayName]);

  async function saveName() {
    const name = displayName.trim();
    if (!auth || name.length < 1 || name.length > 50) {
      toast.error("الاسم يجب أن يكون بين حرف و50 حرفاً.");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: name })
      .eq("id", auth.userId);
    setSaving(false);
    if (error) {
      toast.error(errorText(error.message));
      return;
    }
    await queryClient.invalidateQueries({ queryKey: AUTH_KEY });
    toast.success("تم تحديث الاسم.");
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    queryClient.setQueryData(AUTH_KEY, null);
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageTitle title="حسابي" hint="إدارة ملفك الشخصي وطرق استخدام WASIT." />
      <section className={`${cardClass} overflow-hidden p-0`}>
        <div className="hero-grid flex items-center gap-4 border-b border-border p-5 sm:p-7">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <UserRound className="size-7" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-black">أهلاً، {auth?.displayName ?? "مستخدم"}</h2>
            <p className="mt-1 truncate text-sm text-muted-foreground" dir="ltr">
              {auth?.email}
            </p>
          </div>
          <span className="ms-auto hidden items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-bold text-primary sm:inline-flex">
            <BadgeCheck className="size-4" />
            {isSuper ? "مدير عام" : isStaff ? "فريق الإدارة" : "عضو WASIT"}
          </span>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-end sm:p-7">
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">الاسم الظاهر</span>
            <input
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={50}
              className={fieldClass}
              placeholder="اسمك في السوق"
            />
          </label>
          <Button
            onClick={() => void saveName()}
            disabled={saving || displayName.trim() === auth?.displayName}
            className="rounded-xl"
          >
            {saving ? "جارٍ الحفظ..." : "حفظ الاسم"}
          </Button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2" aria-label="اختصارات الحساب">
        <Link
          to="/deals"
          className={`${cardClass} flex items-center gap-3 transition hover:border-primary/50 hover:shadow-md`}
        >
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Handshake className="size-5" />
          </span>
          <span>
            <span className="block font-extrabold">صفقاتي</span>
            <span className="mt-1 block text-xs text-muted-foreground">
              الدفع والتسليم وحالات النزاع
            </span>
          </span>
        </Link>
        <Link
          to="/sell"
          className={`${cardClass} flex items-center gap-3 transition hover:border-primary/50 hover:shadow-md`}
        >
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <PlusCircle className="size-5" />
          </span>
          <span>
            <span className="block font-extrabold">بيع حساب لعبة</span>
            <span className="mt-1 block text-xs text-muted-foreground">أضف إعلاناً للمراجعة</span>
          </span>
        </Link>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-lg font-extrabold">إعلاناتي</h2>
            <p className="mt-1 text-sm text-muted-foreground">تابع حالة مراجعة حسابات الألعاب.</p>
          </div>
          <Link to="/sell" className="text-sm font-bold text-primary hover:underline">
            إضافة إعلان
          </Link>
        </div>
        {listings.isPending ? (
          <div className="h-24 animate-pulse rounded-2xl bg-muted" />
        ) : listings.error ? (
          <div className={`${cardClass} text-sm text-muted-foreground`}>تعذر تحميل إعلاناتك.</div>
        ) : !listings.data?.length ? (
          <div className={`${cardClass} text-sm text-muted-foreground`}>
            لا توجد إعلانات منشورة أو قيد المراجعة.
          </div>
        ) : (
          <div className="space-y-2">
            {listings.data.map((listing) => (
              <div
                key={listing.id}
                className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="min-w-0">
                  <p className="truncate font-bold">{listing.title}</p>
                  <p className="mt-1 text-sm font-extrabold text-primary">
                    {formatIQD(listing.price_iqd)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge {...LISTING_STATUS[listing.status]} />
                  {!["sold", "reserved"].includes(listing.status) ? (
                    <Link
                      to="/edit-listing/$id"
                      params={{ id: listing.id }}
                      aria-label={`تعديل ${listing.title}`}
                      className="flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-primary"
                    >
                      <Pencil className="size-4" />
                    </Link>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className={`${cardClass} flex items-start gap-3`}>
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
        <p className="text-sm leading-6 text-muted-foreground">
          لأمانك، لا تشارك كلمات المرور أو رموز التحقق في الإعلانات أو الرسائل. معلومات الدفع
          والصفقات تظهر للأطراف المعنيين فقط وفق صلاحيات النظام.
        </p>
      </div>
      <Button variant="outline" className="h-11 w-full rounded-xl" onClick={() => void signOut()}>
        <LogOut className="size-4" />
        تسجيل الخروج
      </Button>
    </div>
  );
}
