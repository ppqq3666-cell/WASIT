import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock3,
  CreditCard,
  FileText,
  Handshake,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ConfirmButton,
  ErrorNote,
  LoadingBlock,
  PageTitle,
  StatusBadge,
  cardClass,
  fieldClass,
} from "@/components/wasit";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { DEAL_STATUS, DEAL_STEPS, errorText, formatDate, formatIQD } from "@/lib/format";
import { fileExtension, PROOF_BUCKET } from "@/lib/images";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dealQuery = (id: string) =>
  queryOptions({
    queryKey: ["deal", id],
    queryFn: async () => {
      const [{ data: deal, error }, { data: settings }] = await Promise.all([
        supabase.from("deals").select("*").eq("id", id).maybeSingle(),
        supabase
          .from("app_settings")
          .select("commission_percent,payment_instructions")
          .eq("id", 1)
          .maybeSingle(),
      ]);
      if (error) throw error;
      if (!deal) throw notFound();
      return { deal, settings };
    },
  });

export const Route = createFileRoute("/_authenticated/deals/$id")({
  validateSearch: (search: Record<string, unknown>) => search,
  loader: ({ context, params }) => {
    if (!UUID.test(params.id)) throw notFound();
    return context.queryClient.ensureQueryData(dealQuery(params.id));
  },
  head: () => ({
    meta: [{ title: "تفاصيل الصفقة — وسيط WASIT" }, { name: "robots", content: "noindex" }],
  }),
  component: DealPage,
});

