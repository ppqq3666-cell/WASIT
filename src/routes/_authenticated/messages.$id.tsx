import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/wasit";

export const Route = createFileRoute("/_authenticated/messages/$id")({
  head: () => ({ meta: [{ title: "المحادثة — وسيط WASIT" }, { name: "robots", content: "noindex" }] }),
  component: () => <EmptyState title="المحادثة" hint="هذا القسم لم يكتمل بناؤه بعد." />,
});
