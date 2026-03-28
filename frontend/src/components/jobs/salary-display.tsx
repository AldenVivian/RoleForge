"use client";

import { formatSalaryLPA } from "@/lib/utils";

interface SalaryDisplayProps {
  minLpa: number | null | undefined;
  maxLpa: number | null | undefined;
  className?: string;
}

export function SalaryDisplay({ minLpa, maxLpa, className }: SalaryDisplayProps) {
  const salary = formatSalaryLPA(minLpa, maxLpa);
  const isDisclosed = minLpa != null || maxLpa != null;

  return (
    <span
      className={
        isDisclosed
          ? `font-semibold text-foreground ${className ?? ""}`
          : `text-muted-foreground ${className ?? ""}`
      }
    >
      {salary}
    </span>
  );
}
