import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/wasit";

export const Route = createFileRoute("/_authenticated/deals/")({
  head: () => ({ meta: [{ title: "صفقاتي — وسيط WASIT" }, { name: "robots", content: "noindex" }] }),
  component: () => <EmptyState title="صفقاتي" hint="هذا القسم لم يكتمل بناؤه بعد." />,
});
