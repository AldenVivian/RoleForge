"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Briefcase } from "lucide-react";

export default function SignupPage() {
  const router = useRouter();
  const supabase = createClient();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isFresher, setIsFresher] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          is_fresher: isFresher,
        },
      },
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.push(isFresher ? "/onboarding" : "/dashboard");
    router.refresh();
  }

  async function handleLinkedInSignup() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "linkedin_oidc",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setError(error.message);
    }
  }

  return (
    <div className="flex min-h-screen">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-[45%] gradient-brand relative">
        <div className="relative z-10 flex flex-col justify-between p-10">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <Briefcase className="h-4 w-4 text-white" />
            </div>
            <span className="text-base font-bold text-white">RoleForge</span>
          </div>

          <div className="space-y-5">
            <h2 className="text-3xl font-bold leading-tight text-white">
              Start your AI-powered job search journey
            </h2>
            <p className="max-w-sm text-[15px] leading-relaxed text-white/75">
              Join professionals landing interviews through warm introductions,
              not cold applications.
            </p>
            <div className="flex flex-col gap-2.5 text-[13px] text-white/60">
              <span className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-white/50" />
                Import LinkedIn connections to find referral paths
              </span>
              <span className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-white/50" />
                Get personalized job matches with ATS scoring
              </span>
              <span className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-white/50" />
                Fresher-friendly with campus placement support
              </span>
            </div>
          </div>

          <p className="text-[12px] text-white/40">
            Optimize for interviews, not applications.
          </p>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex flex-1 items-center justify-center px-6 py-12 bg-background">
        <div className="w-full max-w-[380px]">
          {/* Mobile logo */}
          <div className="mb-8 flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Briefcase className="h-4 w-4" />
            </div>
            <span className="text-base font-bold">RoleForge</span>
          </div>

          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-xl font-bold">Create your account</h1>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Start your AI-powered job search journey
              </p>
            </div>

            <form onSubmit={handleSignup} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName" className="text-[13px]">Full Name</Label>
                <Input
                  id="fullName"
                  type="text"
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-[13px]">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-[13px]">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Min. 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                  className="h-10"
                />
              </div>

              <label
                htmlFor="fresher"
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/40 p-3 transition-colors hover:bg-muted/30"
              >
                <input
                  id="fresher"
                  type="checkbox"
                  checked={isFresher}
                  onChange={(e) => setIsFresher(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <div>
                  <p className="text-[13px] font-medium">I&apos;m a fresher</p>
                  <p className="text-[11px] text-muted-foreground">
                    0 years of experience — we&apos;ll tailor your onboarding
                  </p>
                </div>
              </label>

              {error && (
                <div className="rounded-md bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
                  {error}
                </div>
              )}

              <Button type="submit" className="h-11 w-full text-[13px] rounded-xl shadow-sm" disabled={loading}>
                {loading ? "Creating account..." : "Create account"}
              </Button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                <span className="bg-background px-3 text-muted-foreground">
                  Or continue with
                </span>
              </div>
            </div>

            <Button
              variant="outline"
              className="h-11 w-full text-[13px] rounded-xl"
              onClick={handleLinkedInSignup}
            >
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
              </svg>
              Sign up with LinkedIn
            </Button>

            <p className="text-center text-[13px] text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
