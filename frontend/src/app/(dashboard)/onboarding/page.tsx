"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  GraduationCap,
  Code,
  FolderKanban,
  FileUp,
  Upload,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  Plus,
  X,
  Trash2,
  Sparkles,
} from "lucide-react";

interface EducationEntry {
  degree: string;
  college: string;
  year: number | null;
  gpa: number | null;
}

interface ProjectEntry {
  name: string;
  description: string;
  tech_stack: string[];
  url: string;
}

const STEPS = [
  { key: "education", label: "Education", icon: GraduationCap },
  { key: "skills", label: "Skills", icon: Code },
  { key: "projects", label: "Projects", icon: FolderKanban },
  { key: "resume", label: "Resume", icon: FileUp },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();
  const [currentStep, setCurrentStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Form state
  const [education, setEducation] = useState<EducationEntry[]>([
    { degree: "", college: "", year: null, gpa: null },
  ]);
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState("");
  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);

  // Check if user is actually a fresher; if not, redirect to dashboard
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    async function check() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      const { data: profile } = await supabase
        .from("profiles")
        .select("is_fresher, education, skills, projects, resume_url")
        .eq("id", user.id)
        .single();

      if (!profile?.is_fresher) {
        router.push("/dashboard");
        return;
      }

      // Pre-fill if user already has some data
      if (profile.education?.length) setEducation(profile.education);
      if (profile.skills?.length) setSkills(profile.skills);
      if (profile.projects?.length) setProjects(profile.projects);
      if (profile.resume_url) setResumeUrl(profile.resume_url);

      setChecked(true);
    }
    check();
  }, [supabase, router]);

  function addSkill() {
    const skill = newSkill.trim();
    if (skill && !skills.includes(skill)) {
      setSkills((prev) => [...prev, skill]);
      setNewSkill("");
    }
  }

  async function handleResumeUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (!validTypes.includes(file.type)) {
      toast.error("Only PDF and DOCX files are accepted");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File must be less than 10MB");
      return;
    }

    setUploading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const filePath = `${user.id}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage
      .from("resumes")
      .upload(filePath, file);

    if (uploadError) {
      toast.error("Failed to upload resume");
      setUploading(false);
      return;
    }

    setResumeUrl(filePath);
    toast.success("Resume uploaded");
    setUploading(false);
  }

  async function handleSaveAndContinue() {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const updateData: Record<string, unknown> = {
      education: education.filter((e) => e.degree || e.college),
      skills,
      projects: projects.filter((p) => p.name),
    };
    if (resumeUrl) updateData.resume_url = resumeUrl;

    const { error } = await supabase
      .from("profiles")
      .update(updateData)
      .eq("id", user.id);

    if (error) {
      toast.error("Failed to save");
      setSaving(false);
      return;
    }

    if (currentStep < STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      toast.success("Onboarding complete! Welcome to RoleForge.");
      router.push("/dashboard");
    }
    setSaving(false);
  }

  async function handleSkipToEnd() {
    // Save whatever we have and go to dashboard
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }

    const updateData: Record<string, unknown> = {
      education: education.filter((e) => e.degree || e.college),
      skills,
      projects: projects.filter((p) => p.name),
    };
    if (resumeUrl) updateData.resume_url = resumeUrl;

    await supabase.from("profiles").update(updateData).eq("id", user.id);
    router.push("/dashboard");
    setSaving(false);
  }

  if (!checked) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const step = STEPS[currentStep];
  const StepIcon = step.icon;
  const isLast = currentStep === STEPS.length - 1;

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h1 className="text-xl font-bold tracking-tight">
            Welcome, Fresher!
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Let&apos;s set up your profile for campus placements and referrals. Skip work experience — your projects and education matter most.
        </p>
      </div>

      {/* Step indicators */}
      <div className="flex items-center gap-1 mb-8">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const isActive = i === currentStep;
          const isDone = i < currentStep;
          return (
            <button
              key={s.key}
              onClick={() => i <= currentStep && setCurrentStep(i)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all border ${
                isActive
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : isDone
                  ? "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-900"
                  : "bg-card text-muted-foreground border-border/50"
              } ${i <= currentStep ? "cursor-pointer" : "cursor-default"}`}
            >
              {isDone ? (
                <CheckCircle className="h-3.5 w-3.5" />
              ) : (
                <Icon className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Step content */}
      <div className="rounded-xl border border-border/60 bg-card p-6 min-h-[320px]">
        <div className="flex items-center gap-2 mb-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <StepIcon className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h2 className="text-base font-semibold">{step.label}</h2>
            <p className="text-[11px] text-muted-foreground">
              {step.key === "education" && "Add your college and degree — this powers alumni referral matching"}
              {step.key === "skills" && "List your technical skills — these drive job matching and ATS scores"}
              {step.key === "projects" && "Showcase your hands-on work — this is your experience as a fresher"}
              {step.key === "resume" && "Upload your resume for AI-powered job matching and ATS scoring"}
            </p>
          </div>
        </div>

        {/* Education Step */}
        {step.key === "education" && (
          <div className="space-y-3">
            {education.map((edu, idx) => (
              <div key={idx} className="rounded-lg border border-border/40 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 space-y-2.5">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-[11px]">Degree</Label>
                        <Input
                          placeholder="e.g. B.Tech CSE, BCA, MCA"
                          value={edu.degree}
                          onChange={(e) => {
                            const updated = [...education];
                            updated[idx] = { ...updated[idx], degree: e.target.value };
                            setEducation(updated);
                          }}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">College</Label>
                        <Input
                          placeholder="e.g. IIT Bombay, VIT Vellore"
                          value={edu.college}
                          onChange={(e) => {
                            const updated = [...education];
                            updated[idx] = { ...updated[idx], college: e.target.value };
                            setEducation(updated);
                          }}
                          className="h-9"
                        />
                      </div>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-[11px]">Graduation Year</Label>
                        <Input
                          type="number"
                          placeholder="e.g. 2025"
                          inputMode="numeric"
                          value={edu.year ?? ""}
                          onChange={(e) => {
                            const updated = [...education];
                            updated[idx] = {
                              ...updated[idx],
                              year: e.target.value ? parseInt(e.target.value) : null,
                            };
                            setEducation(updated);
                          }}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">CGPA (out of 10)</Label>
                        <Input
                          type="number"
                          placeholder="e.g. 8.5"
                          inputMode="decimal"
                          step="0.1"
                          min="0"
                          max="10"
                          value={edu.gpa ?? ""}
                          onChange={(e) => {
                            const updated = [...education];
                            updated[idx] = {
                              ...updated[idx],
                              gpa: e.target.value ? parseFloat(e.target.value) : null,
                            };
                            setEducation(updated);
                          }}
                          className="h-9"
                        />
                      </div>
                    </div>
                  </div>
                  {education.length > 1 && (
                    <button
                      onClick={() => setEducation((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-[12px] gap-1"
              onClick={() =>
                setEducation((prev) => [
                  ...prev,
                  { degree: "", college: "", year: null, gpa: null },
                ])
              }
            >
              <Plus className="h-3 w-3" />
              Add Another Degree
            </Button>
            <p className="text-[11px] text-muted-foreground mt-2">
              Most companies require CGPA 6.0+ for campus placements. Adding your college enables alumni-based referral discovery.
            </p>
          </div>
        )}

        {/* Skills Step */}
        {step.key === "skills" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addSkill())}
                placeholder="e.g. React, Python, SQL, Java, DSA"
                className="h-9"
              />
              <Button type="button" variant="outline" size="sm" onClick={addSkill} className="h-9 px-3 shrink-0">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((skill) => (
                <Badge key={skill} variant="secondary" className="gap-1 rounded-md pl-2.5 pr-1.5 py-1 text-[12px]">
                  {skill}
                  <button
                    onClick={() => setSkills((prev) => prev.filter((s) => s !== skill))}
                    className="rounded p-0.5 hover:bg-foreground/10 transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            {skills.length === 0 && (
              <p className="text-[12px] text-muted-foreground">
                No skills added yet — add the technologies you know
              </p>
            )}
            <div className="rounded-lg bg-muted/30 p-3 mt-4">
              <p className="text-[11px] font-medium mb-2">Popular fresher skills</p>
              <div className="flex flex-wrap gap-1.5">
                {["Java", "Python", "C++", "JavaScript", "React", "SQL", "HTML/CSS", "Git", "DSA", "Machine Learning"].map((s) => (
                  <button
                    key={s}
                    onClick={() => !skills.includes(s) && setSkills((prev) => [...prev, s])}
                    disabled={skills.includes(s)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                      skills.includes(s)
                        ? "bg-primary/10 text-primary border-primary/30 cursor-default"
                        : "bg-card text-muted-foreground border-border/50 hover:bg-muted hover:text-foreground cursor-pointer"
                    }`}
                  >
                    {skills.includes(s) ? "Added" : `+ ${s}`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Projects Step */}
        {step.key === "projects" && (
          <div className="space-y-3">
            {projects.map((project, idx) => (
              <div key={idx} className="rounded-lg border border-border/40 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 space-y-2.5">
                    <Input
                      placeholder="Project name"
                      value={project.name}
                      onChange={(e) => {
                        const updated = [...projects];
                        updated[idx] = { ...updated[idx], name: e.target.value };
                        setProjects(updated);
                      }}
                      className="h-9"
                    />
                    <Input
                      placeholder="Brief description"
                      value={project.description}
                      onChange={(e) => {
                        const updated = [...projects];
                        updated[idx] = { ...updated[idx], description: e.target.value };
                        setProjects(updated);
                      }}
                      className="h-9"
                    />
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <Input
                        placeholder="Tech stack (comma-separated)"
                        value={project.tech_stack.join(", ")}
                        onChange={(e) => {
                          const updated = [...projects];
                          updated[idx] = {
                            ...updated[idx],
                            tech_stack: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                          };
                          setProjects(updated);
                        }}
                        className="h-9"
                      />
                      <Input
                        placeholder="GitHub / live URL (optional)"
                        value={project.url}
                        onChange={(e) => {
                          const updated = [...projects];
                          updated[idx] = { ...updated[idx], url: e.target.value };
                          setProjects(updated);
                        }}
                        className="h-9"
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => setProjects((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-[12px] gap-1"
              onClick={() =>
                setProjects((prev) => [
                  ...prev,
                  { name: "", description: "", tech_stack: [], url: "" },
                ])
              }
            >
              <Plus className="h-3 w-3" />
              Add Project
            </Button>
            {projects.length === 0 && (
              <p className="text-[12px] text-muted-foreground mt-2">
                No projects yet — for freshers, projects are your primary experience signal. Add at least one.
              </p>
            )}
          </div>
        )}

        {/* Resume Step */}
        {step.key === "resume" && (
          <div className="space-y-4">
            {resumeUrl ? (
              <div className="flex items-center gap-3 rounded-lg border border-green-200 dark:border-green-900 bg-green-50/50 dark:bg-green-950/20 p-4">
                <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium">Resume uploaded</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {resumeUrl.split("/").pop()}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-[12px] shrink-0"
                  onClick={() => document.getElementById("resume-upload")?.click()}
                >
                  Replace
                </Button>
                <input
                  id="resume-upload"
                  type="file"
                  accept=".pdf,.docx"
                  onChange={handleResumeUpload}
                  className="hidden"
                />
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed border-border/50 p-10 text-center transition-all hover:border-primary/30 hover:bg-muted/10">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
                  <Upload className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-[13px] font-medium">
                    {uploading ? "Uploading..." : "Click to upload your resume"}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    PDF or DOCX, max 10MB
                  </p>
                </div>
                <input
                  type="file"
                  accept=".pdf,.docx"
                  onChange={handleResumeUpload}
                  className="hidden"
                  disabled={uploading}
                />
              </label>
            )}

            <div className="rounded-lg bg-muted/30 p-3">
              <p className="text-[11px] font-medium mb-1.5">Fresher resume tips</p>
              <ul className="text-[11px] text-muted-foreground space-y-1">
                <li>- Lead with Education, then Projects, then Internships</li>
                <li>- Include CGPA if above 7.0 (hide if below)</li>
                <li>- Add GitHub links for projects</li>
                <li>- List relevant coursework and certifications</li>
                <li>- Keep it to 1 page</li>
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between mt-6">
        <div className="flex items-center gap-2">
          {currentStep > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentStep((prev) => prev - 1)}
              className="gap-1 text-[13px]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSkipToEnd}
            className="text-[13px] text-muted-foreground"
          >
            Skip for now
          </Button>
        </div>

        <Button
          onClick={handleSaveAndContinue}
          disabled={saving}
          size="sm"
          className="gap-1 text-[13px]"
        >
          {saving
            ? "Saving..."
            : isLast
            ? "Finish Setup"
            : "Save & Continue"}
          {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
        </Button>
      </div>
    </div>
  );
}
