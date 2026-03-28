"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";
import {
  Upload,
  X,
  Plus,
  FileText,
  User,
  Code,
  FileUp,
  CheckCircle,
  Circle,
  Save,
  MapPin,
  Briefcase,
  Link as LinkIcon,
  Phone,
  Mail,
  GraduationCap,
  FolderKanban,
  Building2,
  Award,
  Trash2,
} from "lucide-react";

interface ProjectData {
  name: string;
  description: string;
  tech_stack: string[];
  url: string;
  duration: string;
}

interface InternshipData {
  title: string;
  company: string;
  from_date: string;
  to_date: string;
  description: string;
}

interface CertificationData {
  name: string;
  issuer: string;
  year: number | null;
  url: string;
}

interface EducationData {
  degree: string;
  college: string;
  year: number | null;
  gpa: number | null;
}

interface ProfileData {
  full_name: string;
  email: string;
  phone: string;
  location_city: string;
  years_experience: number;
  is_fresher: boolean;
  skills: string[];
  education: EducationData[];
  projects: ProjectData[];
  internships: InternshipData[];
  certifications: CertificationData[];
  linkedin_profile_url: string;
  resume_url: string | null;
}

export default function ProfilePage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<ProfileData>({
    full_name: "",
    email: "",
    phone: "",
    location_city: "",
    years_experience: 0,
    is_fresher: false,
    skills: [],
    education: [],
    projects: [],
    internships: [],
    certifications: [],
    linkedin_profile_url: "",
    resume_url: null,
  });
  const [newSkill, setNewSkill] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadProfile = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (data) {
      setProfile({
        full_name: data.full_name || "",
        email: user.email || "",
        phone: data.phone || "",
        location_city: data.location_city || "",
        years_experience: data.years_experience || 0,
        is_fresher: data.is_fresher || false,
        skills: data.skills || [],
        education: data.education || [],
        projects: data.projects || [],
        internships: data.internships || [],
        certifications: data.certifications || [],
        linkedin_profile_url: data.linkedin_profile_url || "",
        resume_url: data.resume_url,
      });
    }
  }, [supabase]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSave() {
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: profile.full_name,
        phone: profile.phone,
        location_city: profile.location_city,
        years_experience: profile.years_experience,
        is_fresher: profile.is_fresher,
        skills: profile.skills,
        education: profile.education,
        projects: profile.projects,
        internships: profile.internships,
        certifications: profile.certifications,
        linkedin_profile_url: profile.linkedin_profile_url,
      })
      .eq("id", user.id);

    if (error) {
      toast.error("Failed to save profile");
    } else {
      toast.success("Profile saved successfully");
    }
    setSaving(false);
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
    const {
      data: { user },
    } = await supabase.auth.getUser();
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

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ resume_url: filePath })
      .eq("id", user.id);

    if (updateError) {
      toast.error("Failed to update profile");
    } else {
      setProfile((prev) => ({ ...prev, resume_url: filePath }));
      toast.success("Resume uploaded successfully");
    }
    setUploading(false);
  }

  function addSkill() {
    const skill = newSkill.trim();
    if (skill && !profile.skills.includes(skill)) {
      setProfile((prev) => ({
        ...prev,
        skills: [...prev.skills, skill],
      }));
      setNewSkill("");
    }
  }

  function removeSkill(skill: string) {
    setProfile((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skill),
    }));
  }

  const baseSteps = [
    { label: "Name", done: !!profile.full_name },
    { label: "Location", done: !!profile.location_city },
    { label: "Skills", done: profile.skills.length > 0 },
    { label: "Resume", done: !!profile.resume_url },
  ];
  const fresherSteps = profile.is_fresher
    ? [
        { label: "Education", done: profile.education.length > 0 },
        { label: "Projects", done: profile.projects.length > 0 },
      ]
    : [];
  const steps = [...baseSteps, ...fresherSteps];
  const doneCount = steps.filter((s) => s.done).length;
  const completeness = Math.round((doneCount / steps.length) * 100);

  const initials = profile.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "U";

  return (
    <div className="max-w-3xl">
      {/* Profile header — CRM contact style */}
      <div className="flex items-start gap-5 pb-6 border-b border-border/60">
        <Avatar className="h-16 w-16 shrink-0">
          <AvatarFallback className="bg-primary/10 text-primary text-lg font-semibold">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                {profile.full_name || "Your Profile"}
              </h1>
              <div className="flex items-center gap-3 mt-1.5 text-[13px] text-muted-foreground">
                {profile.location_city && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {profile.location_city}
                  </span>
                )}
                {profile.is_fresher ? (
                  <Badge variant="outline" className="text-[10px] rounded-md font-medium">
                    Fresher
                  </Badge>
                ) : profile.years_experience > 0 ? (
                  <span className="flex items-center gap-1">
                    <Briefcase className="h-3 w-3" />
                    {profile.years_experience} yrs exp
                  </span>
                ) : null}
              </div>
            </div>
            <Button onClick={handleSave} disabled={saving} size="sm" className="shrink-0 gap-1.5 text-[13px]">
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>

          {/* Contact info row */}
          <div className="flex flex-wrap items-center gap-4 mt-3 text-[12px] text-muted-foreground">
            {profile.email && (
              <span className="flex items-center gap-1.5">
                <Mail className="h-3 w-3" />
                {profile.email}
              </span>
            )}
            {profile.phone && (
              <span className="flex items-center gap-1.5">
                <Phone className="h-3 w-3" />
                {profile.phone}
              </span>
            )}
            {profile.linkedin_profile_url && (
              <span className="flex items-center gap-1.5">
                <LinkIcon className="h-3 w-3" />
                LinkedIn
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Completeness bar */}
      {completeness < 100 && (
        <div className="mt-5 rounded-lg border border-border/60 bg-card p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[13px] font-semibold">Profile Completeness</p>
            <span className="text-[13px] font-bold text-primary">{completeness}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${completeness}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-3">
            {steps.map((step) => (
              <span
                key={step.label}
                className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                  step.done ? "text-green-600 dark:text-green-400" : "text-muted-foreground"
                }`}
              >
                {step.done ? <CheckCircle className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
                {step.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Form sections */}
      <div className="mt-6 space-y-6">
        {/* Basic Info */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 dark:bg-blue-950/30">
              <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            </div>
            <h2 className="text-[14px] font-semibold">Basic Information</h2>
          </div>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fullName" className="text-[12px]">Full Name</Label>
                <Input
                  id="fullName"
                  value={profile.full_name}
                  onChange={(e) => setProfile((prev) => ({ ...prev, full_name: e.target.value }))}
                  placeholder="Your full name"
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-[12px]">Phone</Label>
                <Input
                  id="phone"
                  value={profile.phone}
                  onChange={(e) => setProfile((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="+91 98765 43210"
                  className="h-9"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="location" className="text-[12px]">City</Label>
                <Input
                  id="location"
                  value={profile.location_city}
                  onChange={(e) => setProfile((prev) => ({ ...prev, location_city: e.target.value }))}
                  placeholder="e.g. Bangalore"
                  className="h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="experience" className="text-[12px]">Years of Experience</Label>
                <Input
                  id="experience"
                  type="number"
                  min={0}
                  value={profile.years_experience}
                  onChange={(e) =>
                    setProfile((prev) => ({
                      ...prev,
                      years_experience: parseInt(e.target.value) || 0,
                      is_fresher: parseInt(e.target.value) === 0,
                    }))
                  }
                  className="h-9"
                />
              </div>
            </div>
            <label
              htmlFor="fresher"
              className="flex cursor-pointer items-center gap-3 rounded-md border border-border/60 p-3 transition-colors hover:bg-muted/20"
            >
              <input
                id="fresher"
                type="checkbox"
                checked={profile.is_fresher}
                onChange={(e) =>
                  setProfile((prev) => ({
                    ...prev,
                    is_fresher: e.target.checked,
                    years_experience: e.target.checked ? 0 : prev.years_experience,
                  }))
                }
                className="h-4 w-4 rounded border-input accent-primary"
              />
              <div>
                <p className="text-[13px] font-medium">I&apos;m a fresher</p>
                <p className="text-[11px] text-muted-foreground">0 years of experience</p>
              </div>
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="linkedin" className="text-[12px]">LinkedIn Profile URL</Label>
              <Input
                id="linkedin"
                value={profile.linkedin_profile_url}
                onChange={(e) => setProfile((prev) => ({ ...prev, linkedin_profile_url: e.target.value }))}
                placeholder="https://linkedin.com/in/your-profile"
                className="h-9"
              />
            </div>
          </div>
        </section>

        {/* Skills */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-purple-50 dark:bg-purple-950/30">
              <Code className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <h2 className="text-[14px] font-semibold">Skills</h2>
              <p className="text-[11px] text-muted-foreground">Add your technical and professional skills</p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addSkill())}
                placeholder="e.g. React, Python, SQL"
                className="h-9"
              />
              <Button type="button" variant="outline" size="sm" onClick={addSkill} className="h-9 px-3 shrink-0">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {profile.skills.map((skill) => (
                <Badge key={skill} variant="secondary" className="gap-1 rounded-md pl-2.5 pr-1.5 py-1 text-[12px]">
                  {skill}
                  <button onClick={() => removeSkill(skill)} className="rounded p-0.5 hover:bg-foreground/10 transition-colors">
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
              {profile.skills.length === 0 && (
                <p className="text-[12px] text-muted-foreground">No skills added yet</p>
              )}
            </div>
          </div>
        </section>

        {/* Education */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-50 dark:bg-indigo-950/30">
                <GraduationCap className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h2 className="text-[14px] font-semibold">Education</h2>
                <p className="text-[11px] text-muted-foreground">
                  {profile.is_fresher
                    ? "Your college and degree — critical for campus placements"
                    : "Your academic background"}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-[12px] gap-1"
              onClick={() =>
                setProfile((prev) => ({
                  ...prev,
                  education: [
                    ...prev.education,
                    { degree: "", college: "", year: null, gpa: null },
                  ],
                }))
              }
            >
              <Plus className="h-3 w-3" />
              Add Education
            </Button>
          </div>
          <div className="space-y-3">
            {profile.education.map((edu, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-border/60 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 space-y-2.5">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <Input
                        placeholder="Degree (e.g. B.Tech CSE, BCA, MCA)"
                        value={edu.degree}
                        onChange={(e) => {
                          const updated = [...profile.education];
                          updated[idx] = { ...updated[idx], degree: e.target.value };
                          setProfile((prev) => ({ ...prev, education: updated }));
                        }}
                        className="h-9"
                      />
                      <Input
                        placeholder="College (e.g. IIT Bombay, VIT Vellore)"
                        value={edu.college}
                        onChange={(e) => {
                          const updated = [...profile.education];
                          updated[idx] = { ...updated[idx], college: e.target.value };
                          setProfile((prev) => ({ ...prev, education: updated }));
                        }}
                        className="h-9"
                      />
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <Input
                        type="number"
                        placeholder="Graduation year"
                        inputMode="numeric"
                        value={edu.year ?? ""}
                        onChange={(e) => {
                          const updated = [...profile.education];
                          updated[idx] = {
                            ...updated[idx],
                            year: e.target.value ? parseInt(e.target.value) : null,
                          };
                          setProfile((prev) => ({ ...prev, education: updated }));
                        }}
                        className="h-9"
                      />
                      <Input
                        type="number"
                        placeholder="CGPA (e.g. 8.5)"
                        inputMode="decimal"
                        step="0.1"
                        min="0"
                        max="10"
                        value={edu.gpa ?? ""}
                        onChange={(e) => {
                          const updated = [...profile.education];
                          updated[idx] = {
                            ...updated[idx],
                            gpa: e.target.value ? parseFloat(e.target.value) : null,
                          };
                          setProfile((prev) => ({ ...prev, education: updated }));
                        }}
                        className="h-9"
                      />
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      setProfile((prev) => ({
                        ...prev,
                        education: prev.education.filter((_, i) => i !== idx),
                      }))
                    }
                    className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {profile.education.length === 0 && (
              <p className="text-[12px] text-muted-foreground py-2">
                No education added yet{profile.is_fresher ? " — add your college to improve alumni-based referral matching" : ""}
              </p>
            )}
          </div>
        </section>

        {/* Fresher sections: Projects, Internships, Certifications */}
        {profile.is_fresher && (
          <>
            {/* Projects */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-50 dark:bg-amber-950/30">
                    <FolderKanban className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <h2 className="text-[14px] font-semibold">Projects</h2>
                    <p className="text-[11px] text-muted-foreground">Showcase your hands-on work — this is your experience</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-[12px] gap-1"
                  onClick={() =>
                    setProfile((prev) => ({
                      ...prev,
                      projects: [
                        ...prev.projects,
                        { name: "", description: "", tech_stack: [], url: "", duration: "" },
                      ],
                    }))
                  }
                >
                  <Plus className="h-3 w-3" />
                  Add Project
                </Button>
              </div>
              <div className="space-y-3">
                {profile.projects.map((project, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-border/60 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-2.5">
                        <Input
                          placeholder="Project name"
                          value={project.name}
                          onChange={(e) => {
                            const updated = [...profile.projects];
                            updated[idx] = { ...updated[idx], name: e.target.value };
                            setProfile((prev) => ({ ...prev, projects: updated }));
                          }}
                          className="h-9"
                        />
                        <Input
                          placeholder="Brief description"
                          value={project.description}
                          onChange={(e) => {
                            const updated = [...profile.projects];
                            updated[idx] = { ...updated[idx], description: e.target.value };
                            setProfile((prev) => ({ ...prev, projects: updated }));
                          }}
                          className="h-9"
                        />
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <Input
                            placeholder="Tech stack (comma-separated)"
                            value={project.tech_stack.join(", ")}
                            onChange={(e) => {
                              const updated = [...profile.projects];
                              updated[idx] = {
                                ...updated[idx],
                                tech_stack: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                              };
                              setProfile((prev) => ({ ...prev, projects: updated }));
                            }}
                            className="h-9"
                          />
                          <Input
                            placeholder="Project URL (optional)"
                            value={project.url}
                            onChange={(e) => {
                              const updated = [...profile.projects];
                              updated[idx] = { ...updated[idx], url: e.target.value };
                              setProfile((prev) => ({ ...prev, projects: updated }));
                            }}
                            className="h-9"
                          />
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          setProfile((prev) => ({
                            ...prev,
                            projects: prev.projects.filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {profile.projects.length === 0 && (
                  <p className="text-[12px] text-muted-foreground py-2">
                    No projects added yet — add projects to strengthen your profile
                  </p>
                )}
              </div>
            </section>

            {/* Internships */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-cyan-50 dark:bg-cyan-950/30">
                    <Building2 className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                  </div>
                  <div>
                    <h2 className="text-[14px] font-semibold">Internships</h2>
                    <p className="text-[11px] text-muted-foreground">Industry experience that sets you apart</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-[12px] gap-1"
                  onClick={() =>
                    setProfile((prev) => ({
                      ...prev,
                      internships: [
                        ...prev.internships,
                        { title: "", company: "", from_date: "", to_date: "", description: "" },
                      ],
                    }))
                  }
                >
                  <Plus className="h-3 w-3" />
                  Add Internship
                </Button>
              </div>
              <div className="space-y-3">
                {profile.internships.map((internship, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-border/60 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-2.5">
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <Input
                            placeholder="Job title"
                            value={internship.title}
                            onChange={(e) => {
                              const updated = [...profile.internships];
                              updated[idx] = { ...updated[idx], title: e.target.value };
                              setProfile((prev) => ({ ...prev, internships: updated }));
                            }}
                            className="h-9"
                          />
                          <Input
                            placeholder="Company name"
                            value={internship.company}
                            onChange={(e) => {
                              const updated = [...profile.internships];
                              updated[idx] = { ...updated[idx], company: e.target.value };
                              setProfile((prev) => ({ ...prev, internships: updated }));
                            }}
                            className="h-9"
                          />
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <Input
                            type="month"
                            placeholder="From"
                            value={internship.from_date}
                            onChange={(e) => {
                              const updated = [...profile.internships];
                              updated[idx] = { ...updated[idx], from_date: e.target.value };
                              setProfile((prev) => ({ ...prev, internships: updated }));
                            }}
                            className="h-9"
                          />
                          <Input
                            type="month"
                            placeholder="To"
                            value={internship.to_date}
                            onChange={(e) => {
                              const updated = [...profile.internships];
                              updated[idx] = { ...updated[idx], to_date: e.target.value };
                              setProfile((prev) => ({ ...prev, internships: updated }));
                            }}
                            className="h-9"
                          />
                        </div>
                        <Input
                          placeholder="What did you work on?"
                          value={internship.description}
                          onChange={(e) => {
                            const updated = [...profile.internships];
                            updated[idx] = { ...updated[idx], description: e.target.value };
                            setProfile((prev) => ({ ...prev, internships: updated }));
                          }}
                          className="h-9"
                        />
                      </div>
                      <button
                        onClick={() =>
                          setProfile((prev) => ({
                            ...prev,
                            internships: prev.internships.filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {profile.internships.length === 0 && (
                  <p className="text-[12px] text-muted-foreground py-2">
                    No internships added yet
                  </p>
                )}
              </div>
            </section>

            {/* Certifications */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-rose-50 dark:bg-rose-950/30">
                    <Award className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                  </div>
                  <div>
                    <h2 className="text-[14px] font-semibold">Certifications</h2>
                    <p className="text-[11px] text-muted-foreground">Validated skills that boost your ATS score</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-[12px] gap-1"
                  onClick={() =>
                    setProfile((prev) => ({
                      ...prev,
                      certifications: [
                        ...prev.certifications,
                        { name: "", issuer: "", year: null, url: "" },
                      ],
                    }))
                  }
                >
                  <Plus className="h-3 w-3" />
                  Add Certification
                </Button>
              </div>
              <div className="space-y-3">
                {profile.certifications.map((cert, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-border/60 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-2.5">
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <Input
                            placeholder="Certification name"
                            value={cert.name}
                            onChange={(e) => {
                              const updated = [...profile.certifications];
                              updated[idx] = { ...updated[idx], name: e.target.value };
                              setProfile((prev) => ({ ...prev, certifications: updated }));
                            }}
                            className="h-9"
                          />
                          <Input
                            placeholder="Issuing organization"
                            value={cert.issuer}
                            onChange={(e) => {
                              const updated = [...profile.certifications];
                              updated[idx] = { ...updated[idx], issuer: e.target.value };
                              setProfile((prev) => ({ ...prev, certifications: updated }));
                            }}
                            className="h-9"
                          />
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <Input
                            type="number"
                            placeholder="Year obtained"
                            inputMode="numeric"
                            value={cert.year ?? ""}
                            onChange={(e) => {
                              const updated = [...profile.certifications];
                              updated[idx] = {
                                ...updated[idx],
                                year: e.target.value ? parseInt(e.target.value) : null,
                              };
                              setProfile((prev) => ({ ...prev, certifications: updated }));
                            }}
                            className="h-9"
                          />
                          <Input
                            placeholder="Verification URL (optional)"
                            value={cert.url}
                            onChange={(e) => {
                              const updated = [...profile.certifications];
                              updated[idx] = { ...updated[idx], url: e.target.value };
                              setProfile((prev) => ({ ...prev, certifications: updated }));
                            }}
                            className="h-9"
                          />
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          setProfile((prev) => ({
                            ...prev,
                            certifications: prev.certifications.filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {profile.certifications.length === 0 && (
                  <p className="text-[12px] text-muted-foreground py-2">
                    No certifications added yet
                  </p>
                )}
              </div>
            </section>
          </>
        )}

        {/* Resume */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-green-50 dark:bg-green-950/30">
              <FileUp className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="text-[14px] font-semibold">Resume</h2>
              <p className="text-[11px] text-muted-foreground">PDF or DOCX, max 10MB</p>
            </div>
          </div>
          {profile.resume_url ? (
            <div className="flex items-center gap-3 rounded-md border border-border/60 bg-muted/20 p-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10">
                <FileText className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium truncate">
                  {profile.resume_url.split("/").pop()}
                </p>
                <p className="text-[11px] text-muted-foreground">Uploaded</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="text-[12px]"
                onClick={() => document.getElementById("resume-replace")?.click()}
              >
                Replace
              </Button>
              <input
                id="resume-replace"
                type="file"
                accept=".pdf,.docx"
                onChange={handleResumeUpload}
                className="hidden"
              />
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center gap-3 rounded-md border-2 border-dashed border-border/50 p-8 text-center transition-all hover:border-primary/30 hover:bg-muted/10">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted">
                <Upload className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-[13px] font-medium">
                  {uploading ? "Uploading..." : "Click to upload your resume"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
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
        </section>
      </div>
    </div>
  );
}
