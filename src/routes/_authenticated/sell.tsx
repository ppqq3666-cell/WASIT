import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { errorText } from "@/lib/format";
import { cardClass, fieldClass, PageTitle } from "@/components/wasit";

export const Route = createFileRoute("/_authenticated/sell")({
  head: () => ({
    meta: [{ title: "إضافة حساب لعبة — وسيط WASIT" }, { name: "robots", content: "noindex" }],
  }),
  component: SellPage,
});

function SellPage() {
  const { auth } = useAuth();
  const navigate = useNavigate();
  const [game, setGame] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);
  const [policyConfirmed, setPolicyConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const categories = useQuery({
    queryKey: ["game-account-category"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id,name")
        .eq("is_active", true);
      if (error) throw error;
      return data?.find((category) => category.name.trim() === "حسابات") ?? null;
    },
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || !categories.data) {
      toast.error("قسم حسابات الألعاب غير جاهز حالياً. تواصل مع الإدارة.");
      return;
    }
    if (!ownershipConfirmed || !policyConfirmed) {
      toast.error("أكد ملكية الحساب والتحقق من سياسة ناشر اللعبة أولاً.");
      return;
    }
    const priceIqd = Number(price);
    if (!Number.isSafeInteger(priceIqd) || priceIqd < 1 || priceIqd > 1_000_000_000) {
      toast.error("أدخل سعراً صحيحاً بالدينار العراقي.");
      return;
    }

    setBusy(true);
    const { error } = await supabase.from("listings").insert({
      seller_id: auth.userId,
      category_id: categories.data.id,
      title: `${game.trim()} — ${title.trim()}`,
      description: description.trim(),
      price_iqd: priceIqd,
      ownership_confirmed: true,
    });
    setBusy(false);
    if (error) {
      toast.error(errorText(error.message));
      return;
    }
    toast.success("أُرسل الإعلان للمراجعة. لن يظهر في السوق حتى توافق عليه الإدارة.");
    void navigate({ to: "/account" });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageTitle title="أضف حساب لعبة" hint="الإعلان يخضع لمراجعة الإدارة قبل نشره." />
      <div className={`${cardClass} border-warning/40 bg-warning/5 text-sm leading-7`}>
        WASIT مخصص لحسابات الألعاب فقط. لا تضع كلمة المرور أو البريد أو رموز التحقق أو أي بيانات
        دخول في الإعلان. بعض ناشري الألعاب يمنعون بيع الحسابات أو نقلها؛ لا تنشر إلا إذا كانت
        الملكية لك وسياسة اللعبة تسمح بالنقل.
      </div>
      {categories.isLoading ? (
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
      ) : !categories.data ? (
        <div className={cardClass} role="status">
          لم يتم إعداد تصنيف «حسابات» في قاعدة البيانات بعد، لذلك لا يمكن نشر إعلان الآن. لم أغيّر
          قاعدة البيانات؛ يلزم إعداد التصنيف من Lovable.
        </div>
      ) : (
        <form onSubmit={(event) => void submit(event)} className={`${cardClass} space-y-4`}>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">اسم اللعبة</span>
            <input
              required
              maxLength={60}
              value={game}
              onChange={(event) => setGame(event.target.value)}
              className={fieldClass}
              placeholder="مثال: لعبة أونلاين"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">عنوان مختصر للحساب</span>
            <input
              required
              minLength={2}
              maxLength={90}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={fieldClass}
              placeholder="مثال: مستوى متقدم / عناصر مميزة"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">الوصف</span>
            <textarea
              maxLength={5000}
              rows={5}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className={fieldClass}
              placeholder="اذكر المنصة، التقدم، العناصر، وما سيستلمه المشتري. لا تكتب بيانات الدخول أو معلومات شخصية."
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">السعر بالدينار العراقي</span>
            <input
              required
              type="number"
              min="1"
              max="1000000000"
              step="1"
              inputMode="numeric"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              className={fieldClass}
              placeholder="مثال: 25000"
            />
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-border p-3 text-sm leading-6">
            <input
              required
              type="checkbox"
              checked={ownershipConfirmed}
              onChange={(event) => setOwnershipConfirmed(event.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
            <span>
              أؤكد أن الحساب ملكي، وأن بيانات الإعلان صحيحة، ولن أبيع حساباً مسروقاً أو مستعاداً أو محل
              نزاع.
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-border p-3 text-sm leading-6">
            <input
              required
              type="checkbox"
              checked={policyConfirmed}
              onChange={(event) => setPolicyConfirmed(event.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
            <span>
              تحققت من شروط ناشر اللعبة، وأسمح بنقل الحساب وفقها. أفهم أن بعض الناشرين يمنعون بيع
              الحسابات.
            </span>
          </label>
          <p className="text-xs leading-6 text-muted-foreground">
            الدفع وإثبات التحويل والتحقق وصرف مستحق البائع عمليات يدوية؛ إرسال إيصال لا يثبت وحده
            وصول الأموال. لا يوجد ربط مصرفي أو تحويل تلقائي في هذه النسخة.
          </p>
          <Button
            type="submit"
            disabled={busy || categories.isLoading}
            className="h-12 w-full rounded-xl text-base font-bold"
          >
            {busy ? "جارٍ إرسال الإعلان..." : "إرسال للمراجعة"}
          </Button>
        </form>
      )}
    </div>
  );
}
