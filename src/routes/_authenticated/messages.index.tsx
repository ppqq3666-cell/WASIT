import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/wasit";

export const Route = createFileRoute("/_authenticated/messages/")({
  head: () => ({ meta: [{ title: "الرسائل — وسيط WASIT" }, { name: "robots", content: "noindex" }] }),
  component: () => <EmptyState title="الرسائل" hint="هذا القسم لم يكتمل بناؤه بعد." />,
});
