import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/wasit";

export const Route = createFileRoute("/_authenticated/deals/$id")({
  head: () => ({ meta: [{ title: "تفاصيل الصفقة — وسيط WASIT" }, { name: "robots", content: "noindex" }] }),
  component: () => <EmptyState title="تفاصيل الصفقة" hint="هذا القسم لم يكتمل بناؤه بعد." />,
});
