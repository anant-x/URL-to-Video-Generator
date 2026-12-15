"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { ArrowRight, Loader2, LockKeyhole, Mail, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

type AuthMode = "sign_in" | "sign_up";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("sign_in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nextPath, setNextPath] = useState("/generate");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");

    if (next?.startsWith("/")) {
      setNextPath(next);
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setIsSubmitting(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const credentials = {
        email: email.trim(),
        password
      };
      const result =
        mode === "sign_in"
          ? await supabase.auth.signInWithPassword(credentials)
          : await supabase.auth.signUp({
              ...credentials,
              options: {
                emailRedirectTo: `${window.location.origin}${nextPath}`
              }
            });

      if (result.error) {
        throw result.error;
      }

      if (result.data.session) {
        router.replace(nextPath);
        router.refresh();
        return;
      }

      setMessage("Check your email, then come back here to sign in.");
      setMode("sign_in");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not sign in.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="rounded-2xl border border-black/10 bg-white p-6 shadow-soft sm:p-8" onSubmit={handleSubmit}>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#1f7a4b] text-white">
          {mode === "sign_in" ? <LockKeyhole className="h-5 w-5" aria-hidden="true" /> : <UserPlus className="h-5 w-5" aria-hidden="true" />}
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9a5b13]">Supabase Auth</p>
          <h1 className="text-2xl font-semibold text-[#17201c] sm:text-3xl">
            {mode === "sign_in" ? "Sign in" : "Create account"}
          </h1>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 rounded-lg border border-[#cbd5ce] bg-[#f7f8f4] p-1">
        <button
          className={`min-h-10 rounded-md text-sm font-semibold transition ${
            mode === "sign_in" ? "bg-white text-[#17201c] shadow-sm" : "text-[#5b675f] hover:text-[#17201c]"
          }`}
          disabled={isSubmitting}
          onClick={() => setMode("sign_in")}
          type="button"
        >
          Sign in
        </button>
        <button
          className={`min-h-10 rounded-md text-sm font-semibold transition ${
            mode === "sign_up" ? "bg-white text-[#17201c] shadow-sm" : "text-[#5b675f] hover:text-[#17201c]"
          }`}
          disabled={isSubmitting}
          onClick={() => setMode("sign_up")}
          type="button"
        >
          Sign up
        </button>
      </div>

      <div className="mt-6 space-y-5">
        <label className="block">
          <span className="text-sm font-medium text-[#344139]">Email</span>
          <div className="mt-2 flex min-h-12 items-center gap-3 rounded-lg border border-[#cbd5ce] bg-white px-4 focus-within:border-[#1f8a56] focus-within:ring-4 focus-within:ring-[#ccebdc]">
            <Mail className="h-4 w-4 text-[#6d776f]" aria-hidden="true" />
            <input
              autoComplete="email"
              className="min-h-11 flex-1 bg-transparent text-base text-[#17201c] outline-none placeholder:text-[#879189]"
              disabled={isSubmitting}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              type="email"
              value={email}
            />
          </div>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-[#344139]">Password</span>
          <div className="mt-2 flex min-h-12 items-center gap-3 rounded-lg border border-[#cbd5ce] bg-white px-4 focus-within:border-[#1f8a56] focus-within:ring-4 focus-within:ring-[#ccebdc]">
            <LockKeyhole className="h-4 w-4 text-[#6d776f]" aria-hidden="true" />
            <input
              autoComplete={mode === "sign_in" ? "current-password" : "new-password"}
              className="min-h-11 flex-1 bg-transparent text-base text-[#17201c] outline-none placeholder:text-[#879189]"
              disabled={isSubmitting}
              minLength={6}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimum 6 characters"
              required
              type="password"
              value={password}
            />
          </div>
        </label>
      </div>

      {message ? (
        <div className="mt-5 rounded-lg border border-[#cbd5ce] bg-[#f7f8f4] px-4 py-3 text-sm text-[#344139]">
          {message}
        </div>
      ) : null}

      {error ? (
        <div className="mt-5 rounded-lg border border-[#edc8b8] bg-[#fff6f1] px-4 py-3 text-sm text-[#7d2d12]">
          {error}
        </div>
      ) : null}

      <button
        className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1f7a4b] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17633c] focus:outline-none focus:ring-2 focus:ring-[#1f7a4b] focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#91ad9e]"
        disabled={isSubmitting || !email.trim() || password.length < 6}
        type="submit"
      >
        {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        {mode === "sign_in" ? "Continue" : "Create account"}
      </button>
    </form>
  );
}
