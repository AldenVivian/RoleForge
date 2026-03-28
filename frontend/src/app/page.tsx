import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Briefcase,
  Users,
  Brain,
  TrendingUp,
  ArrowRight,
  CheckCircle,
  Sparkles,
  Shield,
  Zap,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 h-16">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Briefcase className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight">RoleForge</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="text-[13px] h-9 rounded-xl">
                Sign in
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm" className="text-[13px] h-9 rounded-xl shadow-sm">
                Get Started
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          {/* Soft gradient background */}
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-nav-active/5" />
          <div className="relative mx-auto max-w-6xl px-6 py-20 sm:py-28">
            <div className="mx-auto max-w-2xl text-center">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border/40 bg-card px-4 py-1.5 text-[13px] shadow-sm">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span className="text-muted-foreground">
                  Referrals are 15x more likely to land interviews
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl leading-[1.15]">
                Your AI-Powered Job{" "}
                <span className="text-gradient">Search Copilot</span>{" "}
                for India
              </h1>

              <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg max-w-xl mx-auto">
                Stop cold-applying. RoleForge finds warm referral paths to your
                dream companies, matches you with the right jobs, and coaches you
                through every step.
              </p>

              <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
                <Link href="/signup">
                  <Button size="lg" className="h-12 px-8 text-[14px] rounded-xl shadow-sm">
                    Start Free
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="outline" size="lg" className="h-12 px-8 text-[14px] rounded-xl">
                    Sign in to Dashboard
                  </Button>
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="h-3.5 w-3.5 text-nav-active" />
                  No credit card required
                </span>
                <span className="flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-nav-active" />
                  Your data stays private
                </span>
                <span className="flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-nav-active" />
                  AI-powered matching
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-border/40 bg-surface px-6 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-xl text-center">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-primary">
                Why RoleForge
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                Built for the Indian job market
              </h2>
              <p className="mt-3 text-[15px] text-muted-foreground">
                Everything you need to land interviews through warm introductions,
                not cold applications.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <FeatureCard
                icon={Users}
                title="Referral Engine"
                description="Discover warm referral paths through your LinkedIn network and our community."
                color="blue"
              />
              <FeatureCard
                icon={Brain}
                title="AI Matching"
                description="Smart job matching with explainable scores. See why a job fits and what gaps to fix."
                color="purple"
              />
              <FeatureCard
                icon={Briefcase}
                title="Job Aggregation"
                description="Jobs from Naukri, LinkedIn, and 10+ sources. Deduplicated and freshness-scored."
                color="green"
              />
              <FeatureCard
                icon={TrendingUp}
                title="CTC Calculator"
                description="Understand your actual in-hand salary. CTC breakup on every listing."
                color="amber"
              />
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="border-t border-border/40 px-6 py-14">
          <div className="mx-auto grid max-w-4xl gap-8 sm:grid-cols-3">
            <StatBlock value="15x" label="Higher interview rate with referrals vs cold apply" />
            <StatBlock value="10+" label="Job sources aggregated into one view" />
            <StatBlock value="60-75%" label="Of CTC is your actual in-hand salary" />
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-border/40 px-6 py-16">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to land more interviews?
            </h2>
            <p className="mt-3 text-[15px] text-muted-foreground">
              Join RoleForge and start building warm referral paths to your dream
              companies today.
            </p>
            <Link href="/signup">
              <Button size="lg" className="mt-6 h-12 px-8 text-[14px] rounded-xl shadow-sm">
                Get Started for Free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 px-6 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Briefcase className="h-3 w-3" />
            </div>
            <span className="text-[13px] font-semibold">RoleForge</span>
          </div>
          <p className="text-[12px] text-muted-foreground">
            Optimize for interviews, not applications.
          </p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
  color,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  color: "blue" | "purple" | "green" | "amber";
}) {
  const colors = {
    blue: "bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400",
    purple: "bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400",
    green: "bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400",
    amber: "bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400",
  };

  return (
    <div className="rounded-2xl border border-border/40 bg-card p-6 transition-all duration-200 card-hover card-shadow">
      <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${colors[color]}`}>
        <Icon className="h-4.5 w-4.5" />
      </div>
      <h3 className="mt-4 text-[15px] font-semibold">{title}</h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

function StatBlock({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center">
      <p className="text-3xl font-bold tracking-tight text-gradient">{value}</p>
      <p className="mt-1.5 text-[13px] text-muted-foreground">{label}</p>
    </div>
  );
}
