import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/wasit";

export const Route = createFileRoute("/_authenticated/sell")({
  head: () => ({ meta: [{ title: "إضافة إعلان — وسيط WASIT" }, { name: "robots", content: "noindex" }] }),
  component: () => <EmptyState title="إضافة إعلان" hint="هذا القسم لم يكتمل بناؤه بعد." />,
});
