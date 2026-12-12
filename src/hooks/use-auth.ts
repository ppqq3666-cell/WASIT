import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Perm = "listings" | "users" | "deals" | "disputes";
export const AUTH_KEY = ["auth"] as const;

export type AuthInfo = {
  userId: string;
  email: string | null;
  displayName: string;
  isBanned: boolean;
  roles: string[];
  perms: string[];
};

async function fetchAuth(): Promise<AuthInfo | null> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  const [profile, roles, perms] = await Promise.all([
    supabase.from("profiles").select("display_name,is_banned").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
    supabase.from("admin_permissions").select("permission").eq("user_id", user.id),
  ]);
  return {
    userId: user.id,
    email: user.email ?? null,
    displayName: profile.data?.display_name ?? "مستخدم",
    isBanned: profile.data?.is_banned ?? false,
    roles: (roles.data ?? []).map((r) => r.role),
    perms: (perms.data ?? []).map((p) => p.permission),
  };
}

/** Roles here only decide what the interface shows; the database enforces every permission. */
export function useAuth() {
  const query = useQuery({ queryKey: AUTH_KEY, queryFn: fetchAuth, staleTime: 5 * 60_000 });
  const auth = query.data ?? null;
  const isSuper = auth?.roles.includes("super_admin") ?? false;
  const isAdmin = auth?.roles.includes("admin") ?? false;
  return {
    loading: query.isPending,
    auth,
    isSuper,
    isStaff: isSuper || isAdmin,
    can: (perm: Perm) => isSuper || (isAdmin && (auth?.perms.includes(perm) ?? false)),
  };
}
