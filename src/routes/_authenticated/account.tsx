import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageTitle, cardClass } from "@/components/wasit";
import { Button } from "@/components/ui/button";
import { AUTH_KEY, useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "حسابي — وسيط WASIT" }, { name: "robots", content: "noindex" }] }),
  component: Account,
});

function Account() {
  const { auth, isSuper, isStaff } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    queryClient.setQueryData(AUTH_KEY, null);
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="mx-auto max-w-md">
      <PageTitle title="حسابي" />
      <div className={cardClass}>
        <p className="text-lg font-bold">{auth?.displayName ?? "..."}</p>
        <p className="mt-1 text-sm text-muted-foreground" dir="ltr">
          {auth?.email}
        </p>
        <p className="mt-3 text-sm font-bold text-primary">
          {isSuper ? "مدير عام" : isStaff ? "أدمن" : "مستخدم"}
        </p>
      </div>
      <Button variant="outline" className="mt-4 h-11 w-full rounded-xl" onClick={() => void signOut()}>
        تسجيل الخروج
      </Button>
    </div>
  );
}
