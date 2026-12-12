import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { fieldClass } from "@/components/wasit";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { errorText } from "@/lib/format";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "كلمة مرور جديدة — وسيط WASIT" },
      { name: "description", content: "عيّن كلمة مرور جديدة لحسابك في وسيط WASIT." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "كلمة مرور جديدة — وسيط WASIT" },
      { property: "og:description", content: "عيّن كلمة مرور جديدة لحسابك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(errorText(error.message));
      return;
    }
    toast.success("تم تغيير كلمة المرور");
    void navigate({ to: "/", replace: true });
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-sm space-y-4 py-6">
      <h1 className="text-2xl font-extrabold">كلمة مرور جديدة</h1>
      <p className="text-sm text-muted-foreground">افتح هذه الصفحة من الرابط المرسل إلى بريدك ثم اكتب كلمة المرور الجديدة.</p>
      <label className="block text-sm font-medium">
        كلمة المرور الجديدة
        <input
          className={`${fieldClass} mt-1`}
          type="password"
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          autoComplete="new-password"
        />
      </label>
      <Button type="submit" disabled={busy} className="h-11 w-full rounded-xl font-bold">
        حفظ
      </Button>
    </form>
  );
}
