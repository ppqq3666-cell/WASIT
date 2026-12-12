import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { MessageCircle, MessageSquareText } from "lucide-react";
import { EmptyState, ErrorNote, LoadingBlock, PageTitle, cardClass } from "@/components/wasit";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/messages/")({
  head: () => ({
    meta: [{ title: "الرسائل — وسيط WASIT" }, { name: "robots", content: "noindex" }],
  }),
  component: MessagesInbox,
});

function MessagesInbox() {
  const { auth } = useAuth();
  const query = useQuery({
    queryKey: ["conversations", auth?.userId],
    enabled: Boolean(auth?.userId),
    queryFn: async () => {
      const { data: conversations, error } = await supabase
        .from("conversations")
        .select("id,listing_title,last_message_at,buyer_id,seller_id")
        .or(`buyer_id.eq.${auth!.userId},seller_id.eq.${auth!.userId}`)
        .order("last_message_at", { ascending: false });
      if (error) throw error;
      const rows = conversations ?? [];
      if (!rows.length) return [];
      const { data: messages } = await supabase
        .from("messages")
        .select("conversation_id,body,sender_id,created_at")
        .in(
          "conversation_id",
          rows.map((row) => row.id),
        )
        .order("created_at", { ascending: false });
      const latest = new Map<string, { body: string; sender_id: string; created_at: string }>();
      for (const message of messages ?? [])
        if (!latest.has(message.conversation_id)) latest.set(message.conversation_id, message);
      return rows.map((conversation) => ({
        ...conversation,
        latest: latest.get(conversation.id) ?? null,
      }));
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageTitle title="الرسائل" hint="تواصل مع الطرف الآخر حول الإعلان والصفقة." />
      <div className={`${cardClass} flex items-start gap-3 border-warning/30 bg-warning/5`}>
        <MessageSquareText className="mt-0.5 size-5 shrink-0 text-warning" />
        <p className="text-xs leading-6 text-muted-foreground">
          لا ترسل كلمات المرور أو رموز التحقق أو معلومات الاسترداد في المحادثة. لا تعتمد على صورة
          إيصال وحدها كتأكيد للدفع.
        </p>
      </div>
      {query.isPending ? (
        <LoadingBlock />
      ) : query.error ? (
        <ErrorNote message="تعذّر تحميل الرسائل." />
      ) : !query.data?.length ? (
        <EmptyState
          title="لا توجد محادثات بعد"
          hint="عندما تراسل بائعاً من صفحة حساب لعبة، ستظهر محادثتك هنا."
          action={
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground"
            >
              <MessageCircle className="size-4" />
              تصفّح السوق
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {query.data.map((conversation) => (
            <Link
              key={conversation.id}
              to="/messages/$id"
              params={{ id: conversation.id }}
              className={`${cardClass} flex items-center gap-3 transition hover:border-primary/50 hover:shadow-md`}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <MessageCircle className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold">{conversation.listing_title}</span>
                <span className="mt-1 block truncate text-sm text-muted-foreground">
                  {conversation.latest
                    ? `${conversation.latest.sender_id === auth?.userId ? "أنت: " : ""}${conversation.latest.body}`
                    : "ابدأ المحادثة"}
                </span>
              </span>
              <span className="shrink-0 text-[11px] text-muted-foreground">
                {formatDate(conversation.latest?.created_at ?? conversation.last_message_at)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
