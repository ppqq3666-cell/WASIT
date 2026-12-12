import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { ArrowRight, MessageCircle, Send, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ErrorNote, LoadingBlock, PageTitle, cardClass, fieldClass } from "@/components/wasit";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { errorText, formatDate } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const Route = createFileRoute("/_authenticated/messages/$id")({
  validateSearch: (search: Record<string, unknown>) => search,
  beforeLoad: ({ params }) => {
    if (!UUID.test(params.id)) throw notFound();
  },
  head: () => ({
    meta: [{ title: "المحادثة — وسيط WASIT" }, { name: "robots", content: "noindex" }],
  }),
  component: ConversationPage,
});

function ConversationPage() {
  const { id } = Route.useParams();
  const { auth } = useAuth();
  const client = useQueryClient();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const conversation = useQuery({
    queryKey: ["conversation", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("id,listing_title,buyer_id,seller_id,listing_id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });
  const messages = useQuery({
    queryKey: ["messages", id],
    enabled: Boolean(conversation.data),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id,conversation_id,sender_id,body,created_at")
        .eq("conversation_id", id)
        .order("created_at", { ascending: true })
        .limit(300);
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel(`conversation-${id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${id}`,
        },
        () => {
          void client.invalidateQueries({ queryKey: ["messages", id] });
          void client.invalidateQueries({ queryKey: ["conversations"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [client, id]);

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages.data?.length]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = body.trim();
    if (!auth || !clean) return;
    setBusy(true);
    const { error } = await supabase
      .from("messages")
      .insert({ conversation_id: id, sender_id: auth.userId, body: clean });
    setBusy(false);
    if (error) {
      toast.error(errorText(error.message));
      return;
    }
    setBody("");
    await Promise.all([
      client.invalidateQueries({ queryKey: ["messages", id] }),
      client.invalidateQueries({ queryKey: ["conversations"] }),
    ]);
  }

  if (conversation.isPending) return <LoadingBlock />;
  if (conversation.error || !conversation.data)
    return <ErrorNote message="المحادثة غير متاحة أو لا تملك صلاحية عرضها." />;
  const isParticipant =
    conversation.data.buyer_id === auth?.userId || conversation.data.seller_id === auth?.userId;
  if (!isParticipant) return <ErrorNote message="لا يمكنك فتح هذه المحادثة." />;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle title="المحادثة" hint={conversation.data.listing_title} />
        <Link
          to="/messages"
          className="mb-5 inline-flex items-center gap-1 text-sm font-bold text-primary"
        >
          <ArrowRight className="size-4" />
          الرسائل
        </Link>
      </div>
      <div className={`${cardClass} flex items-start gap-3 border-warning/30 bg-warning/5`}>
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" />
        <p className="text-xs leading-6 text-muted-foreground">
          احمِ حسابك: لا ترسل كلمة المرور أو البريد أو رموز التحقق في الدردشة. لا تحول المال خارج
          تعليمات الوسيط. يتم التحقق من الدفع يدوياً.
        </p>
      </div>
      <section
        className={`${cardClass} flex min-h-[50vh] flex-col p-3 sm:p-5`}
        aria-label="سجل المحادثة"
      >
        <div className="flex-1 space-y-3 overflow-y-auto pb-4">
          {messages.isPending ? (
            <LoadingBlock />
          ) : messages.error ? (
            <ErrorNote message="تعذّر تحميل رسائل المحادثة." />
          ) : messages.data?.length ? (
            messages.data.map((message) => {
              const mine = message.sender_id === auth?.userId;
              return (
                <div key={message.id} className={`flex ${mine ? "justify-start" : "justify-end"}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 sm:max-w-[75%] ${mine ? "rounded-tr-sm bg-primary text-primary-foreground" : "rounded-tl-sm bg-surface text-foreground"}`}
                  >
                    <p className="whitespace-pre-wrap break-words text-sm leading-6">
                      {message.body}
                    </p>
                    <time
                      className={`mt-1 block text-[10px] ${mine ? "text-primary-foreground/70" : "text-muted-foreground"}`}
                    >
                      {formatDate(message.created_at)}
                    </time>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <MessageCircle className="size-7" />
              </span>
              <p className="mt-4 font-bold">ابدأ المحادثة</p>
              <p className="mt-1 text-sm text-muted-foreground">
                اتفقا على تفاصيل حساب اللعبة دون مشاركة بيانات الدخول.
              </p>
            </div>
          )}
          <div ref={bottom} />
        </div>
        <form
          onSubmit={(event) => void send(event)}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-t border-border pt-3"
        >
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={2000}
            rows={2}
            className={`${fieldClass} min-h-12 resize-y`}
            placeholder="اكتب رسالة عن الحساب أو الصفقة..."
            aria-label="رسالتك"
          />
          <Button
            type="submit"
            disabled={busy || !body.trim()}
            className="h-12 rounded-xl px-4"
            aria-label="إرسال الرسالة"
          >
            <Send className="size-4" />
            <span className="hidden sm:inline">إرسال</span>
          </Button>
        </form>
      </section>
    </div>
  );
}