function DealPage() {
  const { id } = Route.useParams();
  const { auth, can } = useAuth();
  const client = useQueryClient();
  const query = useQuery(dealQuery(id));
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (query.isPending) return <LoadingBlock />;
  if (query.error || !query.data)
    return <ErrorNote message="تعذر تحميل هذه الصفقة أو لا تملك صلاحية عرضها." />;

  const { deal, settings } = query.data;
  const isBuyer = deal.buyer_id === auth?.userId;
  const isSeller = deal.seller_id === auth?.userId;
  const isStaff = can("deals");
  const closed = ["completed", "cancelled", "refunded"].includes(deal.status);
  const stepIndex = DEAL_STEPS.indexOf(deal.status);

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["deal", id] }),
      client.invalidateQueries({ queryKey: ["deals"] }),
    ]);
  }

  async function rpc(name: string, args: Record<string, unknown>, success: string) {
    setBusy(true);
    const { error } = await supabase.rpc(name as never, args as never);
    setBusy(false);
    if (error) {
      toast.error(errorText(error.message));
      return;
    }
    toast.success(success);
    await refresh();
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth) return;
    if (!reference.trim() && !proof) {
      toast.error("أدخل رقم التحويل أو أرفق إثبات الدفع.");
      return;
    }
    if (
      proof &&
      (proof.size > 5 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(proof.type))
    ) {
      toast.error("ارفع صورة أو PDF بحجم لا يتجاوز 5 ميغابايت.");
      return;
    }
    setBusy(true);
    let proofPath = "";
    if (proof) {
      const path = `${auth.userId}/${crypto.randomUUID()}.${fileExtension(proof)}`;
      const { error: uploadError } = await supabase.storage
        .from(PROOF_BUCKET)
        .upload(path, proof, { upsert: false, contentType: proof.type });
      if (uploadError) {
        setBusy(false);
        toast.error(errorText(uploadError.message));
        return;
      }
      proofPath = path;
    }
    const { error } = await supabase.rpc("submit_payment", {
      _deal_id: id,
      _reference: reference.trim(),
      _proof_path: proofPath,
    });
    setBusy(false);
    if (error) {
      toast.error(errorText(error.message));
      return;
    }
    toast.success("تم إرسال إثبات الدفع للمراجعة اليدوية.");
    setReference("");
    setProof(null);
    await refresh();
  }

  async function openDispute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reason.trim().length < 5) {
      toast.error("اكتب سبباً واضحاً لا يقل عن 5 أحرف.");
      return;
    }
    await rpc("open_dispute", { _deal_id: id, _reason: reason.trim() }, "تم فتح شكوى للصفقة.");
    setReason("");
  }

  const status = DEAL_STATUS[deal.status];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <PageTitle
          title="تفاصيل الصفقة"
          hint={`${deal.deal_number} · أنشئت ${formatDate(deal.created_at)}`}
        />
        <Link
          to="/deals"
          className="mb-5 inline-flex items-center gap-1 text-sm font-bold text-primary"
        >
          <ArrowRight className="size-4" />
          كل الصفقات
        </Link>
      </div>
      <section className={`${cardClass} overflow-hidden p-0`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface/70 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Handshake className="size-5" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">رقم الصفقة</p>
              <p className="font-extrabold">{deal.deal_number}</p>
            </div>
          </div>
          <StatusBadge {...status} />
        </div>
        <div className="p-4 sm:p-6">
          <p className="text-xs text-muted-foreground">الحساب</p>
          <h1 className="mt-1 text-xl font-black">{deal.listing_title}</h1>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-surface p-3">
              <p className="text-xs text-muted-foreground">مبلغ المشتري</p>
              <p className="mt-1 text-lg font-extrabold">{formatIQD(deal.price_iqd)}</p>
            </div>
            <div className="rounded-xl bg-surface p-3">
              <p className="text-xs text-muted-foreground">عمولة الوسيط</p>
              <p className="mt-1 text-lg font-extrabold">{formatIQD(deal.commission_iqd)}</p>
              <p className="text-[11px] text-muted-foreground">
                {deal.commission_percent}% من السعر
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            صافي البائع المتوقع:{" "}
            <strong className="text-foreground">
              {formatIQD(deal.price_iqd - deal.commission_iqd)}
            </strong>{" "}
            · الصرف بعد إتمام الصفقة يتم يدوياً.
          </p>
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="font-extrabold">مراحل الصفقة</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-5">
          {DEAL_STEPS.map((step, index) => {
            const current = step === deal.status;
            const done = stepIndex > index || deal.status === "completed";
            return (
              <li
                key={step}
                className={`rounded-xl border p-3 ${current ? "border-primary bg-primary/10" : done ? "border-primary/30 bg-primary/5" : "border-border bg-surface"}`}
              >
                <span
                  className={`flex size-7 items-center justify-center rounded-full ${done ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  {done ? <Check className="size-4" /> : <Clock3 className="size-4" />}
                </span>
                <p className="mt-2 text-xs font-bold leading-5">{DEAL_STATUS[step].label}</p>
              </li>
            );
          })}
        </ol>
      </section>

      {isBuyer && deal.status === "awaiting_payment" ? (
        <section className={cardClass}>
          <h2 className="flex items-center gap-2 font-extrabold">
            <CreditCard className="size-5 text-primary" />
            إرسال إثبات الدفع
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {settings?.payment_instructions ||
              "تعليمات الدفع لم تُضف بعد. تواصل مع الإدارة قبل إجراء أي تحويل."}
          </p>
          <form onSubmit={(event) => void submitPayment(event)} className="mt-4 space-y-3">
            <label className="block space-y-1.5">
              <span className="text-sm font-bold">رقم التحويل / المرجع</span>
              <input
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                maxLength={200}
                className={fieldClass}
                placeholder="يمكن تركه فارغاً إذا أرفقت إثباتاً"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-bold">إيصال التحويل (اختياري)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => setProof(event.target.files?.[0] ?? null)}
                className={`${fieldClass} file:me-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1 file:font-bold file:text-primary`}
              />
              <span className="block text-xs text-muted-foreground">
                صورة أو PDF، حتى 5 ميغابايت. الملف خاص بالصفقة.
              </span>
            </label>
            <Button disabled={busy} className="w-full rounded-xl">
              <Upload className="size-4" />
              {busy ? "جارٍ الإرسال..." : "إرسال للمراجعة اليدوية"}
            </Button>
          </form>
          <p className="mt-3 rounded-xl border border-warning/30 bg-warning/5 p-3 text-xs leading-6 text-muted-foreground">
            رفع الإيصال لا يثبت وصول المبلغ. لا ترسل تحويلات إلى حساب غير موضح في تعليمات الإدارة.
          </p>
        </section>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2">
        {isStaff && deal.status === "payment_submitted" ? (
          <div className={`${cardClass} space-y-3`}>
            <h2 className="font-extrabold">مراجعة الدفع</h2>
            <p className="text-sm text-muted-foreground">
              راجع التحويل فعلياً خارج التطبيق قبل اعتماد الإيصال.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                disabled={busy}
                onClick={() =>
                  void rpc(
                    "review_payment",
                    { _deal_id: id, _approve: true },
                    "تم تأكيد وصول الدفع.",
                  )
                }
              >
                اعتماد الدفع
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void rpc(
                    "review_payment",
                    { _deal_id: id, _approve: false },
                    "أُعيدت الصفقة لانتظار الدفع.",
                  )
                }
              >
                رفض الإثبات
              </Button>
            </div>
          </div>
        ) : null}
        {isSeller && deal.status === "paid" ? (
          <div className={`${cardClass} space-y-3`}>
            <h2 className="font-extrabold">تسليم الحساب</h2>
            <p className="text-sm leading-6 text-muted-foreground">
              تم تأكيد الدفع من الإدارة. سلّم الحساب بالطريقة المتفق عليها مع المشتري، ولا ترسل رموز
              تحقق أو معلومات حساسة في مساحة عامة.
            </p>
            <ConfirmButton
              className="w-full rounded-xl"
              disabled={busy}
              title="تأكيد تسليم الحساب؟"
              description="لا تؤكد إلا بعد إرسال بيانات الحساب بالطريقة المتفق عليها."
              confirmLabel="تم التسليم"
              onConfirm={() => rpc("mark_delivered", { _deal_id: id }, "تم تسجيل التسليم.")}
            >
              تأكيد التسليم
            </ConfirmButton>
          </div>
        ) : null}
        {isBuyer && deal.status === "delivered" ? (
          <div className={`${cardClass} space-y-3`}>
            <h2 className="font-extrabold">تأكيد الاستلام</h2>
            <p className="text-sm leading-6 text-muted-foreground">
              تحقق من دخولك للحساب وتغيير وسائل الاسترداد قبل تأكيد الاستلام. بعد ذلك تعتبر الصفقة
              مكتملة.
            </p>
            <ConfirmButton
              className="w-full rounded-xl"
              disabled={busy}
              title="تأكيد استلام الحساب؟"
              description="تأكد من وصول الحساب وقدرتك على تسجيل الدخول قبل الإنهاء."
              confirmLabel="أؤكد الاستلام"
              onConfirm={() => rpc("confirm_receipt", { _deal_id: id }, "اكتملت الصفقة.")}
            >
              تأكيد استلام الحساب
            </ConfirmButton>
          </div>
        ) : null}
        {isStaff && deal.status === "completed" && !deal.seller_paid_at ? (
          <div className={`${cardClass} space-y-3`}>
            <h2 className="font-extrabold">صرف مستحق البائع</h2>
            <p className="text-sm leading-6 text-muted-foreground">
              بعد تنفيذ التحويل للبائع فعلياً، سجّل الصرف هنا. هذا الزر لا ينفذ تحويلاً مصرفياً.
            </p>
            <ConfirmButton
              className="w-full rounded-xl"
              disabled={busy}
              title="تسجيل صرف مستحق البائع؟"
              description={`المبلغ الصافي المتوقع ${formatIQD(deal.price_iqd - deal.commission_iqd)}. تأكد من تنفيذ التحويل يدوياً قبل التسجيل.`}
              confirmLabel="تم الصرف يدوياً"
              onConfirm={() =>
                rpc("mark_seller_paid", { _deal_id: id }, "تم تسجيل صرف مستحق البائع.")
              }
            >
              تسجيل الصرف اليدوي
            </ConfirmButton>
          </div>
        ) : null}
        {isStaff && deal.status === "disputed" ? (
          <div className={`${cardClass} space-y-3`}>
            <h2 className="font-extrabold">معالجة الشكوى</h2>
            <p className="text-sm text-muted-foreground">
              حدد النتيجة بعد مراجعة الأدلة والتواصل مع الطرفين.
            </p>
            <div className="grid gap-2">
              <Button
                disabled={busy}
                onClick={() =>
                  void rpc(
                    "admin_close_deal",
                    { _deal_id: id, _outcome: "release", _note: "تمت مراجعة الشكوى" },
                    "أُغلقت الشكوى لصالح إتمام الصفقة.",
                  )
                }
              >
                إتمام الصفقة
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void rpc(
                    "admin_close_deal",
                    { _deal_id: id, _outcome: "refund", _note: "تمت مراجعة الشكوى" },
                    "سُجل الاسترجاع للمراجعة اليدوية.",
                  )
                }
              >
                تسجيل الاسترجاع
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      {!closed &&
      ["payment_submitted", "paid", "delivered"].includes(deal.status) &&
      (isBuyer || isSeller) ? (
        <details className={`${cardClass} group`}>
          <summary className="flex cursor-pointer list-none items-center gap-2 font-extrabold">
            <AlertTriangle className="size-5 text-warning" />
            فتح شكوى أو مشكلة
            <span className="ms-auto text-xs text-muted-foreground group-open:hidden">عرض</span>
          </summary>
          <form onSubmit={(event) => void openDispute(event)} className="mt-4 space-y-3">
            <label className="block space-y-1.5">
              <span className="text-sm">اشرح المشكلة بإيجاز</span>
              <textarea
                required
                minLength={5}
                maxLength={2000}
                rows={4}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className={fieldClass}
                placeholder="اكتب ما حدث والتفاصيل التي تساعد الإدارة على المراجعة."
              />
            </label>
            <Button variant="outline" disabled={busy} className="w-full rounded-xl">
              إرسال الشكوى
            </Button>
          </form>
        </details>
      ) : null}

      {deal.status === "disputed" ? (
        <div className={`${cardClass} flex gap-3 border-warning/40 bg-warning/5`}>
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />
          <p className="text-sm leading-6">
            الصفقة قيد مراجعة الإدارة. لا تنفذ أي تحويل إضافي ولا تشارك بيانات الدخول خارج إجراءات
            الصفقة.
          </p>
        </div>
      ) : null}
      {isBuyer && deal.status === "awaiting_payment" ? (
        <div className="text-center">
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => void rpc("cancel_deal", { _deal_id: id }, "تم إلغاء الصفقة.")}
          >
            إلغاء الصفقة
          </Button>
        </div>
      ) : null}
      {deal.status === "completed" && deal.seller_paid_at ? (
        <div className={`${cardClass} flex items-center gap-3`}>
          <ShieldCheck className="size-5 text-primary" />
          <p className="text-sm">
            اكتملت الصفقة وسُجل صرف مستحق البائع يدوياً في {formatDate(deal.seller_paid_at)}.
          </p>
        </div>
      ) : null}
      {deal.payment_reference ? (
        <div className={`${cardClass} flex items-center gap-3 text-sm`}>
          <FileText className="size-4 text-muted-foreground" />
          <span>
            مرجع الدفع المسجل: <b dir="ltr">{deal.payment_reference}</b>
          </span>
        </div>
      ) : null}
      {closed ? (
        <div className="text-center">
          <Link to="/deals" className="text-sm font-bold text-primary hover:underline">
            العودة إلى صفقاتي
          </Link>
        </div>
      ) : null}
    </div>
  );
}
