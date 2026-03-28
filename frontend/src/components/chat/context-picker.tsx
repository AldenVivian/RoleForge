"use client";

import { cn } from "@/lib/utils";
import {
  MessageSquare,
  GraduationCap,
  IndianRupee,
  FileText,
  School,
} from "lucide-react";

export type CoachContext =
  | "general"
  | "interview_prep"
  | "salary_negotiation"
  | "resume_review"
  | "campus_placement";

interface ContextPickerProps {
  value: CoachContext;
  onChange: (context: CoachContext) => void;
  disabled?: boolean;
}

const contexts: {
  id: CoachContext;
  label: string;
  icon: React.ElementType;
  description: string;
}[] = [
  {
    id: "general",
    label: "Career Advice",
    icon: MessageSquare,
    description: "General career guidance",
  },
  {
    id: "interview_prep",
    label: "Interview Prep",
    icon: GraduationCap,
    description: "Company-specific preparation",
  },
  {
    id: "salary_negotiation",
    label: "Salary Negotiation",
    icon: IndianRupee,
    description: "CTC negotiation and benchmarks",
  },
  {
    id: "resume_review",
    label: "Resume Review",
    icon: FileText,
    description: "ATS optimization tips",
  },
  {
    id: "campus_placement",
    label: "Campus Placement",
    icon: School,
    description: "Aptitude, coding rounds, HR prep",
  },
];

export function ContextPicker({
  value,
  onChange,
  disabled,
}: ContextPickerProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {contexts.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          disabled={disabled}
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all",
            "border border-border/50",
            value === id
              ? "bg-primary text-primary-foreground border-primary shadow-sm"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
            disabled && "opacity-50 cursor-not-allowed"
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}
