import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format salary in LPA (Lakhs Per Annum) format.
 * Examples: "₹12-18 LPA", "₹15 LPA", "Not disclosed"
 */
export function formatSalaryLPA(
  minLpa: number | null | undefined,
  maxLpa: number | null | undefined
): string {
  if (minLpa == null && maxLpa == null) return "Not disclosed";
  if (minLpa != null && maxLpa != null) {
    if (minLpa === maxLpa) return `₹${minLpa} LPA`;
    return `₹${minLpa}-${maxLpa} LPA`;
  }
  if (minLpa != null) return `₹${minLpa}+ LPA`;
  return `Up to ₹${maxLpa} LPA`;
}

/**
 * Format experience range.
 * Examples: "3-5 yrs", "Fresher", "5+ yrs"
 */
export function formatExperience(
  min: number | null | undefined,
  max: number | null | undefined
): string {
  if (min == null && max == null) return "";
  if (min === 0 && (max == null || max === 0)) return "Fresher";
  if (min != null && max != null) {
    if (min === max) return `${min} yrs`;
    if (min === 0) return `0-${max} yrs`;
    return `${min}-${max} yrs`;
  }
  if (min != null) return `${min}+ yrs`;
  return `Up to ${max} yrs`;
}

/**
 * Format relative time (e.g., "2 days ago", "Just now").
 */
export function formatTimeAgo(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "1 day ago";
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/**
 * Get freshness label for a job posting.
 */
export function getFreshnessBadge(
  postedAt: string | null | undefined
): { label: string; variant: "default" | "secondary" | "outline" } | null {
  if (!postedAt) return null;
  const diffMs = new Date().getTime() - new Date(postedAt).getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 1) return { label: "New", variant: "default" };
  if (diffDays < 7) return { label: "Recent", variant: "secondary" };
  return null;
}

/**
 * Get source display name and color.
 */
export function getSourceInfo(source: string): { label: string; color: string; dotColor: string } {
  const map: Record<string, { label: string; color: string; dotColor: string }> = {
    naukri: { label: "Naukri", color: "text-blue-600", dotColor: "bg-blue-500" },
    linkedin: { label: "LinkedIn", color: "text-blue-700", dotColor: "bg-blue-600" },
    instahyre: { label: "Instahyre", color: "text-purple-600", dotColor: "bg-purple-500" },
    cutshort: { label: "Cutshort", color: "text-green-600", dotColor: "bg-green-500" },
    career_page: { label: "Career Page", color: "text-gray-600", dotColor: "bg-gray-400" },
  };
  return map[source] || { label: source, color: "text-gray-500", dotColor: "bg-gray-400" };
}
