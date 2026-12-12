import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/wasit";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "لوحة التحكم — وسيط WASIT" }, { name: "robots", content: "noindex" }] }),
  component: () => <EmptyState title="لوحة التحكم" hint="هذا القسم لم يكتمل بناؤه بعد." />,
});
