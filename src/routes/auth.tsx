import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LogoMark, fieldClass } from "@/components/wasit";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { errorText } from "@/lib/format";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — وسيط WASIT" },
      { name: "description", content: "سجّل الدخول أو أنشئ حساباً في وسيط WASIT لبيع وشراء المنتجات الرقمية بأمان." },
      { property: "og:title", content: "تسجيل الدخول — وسيط WASIT" },
      { property: "og:description", content: "أنشئ حسابك وابدأ البيع والشراء عبر الوسيط." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const { auth } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (auth) void navigate({ to: "/", replace: true });
  }, [auth, navigate]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) toast.error(errorText(error.message));
    } else if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin, data: { display_name: name.trim() } },
      });
      if (error) toast.error(errorText(error.message));
      else if (!data.session) setNotice("أرسلنا رابط تأكيد إلى بريدك. افتحه لتفعيل حسابك ثم سجّل الدخول.");
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) toast.error(errorText(error.message));
      else setNotice("إن كان البريد مسجّلاً فستصلك رسالة لإعادة تعيين كلمة المرور.");
    }
    setBusy(false);
  }

  async function social(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) toast.error("تعذّر تسجيل الدخول، حاول مجدداً");
  }

  const tab = (m: Mode, label: string) => (
    <button
      type="button"
      onClick={() => {
        setMode(m);
        setNotice(null);
      }}
      className={`h-10 rounded-lg text-sm font-bold transition-colors ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-sm py-4">
      <div className="mb-6 text-center">
        <LogoMark className="mx-auto size-12 text-primary" />
        <h1 className="mt-3 text-2xl font-extrabold">
          {mode === "forgot" ? "استعادة كلمة المرور" : "أهلاً بك في وسيط"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">بيع وشراء آمن للمنتجات الرقمية</p>
      </div>

      {mode !== "forgot" ? (
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-1">
          {tab("signin", "تسجيل الدخول")}
          {tab("signup", "حساب جديد")}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-3">
        {mode === "signup" ? (
          <label className="block text-sm font-medium">
            الاسم الظاهر
            <input
              className={`${fieldClass} mt-1`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={50}
              autoComplete="nickname"
            />
          </label>
        ) : null}
        <label className="block text-sm font-medium">
          البريد الإلكتروني
          <input
            className={`${fieldClass} mt-1`}
            type="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
        {mode !== "forgot" ? (
          <label className="block text-sm font-medium">
            كلمة المرور
            <input
              className={`${fieldClass} mt-1`}
              type="password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
          </label>
        ) : null}

        {notice ? (
          <p className="rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-sm text-primary">{notice}</p>
        ) : null}

        <Button type="submit" disabled={busy} className="h-11 w-full rounded-xl text-base font-bold">
          {mode === "signin" ? "دخول" : mode === "signup" ? "إنشاء الحساب" : "أرسل رابط الاستعادة"}
        </Button>

        <button
          type="button"
          className="block w-full text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
          onClick={() => {
            setMode(mode === "forgot" ? "signin" : "forgot");
            setNotice(null);
          }}
        >
          {mode === "forgot" ? "العودة لتسجيل الدخول" : "نسيت كلمة المرور؟"}
        </button>
      </form>

      {mode !== "forgot" ? (
        <>
          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            أو
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void social("google")}
              className="h-11 w-full gap-2.5 rounded-xl border-[#8E918F] bg-[#131314] text-sm font-medium text-[#E3E3E3] hover:bg-[#1f1f20] hover:text-[#E3E3E3]"
            >
              <GoogleLogo />
              المتابعة عبر Google
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void social("lovable")}
              className="h-11 w-full gap-2.5 rounded-xl text-sm font-medium"
            >
              <LovableMark className="size-[18px]" />
              المتابعة عبر Lovable
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
