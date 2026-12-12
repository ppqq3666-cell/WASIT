import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  BadgeCheck,
  CircleAlert,
  ClipboardCheck,
  LayoutDashboard,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ConfirmButton,
  EmptyState,
  ErrorNote,
  LoadingBlock,
  PageTitle,
  StatusBadge,
  cardClass,
  fieldClass,
} from "@/components/wasit";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { errorText, formatIQD, LISTING_STATUS } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [{ title: "لوحة الإدارة — وسيط WASIT" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPage,
});

type AdminStats = {
  users?: number;
  banned_users?: number;
  listings_pending?: number;
  listings_approved?: number;
  listings_total?: number;
  deals_total?: number;
  deals_active?: number;
  deals_completed?: number;
  payments_waiting?: number;
  disputes_open?: number;
  volume_iqd?: number;
  earnings_iqd?: number;
};

function AdminPage() {
  const { auth, isStaff, can } = useAuth();
  const client = useQueryClient();
  const [reason, setReason] = useState<Record<string, string>>({});
  const stats = useQuery({
    queryKey: ["admin-stats"],
    enabled: isStaff,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_admin_stats");
      if (error) throw error;
      return (data ?? {}) as AdminStats;
    },
  });
  const pending = useQuery({
    queryKey: ["admin-pending-listings"],
    enabled: can("listings"),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listings")
        .select("id,title,description,price_iqd,created_at,seller_id,status")
        .eq("status", "pending")
        .order("created_at", { ascending: true })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });
  const users = useQuery({
    queryKey: ["admin-users"],
    enabled: can("users"),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_users");
      if (error) throw error;
      return data ?? [];
    },
  });

  async function review(id: string, approve: boolean) {
    const note = reason[id]?.trim() ?? "";
    if (!approve && note.length < 5) {
      toast.error("اكتب سبب الرفض (5 أحرف على الأقل).");
      return;
    }
    const { error } = await supabase
      .from("listings")
      .update({
        status: approve ? "approved" : "rejected",
        rejection_reason: approve ? null : note,
      })
      .eq("id", id);
    if (error) {
      toast.error(errorText(error.message));
      return;
    }
    toast.success(approve ? "تم نشر الإعلان." : "تم رفض الإعلان مع تسجيل السبب.");
    setReason((current) => ({ ...current, [id]: "" }));
    await Promise.all([
      client.invalidateQueries({ queryKey: ["admin-pending-listings"] }),
      client.invalidateQueries({ queryKey: ["admin-stats"] }),
      client.invalidateQueries({ queryKey: ["market"] }),
    ]);
  }

  async function setBanned(userId: string, banned: boolean) {
    const { error } = await supabase.rpc("set_user_ban", {
      _user_id: userId,
      _banned: banned,
      ...(banned ? { _reason: "مخالفة سياسات السوق" } : {}),
    });
    if (error) {
      toast.error(errorText(error.message));
      return;
    }
    toast.success(banned ? "تم حظر الحساب." : "تم رفع الحظر.");
    await Promise.all([
      client.invalidateQueries({ queryKey: ["admin-users"] }),
      client.invalidateQueries({ queryKey: ["admin-stats"] }),
    ]);
  }

  if (!isStaff)
    return (
      <EmptyState
        title="هذه الصفحة لفريق الإدارة"
        hint="إذا كنت تعتقد أن هذا خطأ، تواصل مع المدير العام."
      />
    );
  const statCards = [
    { label: "مستخدمون", value: stats.data?.users, icon: Users },
    {
      label: "إعلانات بانتظار المراجعة",
      value: stats.data?.listings_pending,
      icon: ClipboardCheck,
    },
    { label: "صفقات جارية", value: stats.data?.deals_active, icon: Activity },
    { label: "شكاوى مفتوحة", value: stats.data?.disputes_open, icon: CircleAlert },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageTitle
        title="مركز الإدارة"
        hint={`مرحباً ${auth?.displayName ?? ""} — مؤشرات تشغيل WASIT`}
      />
      {stats.error ? <ErrorNote message="تعذر تحميل مؤشرات الإدارة." /> : null}
      {stats.isPending ? (
        <LoadingBlock />
      ) : (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {statCards.map((item) => (
            <div key={item.label} className={cardClass}>
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <item.icon className="size-5" />
              </span>
              <p className="mt-4 text-xs text-muted-foreground">{item.label}</p>
              <p className="mt-1 text-2xl font-black tabular-nums">{item.value ?? 0}</p>
            </div>
          ))}
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        {can("listings") ? (
          <section className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-lg font-extrabold">مراجعة الإعلانات</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  راجع المحتوى وسياسة نقل الحساب قبل النشر.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => void pending.refetch()}>
                <RefreshCw className="size-4" />
                تحديث
              </Button>
            </div>
            {pending.isPending ? (
              <LoadingBlock />
            ) : pending.error ? (
              <ErrorNote message="تعذر تحميل قائمة المراجعة." />
            ) : pending.data?.length ? (
              pending.data.map((listing) => (
                <article key={listing.id} className={`${cardClass} space-y-3`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold">{listing.title}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        بائع: {listing.seller_id.slice(0, 8)} ·{" "}
                        {new Date(listing.created_at).toLocaleDateString("ar-IQ")}
                      </p>
                    </div>
                    <StatusBadge {...LISTING_STATUS[listing.status]} />
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
                    {listing.description || "لا يوجد وصف."}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-primary">
                      {formatIQD(listing.price_iqd)}
                    </span>
                    <Link
                      to="/listing/$id"
                      params={{ id: listing.id }}
                      className="text-xs font-bold text-primary hover:underline"
                    >
                      معاينة الإعلان
                    </Link>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold">سبب الرفض عند الحاجة</span>
                    <input
                      value={reason[listing.id] ?? ""}
                      onChange={(event) =>
                        setReason((current) => ({ ...current, [listing.id]: event.target.value }))
                      }
                      maxLength={500}
                      className={fieldClass}
                      placeholder="اكتب السبب للمستخدم"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <ConfirmButton
                      className="rounded-xl"
                      title="نشر هذا الإعلان؟"
                      description="تأكد أن المحتوى يخص حساب لعبة وأن نقله مسموح حسب سياسة الناشر."
                      confirmLabel="نشر الإعلان"
                      onConfirm={() => review(listing.id, true)}
                    >
                      <BadgeCheck className="size-4" />
                      موافقة
                    </ConfirmButton>
                    <Button
                      variant="outline"
                      className="rounded-xl"
                      onClick={() => void review(listing.id, false)}
                    >
                      رفض مع السبب
                    </Button>
                  </div>
                </article>
              ))
            ) : (
              <EmptyState
                title="قائمة المراجعة فارغة"
                hint="لا توجد إعلانات بانتظار الموافقة حالياً."
              />
            )}
          </section>
        ) : (
          <section className={cardClass}>
            <h2 className="font-extrabold">صلاحيات الإدارة</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              لا تملك صلاحية مراجعة الإعلانات. يمكن للمدير العام تعديل صلاحيات لوحة الإدارة.
            </p>
          </section>
        )}

        <div className="space-y-4">
          <section className={`${cardClass} space-y-3`}>
            <h2 className="font-extrabold">ملخص النشاط</h2>
            {stats.isPending ? (
              <p className="text-sm text-muted-foreground">جارٍ التحميل...</p>
            ) : (
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">إعلانات منشورة</dt>
                  <dd className="font-bold">{stats.data?.listings_approved ?? 0}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">صفقات مكتملة</dt>
                  <dd className="font-bold">{stats.data?.deals_completed ?? 0}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">دفعات بانتظار التأكيد</dt>
                  <dd className="font-bold">{stats.data?.payments_waiting ?? 0}</dd>
                </div>
                {typeof stats.data?.volume_iqd === "number" ? (
                  <div className="flex justify-between gap-2 border-t border-border pt-3">
                    <dt className="text-muted-foreground">حجم الصفقات المكتملة</dt>
                    <dd className="font-bold">{formatIQD(stats.data.volume_iqd)}</dd>
                  </div>
                ) : null}
              </dl>
            )}
          </section>
          {can("users") ? (
            <section className={`${cardClass} space-y-3`}>
              <h2 className="font-extrabold">إدارة المستخدمين</h2>
              {users.isPending ? (
                <LoadingBlock />
              ) : users.error ? (
                <ErrorNote message="تعذر تحميل المستخدمين." />
              ) : (
                <div className="max-h-[520px] space-y-2 overflow-y-auto">
                  {(users.data ?? []).slice(0, 20).map((user) => (
                    <div
                      key={user.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-surface p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{user.display_name}</p>
                        <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                          {user.email}
                        </p>
                      </div>
                      {user.id !== auth?.userId ? (
                        <Button
                          size="sm"
                          variant={user.is_banned ? "outline" : "destructive"}
                          onClick={() => void setBanned(user.id, !user.is_banned)}
                        >
                          {user.is_banned ? "رفع الحظر" : "حظر"}
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : null}
          <div className={`${cardClass} flex items-start gap-3 border-warning/30 bg-warning/5`}>
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-warning" />
            <p className="text-xs leading-6 text-muted-foreground">
              راجع الدفع خارج التطبيق قبل تأكيده، ولا تسجل الصرف حتى تنفّذ التحويل للبائع يدوياً.
              القرارات الإدارية تُسجل في سجل النشاط.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
