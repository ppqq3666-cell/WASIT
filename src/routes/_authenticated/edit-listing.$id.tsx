import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ErrorNote,
  LoadingBlock,
  PageTitle,
  StatusBadge,
  cardClass,
  fieldClass,
} from "@/components/wasit";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { errorText, LISTING_STATUS } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const Route = createFileRoute("/_authenticated/edit-listing/$id")({
  validateSearch: (search: Record<string, unknown>) => search,
  beforeLoad: ({ params }) => {
    if (!UUID.test(params.id)) throw notFound();
  },
  head: () => ({
    meta: [{ title: "تعديل الإعلان — وسيط WASIT" }, { name: "robots", content: "noindex" }],
  }),
  component: EditListing,
});

function EditListing() {
  const { id } = Route.useParams();
  const { auth } = useAuth();
  const client = useQueryClient();
  const navigate = useNavigate();
  const listing = useQuery({
    queryKey: ["my-listing", id, auth?.userId],
    enabled: Boolean(auth?.userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listings")
        .select("id,title,description,price_iqd,status,seller_id,ownership_confirmed")
        .eq("id", id)
        .eq("seller_id", auth!.userId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!listing.data) return;
    setTitle(listing.data.title);
    setDescription(listing.data.description);
    setPrice(String(listing.data.price_iqd));
  }, [listing.data]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || !listing.data) return;
    const priceIqd = Number(price);
    if (!Number.isSafeInteger(priceIqd) || priceIqd < 1 || priceIqd > 1_000_000_000) {
      toast.error("أدخل سعراً صحيحاً بالدينار العراقي.");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("listings")
      .update({
        title: title.trim(),
        description: description.trim(),
        price_iqd: priceIqd,
        ownership_confirmed: true,
      })
      .eq("id", id)
      .eq("seller_id", auth.userId);
    setBusy(false);
    if (error) {
      toast.error(errorText(error.message));
      return;
    }
    await client.invalidateQueries({ queryKey: ["my-listing", id] });
    await client.invalidateQueries({ queryKey: ["market"] });
    toast.success("تم تحديث الإعلان وإرساله للمراجعة من جديد.");
    void navigate({ to: "/account" });
  }

  if (listing.isPending) return <LoadingBlock />;
  if (listing.error || !listing.data)
    return <ErrorNote message="الإعلان غير موجود أو لا تملك صلاحية تعديله." />;
  const blocked = listing.data.status === "reserved" || listing.data.status === "sold";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageTitle title="تعديل حساب اللعبة" hint="أي تعديل يعيد الإعلان إلى مراجعة الإدارة." />
      <div className={`${cardClass} flex items-center justify-between gap-3`}>
        <div>
          <p className="text-xs text-muted-foreground">حالة الإعلان الحالية</p>
          <p className="mt-2">
            <StatusBadge {...LISTING_STATUS[listing.data.status]} />
          </p>
        </div>
        <span className="text-xs text-muted-foreground">لا تعدّل إعلاناً مباعاً أو محجوزاً لصفقة</span>
      </div>
      {blocked ? (
        <div className={`${cardClass} border-warning/40 bg-warning/5 text-sm leading-6`}>
          هذا الإعلان مرتبط بصفقة أو تم بيعه، لذلك لا يمكن تعديله.
        </div>
      ) : (
        <form onSubmit={(event) => void submit(event)} className={`${cardClass} space-y-4`}>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">عنوان الحساب واللعبة</span>
            <input
              required
              minLength={2}
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">الوصف</span>
            <textarea
              maxLength={5000}
              rows={6}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className={fieldClass}
              placeholder="لا تضع كلمات المرور أو رموز التحقق."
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
            />
          </label>
          <p className="text-xs leading-6 text-muted-foreground">
            لا تُعدّل أو تنشر بيانات الدخول. تأكد من سماح ناشر اللعبة بنقل الحساب.
          </p>
          <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl">
            {busy ? "جارٍ الحفظ..." : "حفظ وإرسال للمراجعة"}
          </Button>
        </form>
      )}
    </div>
  );
}
