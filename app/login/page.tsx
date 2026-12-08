"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Instagram,
  Sparkles,
  ArrowRight,
  Mail,
  Lock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ChevronLeft,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const nextUrl =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\")
      ? rawNext
      : "/dashboard";
  const urlError = searchParams.get("error");

  const [authMode, setAuthMode] = useState<"magic-link" | "password">("magic-link");
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const formatErrorMessage = (msg: string) => {
    if (msg.includes("Unsupported provider") || msg.includes("provider is not enabled") || msg.includes("validation_failed")) {
      return "Google OAuth is not enabled in your Supabase project yet. Please use the Magic Link or Password tab below to sign in, or enable Google under Authentication > Providers in your Supabase Dashboard.";
    }
    return msg;
  };

  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    urlError ? { type: "error", text: formatErrorMessage(urlError) } : null
  );

  const supabase = createClient();

  const handleGoogleLogin = async () => {
    try {
      setIsGoogleLoading(true);
      setMessage(null);
      const redirectOrigin = typeof window !== "undefined" ? window.location.origin : "https://viralokit.vercel.app";
      const redirectUri = `${redirectOrigin}/api/auth/callback?next=${encodeURIComponent(nextUrl)}`;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUri,
        },
      });

      if (error) {
        setMessage({ type: "error", text: formatErrorMessage(error.message) });
        setIsGoogleLoading(false);
      }
      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to initiate Google sign in";
      setMessage({ type: "error", text: formatErrorMessage(errorMessage) });
      setIsGoogleLoading(false);
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    try {
      setIsLoading(true);
      setMessage(null);
      const redirectOrigin = typeof window !== "undefined" ? window.location.origin : "https://viralokit.vercel.app";
      const redirectUri = `${redirectOrigin}/api/auth/callback?next=${encodeURIComponent(nextUrl)}`;

      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: redirectUri,
        },
      });

      if (error) {
        setMessage({ type: "error", text: error.message });
      } else {
        setMessage({
          type: "success",
          text: `Check your inbox! We've sent a secure login link to ${email}.`,
        });
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to send magic link";
      setMessage({ type: "error", text: errorMessage });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    try {
      setIsLoading(true);
      setMessage(null);

      if (isSignUp) {
        const redirectOrigin = typeof window !== "undefined" ? window.location.origin : "https://viralokit.vercel.app";
        const redirectUri = `${redirectOrigin}/api/auth/callback?next=${encodeURIComponent(nextUrl)}`;

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectUri,
          },
        });

        if (error) {
          setMessage({ type: "error", text: error.message });
        } else if (data.session) {
          try {
            const accRes = await fetch("/api/meta/account?fast=1");
            const accData = await accRes.json();
            if (!accData?.connected) {
              router.push("/connect");
              return;
            }
          } catch {}
          router.push(nextUrl);
        } else {
          setMessage({
            type: "success",
            text: "Account created! Please check your email to confirm your account.",
          });
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          setMessage({ type: "error", text: error.message });
        } else {
          try {
            const accRes = await fetch("/api/meta/account?fast=1");
            const accData = await accRes.json();
            if (!accData?.connected) {
              router.push("/connect");
              return;
            }
          } catch {}
          router.push(nextUrl);
        }
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Authentication failed";
      setMessage({ type: "error", text: errorMessage });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Brand Header */}
      <div className="text-center mb-8">
        <Link href="/" className="inline-flex items-center gap-1.5 group mb-5">
          <span className="font-mono text-xl font-medium text-[#fc4c02]">/</span>
          <span className="font-brand text-[26px] tracking-[-0.02em] text-[#0f0f0e]">
            viralokit
          </span>
        </Link>
        <h1 className="font-headline font-normal text-3xl text-[#0f0f0e] dark:text-[#f5f5f3] tracking-[-0.025em]">
          Sign in to your workspace
        </h1>
        <p className="text-[14px] text-[#6b6b66] dark:text-[#8e8e88] mt-1.5">
          Private creator workspace for Auto-DM, Scheduling &amp; Live Inbox
        </p>
      </div>

      {/* Editorial Card */}
      <div className="rounded-[14px] border border-[#e4e4e0] dark:border-[#262623] bg-[#ffffff] dark:bg-[#181816] p-6 sm:p-8 shadow-[0_18px_40px_-24px_rgba(15,15,14,0.18)]">

        {/* Notifications & Status */}
        <AnimatePresence mode="wait">
          {message && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`mb-6 p-3.5 rounded-[10px] text-[13px] flex items-start gap-2.5 border ${
                message.type === "success"
                  ? "bg-[#1f9d55]/10 border-[#1f9d55]/25 text-[#13703b]"
                  : "bg-[#e5484d]/10 border-[#e5484d]/25 text-[#b4232a]"
              }`}
            >
              {message.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#1f9d55]" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#e5484d]" />
              )}
              <span className="leading-relaxed">{message.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Google OAuth Button */}
        <Button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isGoogleLoading || isLoading}
          className="w-full h-11 bg-[#fafaf9] hover:bg-[#f2f2f0] text-[#0f0f0e] font-medium rounded-full flex items-center justify-center gap-2.5 transition-all border border-[#d4d4cf] shadow-none"
        >
          {isGoogleLoading ? (
            <Loader2 className="w-5 h-5 animate-spin text-zinc-700" />
          ) : (
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
          )}
          <span>Continue with Google</span>
        </Button>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#e4e4e0]" />
          </div>
          <div className="relative flex justify-center text-[11px] uppercase">
            <span className="bg-[#ffffff] px-3 text-[#6b6b66] font-mono tracking-wider">
              Or continue with email
            </span>
          </div>
        </div>

        {/* Auth Mode Toggle */}
        <div className="flex rounded-full bg-[#f2f2f0] p-1 border border-[#e4e4e0] mb-5 text-[12px]">
          <button
            type="button"
            onClick={() => {
              setAuthMode("magic-link");
              setMessage(null);
            }}
            className={`flex-1 py-1.5 px-3 rounded-full font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              authMode === "magic-link"
                ? "bg-[#ffffff] text-[#0f0f0e] shadow-sm"
                : "text-[#6b6b66] hover:text-[#0f0f0e]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#fc4c02]" />
            <span>Magic Link</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode("password");
              setMessage(null);
            }}
            className={`flex-1 py-1.5 px-3 rounded-full font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              authMode === "password"
                ? "bg-[#ffffff] text-[#0f0f0e] shadow-sm"
                : "text-[#6b6b66] hover:text-[#0f0f0e]"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 text-[#3a3a37]" />
            <span>Password</span>
          </button>
        </div>

        {/* Magic Link Form */}
        {authMode === "magic-link" && (
          <form onSubmit={handleMagicLink} className="space-y-4">
            <div>
              <label htmlFor="magic-email" className="block text-[12px] font-medium text-[#3a3a37] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b6b66]" />
                <input
                  id="magic-email"
                  type="email"
                  required
                  placeholder="you@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#fafaf9] border border-[#d4d4cf] rounded-[10px] text-sm text-[#0f0f0e] placeholder:text-[#8e8e88] focus:outline-none focus:border-[#fc4c02] transition-colors"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoading || !email}
              className="w-full h-11 bg-[#0f0f0e] hover:bg-[#272724] text-[#fafaf9] font-medium rounded-full flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>Send Login Link</span>
                  <ArrowRight className="w-4 h-4 text-[#fc4c02]" />
                </>
              )}
            </Button>
            <p className="text-[11px] text-[#6b6b66] text-center">
              We&apos;ll send a secure one-click sign-in link to your email.
            </p>
          </form>
        )}

        {/* Password Form */}
        {authMode === "password" && (
          <form onSubmit={handlePasswordAuth} className="space-y-4">
            <div>
              <label htmlFor="pwd-email" className="block text-[12px] font-medium text-[#3a3a37] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b6b66]" />
                <input
                  id="pwd-email"
                  type="email"
                  required
                  placeholder="you@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#fafaf9] border border-[#d4d4cf] rounded-[10px] text-sm text-[#0f0f0e] placeholder:text-[#8e8e88] focus:outline-none focus:border-[#fc4c02] transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pwd-pass" className="block text-[12px] font-medium text-[#3a3a37] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b6b66]" />
                <input
                  id="pwd-pass"
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#fafaf9] border border-[#d4d4cf] rounded-[10px] text-sm text-[#0f0f0e] placeholder:text-[#8e8e88] focus:outline-none focus:border-[#fc4c02] transition-colors"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoading || !email || !password}
              className="w-full h-11 bg-[#0f0f0e] hover:bg-[#272724] text-[#fafaf9] font-medium rounded-full flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{isSignUp ? "Create Studio Account" : "Sign In to Studio"}</span>
                  <ArrowRight className="w-4 h-4 text-[#fc4c02]" />
                </>
              )}
            </Button>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setMessage(null);
                }}
                className="text-xs text-[#6b6b66] hover:text-[#fc4c02] transition-colors cursor-pointer"
              >
                {isSignUp
                  ? "Already have an account? Sign in"
                  : "Don't have an account? Create one"}
              </button>
            </div>
          </form>
        )}

        {/* Security badge */}
        <div className="mt-7 pt-5 border-t border-[#e4e4e0] flex items-center justify-center gap-2 text-[12px] text-[#6b6b66] font-mono">
          <ShieldCheck className="w-4 h-4 text-[#1f9d55] dark:text-[#34d399]" />
          <span>Encrypted Creator Session · Official Meta Connect</span>
        </div>
      </div>

      {/* Back to home */}
      <div className="text-center mt-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#6b6b66] hover:text-[#0f0f0e] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to viralokit</span>
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen editorial-grid-bg text-[#0f0f0e] dark:text-[#f5f5f3] flex flex-col justify-center items-center px-4 py-12 font-sans">
      <div className="w-full max-w-md">
        <Suspense
          fallback={
            <div className="p-8 text-center text-[#6b6b66] flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#fc4c02]" />
              <span>Loading studio sign-in...</span>
            </div>
          }
        >
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
