import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/wasit";

export const Route = createFileRoute("/_authenticated/edit-listing/$id")({
  head: () => ({ meta: [{ title: "تعديل الإعلان — وسيط WASIT" }, { name: "robots", content: "noindex" }] }),
  component: () => <EmptyState title="تعديل الإعلان" hint="هذا القسم لم يكتمل بناؤه بعد." />,
});
