import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MatchedJobsSection } from "@/components/jobs/matched-jobs-section";
import { PrioritizedJobsSection } from "@/components/jobs/prioritized-jobs-section";
import { FresherJobsSection } from "@/components/jobs/fresher-jobs-section";
import {
  Briefcase,
  Users,
  ClipboardList,
  TrendingUp,
  ArrowRight,
  CheckCircle,
  Upload,
  UserCircle,
  Network,
  Sparkles,
  ArrowUpRight,
  Clock,
  AlertCircle,
  MoreHorizontal,
  GraduationCap,
  School,
  FolderKanban,
} from "lucide-react";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user?.id)
    .single();

  const firstName = profile?.full_name?.split(" ")[0] || "there";
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const isFresher = profile?.is_fresher;
  const hasName = !!profile?.full_name;
  const hasResume = !!profile?.resume_url;
  const hasEducation = Array.isArray(profile?.education) && profile.education.length > 0;
  const hasProjects = Array.isArray(profile?.projects) && profile.projects.length > 0;
  const baseDone = [hasName, hasResume].filter(Boolean).length;
  const fresherDone = isFresher ? [hasEducation, hasProjects].filter(Boolean).length : 0;
  const totalSteps = isFresher ? 6 : 4;
  const completedSteps = baseDone + fresherDone;
  const progressPercent = Math.round((completedSteps / totalSteps) * 100);

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s your job search overview
          </p>
        </div>
        <Link
          href="/jobs"
          className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
        >
          Browse Jobs
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Stat cards row — OrbitNest style */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon="🎯"
          label="Matched Jobs"
          value="0"
          trend={{ value: 0, direction: "up" }}
          subtitle="From last week"
          sparklineColor="text-blue-500"
          sparklinePath="M0,20 L8,18 L16,22 L24,15 L32,17 L40,10 L48,12 L56,5"
        />
        <StatCard
          icon="🤝"
          label="Referral Paths"
          value="0"
          trend={{ value: 0, direction: "up" }}
          subtitle="From last week"
          sparklineColor="text-purple-500"
          sparklinePath="M0,15 L8,12 L16,18 L24,10 L32,14 L40,8 L48,11 L56,6"
        />
        <StatCard
          icon="📋"
          label="Applications"
          value="0"
          trend={{ value: 0, direction: "neutral" }}
          subtitle="From last week"
          sparklineColor="text-green-500"
          sparklinePath="M0,12 L8,14 L16,11 L24,16 L32,13 L40,15 L48,10 L56,12"
        />
        <StatCard
          icon="📈"
          label="Interview Rate"
          value="--%"
          trend={{ value: 0, direction: "neutral" }}
          subtitle="From last month"
          sparklineColor="text-amber-500"
          sparklinePath="M0,18 L8,15 L16,20 L24,12 L32,16 L40,9 L48,14 L56,7"
        />
      </div>

      {/* Middle row — two cards */}
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-3">
        {/* Open Pipeline */}
        <Card className="lg:col-span-2 card-shadow border-border/30">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10">
                  <TrendingUp className="h-3.5 w-3.5 text-primary" />
                </span>
                Open Pipeline
              </CardTitle>
              <button className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/60 transition-colors">
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-center py-6">
              <p className="text-4xl font-bold tracking-tight">0</p>
              <p className="text-[12px] text-muted-foreground mt-1.5">Active applications</p>
            </div>
            <div className="flex gap-3 mt-2">
              <Link
                href="/applications"
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-[13px] font-medium hover:bg-primary/90 transition-colors shadow-sm"
              >
                Open Pipeline
              </Link>
              <Link
                href="/referrals/discover"
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-border/50 bg-card px-4 py-2.5 text-[13px] font-medium hover:bg-muted/40 transition-colors"
              >
                + Find Referrals
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Follow-ups Focus */}
        <Card className="lg:col-span-1 card-shadow border-border/30">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold">Follow-ups</CardTitle>
              <div className="flex gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                  <AlertCircle className="h-2.5 w-2.5" />
                  0
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 dark:bg-red-950/30 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-400">
                  <Clock className="h-2.5 w-2.5" />
                  0
                </span>
              </div>
            </div>
            <CardDescription className="text-[11px]">
              Next best actions to unblock progress
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-center h-[120px] rounded-xl border border-dashed border-border/30 bg-surface/50">
              <p className="text-[12px] text-muted-foreground/50">
                No follow-ups due
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick actions row */}
      {profile?.is_fresher ? (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <QuickAction
            href="/coach?context=campus_placement"
            icon={School}
            title="Campus Placement Prep"
            description="TCS NQT, Infosys, aptitude & DSA"
            color="amber"
          />
          <QuickAction
            href="/profile"
            icon={FolderKanban}
            title="Add Projects"
            description="Your primary experience signal"
            color="purple"
          />
          <QuickAction
            href="/referrals/connections/import"
            icon={Network}
            title="Import LinkedIn"
            description="Find alumni referrals"
            color="blue"
          />
          <QuickAction
            href="/referrals/discover"
            icon={GraduationCap}
            title="Alumni Referrals"
            description="2x warmth for same college"
            color="green"
          />
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
          <QuickAction
            href="/referrals/connections/import"
            icon={Network}
            title="Import LinkedIn"
            description="Discover referral paths"
            color="blue"
          />
          <QuickAction
            href="/profile"
            icon={Upload}
            title="Upload Resume"
            description="Get AI-powered matching"
            color="purple"
          />
          <QuickAction
            href="/referrals/discover"
            icon={Sparkles}
            title="Find Referrals"
            description="Warm introductions to companies"
            color="green"
          />
        </div>
      )}

      {/* Prioritized jobs — highest interview probability */}
      <PrioritizedJobsSection />

      {/* Top matched jobs */}
      <MatchedJobsSection />

      {/* Fresher jobs — shown when user is a fresher */}
      {profile?.is_fresher && <FresherJobsSection />}

      {/* Onboarding checklist */}
      {completedSteps < totalSteps && (
        <Card className="card-shadow border-border/30">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">Get started with RoleForge</CardTitle>
                <CardDescription className="text-[11px] mt-0.5">
                  Complete these steps to unlock AI-powered matching and referrals
                </CardDescription>
              </div>
              <span className="text-sm font-bold text-primary">
                {progressPercent}%
              </span>
            </div>
            {/* Progress bar */}
            <div className="mt-3 h-2 w-full rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2">
              <OnboardingStep
                done={hasName}
                title="Complete your profile"
                description="Add your name, location, and experience"
                href="/profile"
                icon={UserCircle}
              />
              <OnboardingStep
                done={hasResume}
                title="Upload your resume"
                description="PDF or DOCX for AI-powered matching"
                href="/profile"
                icon={Upload}
              />
              {isFresher && (
                <>
                  <OnboardingStep
                    done={hasEducation}
                    title="Add your education"
                    description="College and CGPA for alumni referral matching"
                    href="/profile"
                    icon={GraduationCap}
                  />
                  <OnboardingStep
                    done={hasProjects}
                    title="Add projects"
                    description="Your primary experience signal as a fresher"
                    href="/profile"
                    icon={FolderKanban}
                  />
                </>
              )}
              <OnboardingStep
                done={false}
                title="Import LinkedIn connections"
                description="Discover referral paths to companies"
                href="/referrals/connections"
                icon={Network}
              />
              <OnboardingStep
                done={false}
                title="Discover referral paths"
                description={isFresher ? "Find alumni at your dream companies" : "Find warm introductions to dream companies"}
                href="/referrals"
                icon={Users}
              />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  trend,
  subtitle,
  sparklineColor,
  sparklinePath,
}: {
  icon: string;
  label: string;
  value: string;
  trend: { value: number; direction: "up" | "down" | "neutral" };
  subtitle: string;
  sparklineColor: string;
  sparklinePath: string;
}) {
  const trendColors = {
    up: "text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-950/30",
    down: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30",
    neutral: "text-muted-foreground bg-muted",
  };

  const strokeColors: Record<string, string> = {
    "text-blue-500": "stroke-blue-500",
    "text-purple-500": "stroke-purple-500",
    "text-green-500": "stroke-green-500",
    "text-amber-500": "stroke-amber-500",
  };

  return (
    <Card className="card-shadow border-border/30 overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-[12px] text-muted-foreground flex items-center gap-1.5">
              <span className="text-base">{icon}</span>
              {label}
            </p>
            <p className="text-2xl font-bold tracking-tight mt-1.5">{value}</p>
            <div className="flex items-center gap-2 mt-2">
              <p className="text-[11px] text-muted-foreground/70">{subtitle}</p>
              {trend.value !== 0 && (
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${trendColors[trend.direction]}`}
                >
                  {trend.direction === "up" ? "↗" : "↘"} {trend.value}%
                </span>
              )}
            </div>
          </div>
          {/* Mini sparkline */}
          <div className="shrink-0 w-16 h-10 mt-1">
            <svg
              viewBox="0 0 56 25"
              fill="none"
              className="w-full h-full"
              preserveAspectRatio="none"
            >
              <path
                d={sparklinePath}
                className={`${strokeColors[sparklineColor] || "stroke-primary"} sparkline-animate`}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                strokeDasharray="100"
              />
            </svg>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function QuickAction({
  href,
  icon: Icon,
  title,
  description,
  color,
}: {
  href: string;
  icon: React.ElementType;
  title: string;
  description: string;
  color: "blue" | "purple" | "green" | "amber";
}) {
  const colors = {
    blue: { bg: "bg-blue-50 dark:bg-blue-950/30", icon: "text-blue-600 dark:text-blue-400" },
    purple: { bg: "bg-purple-50 dark:bg-purple-950/30", icon: "text-purple-600 dark:text-purple-400" },
    green: { bg: "bg-green-50 dark:bg-green-950/30", icon: "text-green-600 dark:text-green-400" },
    amber: { bg: "bg-amber-50 dark:bg-amber-950/30", icon: "text-amber-600 dark:text-amber-400" },
  };

  const c = colors[color];

  return (
    <Link href={href} className="group block">
      <div className="flex items-center gap-3 rounded-2xl border border-border/30 bg-card p-4 transition-all duration-200 card-hover card-shadow">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${c.bg}`}>
          <Icon className={`h-4.5 w-4.5 ${c.icon}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold">{title}</p>
          <p className="text-[11px] text-muted-foreground">{description}</p>
        </div>
        <ArrowRight className="h-4 w-4 text-muted-foreground/30 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-muted-foreground/60" />
      </div>
    </Link>
  );
}

function OnboardingStep({
  done,
  title,
  description,
  href,
  icon: Icon,
}: {
  done: boolean;
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
}) {
  return (
    <Link
      href={href}
      className={`group flex items-center gap-3 rounded-xl border border-border/30 p-3.5 transition-all duration-200 hover:bg-muted/30 hover:border-border/50 ${
        done ? "opacity-50" : ""
      }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          done
            ? "bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400"
            : "bg-muted text-muted-foreground"
        }`}
      >
        {done ? (
          <CheckCircle className="h-4 w-4" />
        ) : (
          <Icon className="h-4 w-4" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-[12px] font-semibold ${done ? "line-through text-muted-foreground" : ""}`}>
          {title}
        </p>
        <p className="text-[10px] text-muted-foreground truncate">{description}</p>
      </div>
      {!done && (
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/30 transition-transform duration-200 group-hover:translate-x-0.5" />
      )}
    </Link>
  );
}
