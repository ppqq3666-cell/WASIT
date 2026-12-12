import { Link } from "@tanstack/react-router";
import { Handshake, Home, LayoutDashboard, MessageCircle, PlusCircle, User } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/hooks/use-auth";
import { LogoMark } from "./wasit";

const nav = [
  { to: "/", label: "الرئيسية", icon: Home },
  { to: "/deals", label: "صفقاتي", icon: Handshake },
  { to: "/sell", label: "بيع", icon: PlusCircle },
  { to: "/messages", label: "الرسائل", icon: MessageCircle },
  { to: "/account", label: "حسابي", icon: User },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { auth, loading, isStaff } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto grid h-14 max-w-5xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4">
          <Link to="/" className="flex shrink-0 items-center gap-2 text-primary">
            <LogoMark />
            <span className="text-xl font-extrabold text-foreground">
              وسيط <span className="text-primary text-glow">WASIT</span>
            </span>
          </Link>
          <nav className="hidden items-center justify-center gap-1 md:flex" aria-label="التنقل الرئيسي">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-accent-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="col-start-3 flex items-center gap-2">
            {isStaff ? (
              <Link
                to="/admin"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/40 px-3 text-sm font-bold text-primary"
              >
                <LayoutDashboard className="size-4" />
                <span className="hidden sm:inline">لوحة التحكم</span>
                <span className="sm:hidden">الإدارة</span>
              </Link>
            ) : null}
            {loading ? (
              <span className="h-9 w-16 animate-pulse rounded-lg bg-muted" />
            ) : auth ? (
              <Link
                to="/account"
                className="hidden h-9 max-w-36 items-center truncate rounded-lg bg-secondary px-3 text-sm font-medium md:inline-flex"
              >
                {auth.displayName}
              </Link>
            ) : (
              <Link
                to="/auth"
                className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground"
              >
                دخول
              </Link>
            )}
          </div>
        </div>
        {auth?.isBanned ? (
          <p className="bg-destructive px-4 py-2 text-center text-sm font-bold text-destructive-foreground">
            حسابك محظور من الإدارة. لا يمكنك النشر أو الشراء أو المراسلة.
          </p>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 md:pb-12">{children}</main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-md md:hidden"
        aria-label="التنقل السفلي"
      >
        <div className="mx-auto grid max-w-md grid-cols-5">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground data-[status=active]:text-primary"
            >
              <item.icon className={item.to === "/sell" ? "size-6 text-primary" : "size-5"} />
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
