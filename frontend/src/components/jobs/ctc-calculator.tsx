"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useCTCBreakup } from "@/hooks/use-applications";
import { cn } from "@/lib/utils";
import {
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Calculator,
} from "lucide-react";

const CITIES = [
  "Bangalore",
  "Mumbai",
  "Delhi NCR",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Kolkata",
  "Noida",
  "Gurgaon",
  "Other",
];

interface CTCCalculatorProps {
  defaultCtc?: number | null;
  defaultCity?: string | null;
  compact?: boolean;
}

function formatIndian(num: number): string {
  const str = Math.round(num).toString();
  // Indian numbering: last 3 digits, then groups of 2
  if (str.length <= 3) return str;
  const last3 = str.slice(-3);
  const rest = str.slice(0, -3);
  const grouped = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${grouped},${last3}`;
}

function formatLakhsCompact(num: number): string {
  if (num >= 100000) {
    const lakhs = num / 100000;
    return `${lakhs.toFixed(lakhs % 1 === 0 ? 0 : 2)}L`;
  }
  if (num >= 1000) {
    const k = num / 1000;
    return `${k.toFixed(k % 1 === 0 ? 0 : 1)}K`;
  }
  return formatIndian(num);
}

export function CTCCalculator({
  defaultCtc,
  defaultCity,
  compact = false,
}: CTCCalculatorProps) {
  const [ctc, setCtc] = useState<number | null>(defaultCtc ?? null);
  const [city, setCity] = useState(defaultCity || "Bangalore");
  const [regime, setRegime] = useState<"new" | "old">("new");
  const [expanded, setExpanded] = useState(false);

  const { data, isLoading, isFetching } = useCTCBreakup(ctc, city, regime);

  // Compact inline display (for job cards)
  if (compact && data) {
    return (
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
      >
        <IndianRupee className="h-3 w-3" />
        <span>
          Est. in-hand: <span className="font-semibold text-foreground">
            {formatLakhsCompact(data.summary.in_hand_monthly)}/mo
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-3 w-3" />
        ) : (
          <ChevronDown className="h-3 w-3" />
        )}
      </button>
    );
  }

  return (
    <Card className="rounded-2xl border-border/50">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Calculator className="h-4 w-4 text-primary" />
          CTC Breakup Calculator
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Inputs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label className="text-[11px] font-medium text-muted-foreground">
              CTC (LPA)
            </Label>
            <Input
              type="number"
              placeholder="e.g. 15"
              value={ctc ?? ""}
              onChange={(e) => setCtc(e.target.value ? Number(e.target.value) : null)}
              className="h-9 rounded-xl text-sm"
              min={0}
              max={500}
              step={0.5}
              inputMode="decimal"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[11px] font-medium text-muted-foreground">
              City
            </Label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="flex h-9 w-full rounded-xl border border-input bg-background px-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 col-span-2 sm:col-span-1">
            <Label className="text-[11px] font-medium text-muted-foreground">
              Tax Regime
            </Label>
            <div className="flex gap-1">
              <Button
                variant={regime === "new" ? "default" : "outline"}
                size="sm"
                className="flex-1 h-9 rounded-xl text-xs"
                onClick={() => setRegime("new")}
              >
                New
              </Button>
              <Button
                variant={regime === "old" ? "default" : "outline"}
                size="sm"
                className="flex-1 h-9 rounded-xl text-xs"
                onClick={() => setRegime("old")}
              >
                Old
              </Button>
            </div>
          </div>
        </div>

        {/* Result */}
        {isLoading || isFetching ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : data ? (
          <div className="space-y-3">
            {/* Summary card */}
            <div className="rounded-xl bg-gradient-to-r from-primary/5 to-primary/10 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Estimated Monthly In-Hand
                  </p>
                  <p className="text-2xl font-bold tracking-tight">
                    <span className="text-base text-muted-foreground">&#8377;</span>
                    {formatIndian(data.summary.in_hand_monthly)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Annual In-Hand
                  </p>
                  <p className="text-base font-semibold">
                    &#8377;{formatLakhsCompact(data.summary.in_hand_annual)}
                  </p>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Badge variant="outline" className="rounded-lg text-[10px] px-2 py-0">
                  {data.is_metro ? "Metro" : "Non-Metro"}
                </Badge>
                <Badge variant="outline" className="rounded-lg text-[10px] px-2 py-0">
                  {regime === "new" ? "New" : "Old"} Regime
                </Badge>
                <Badge variant="outline" className="rounded-lg text-[10px] px-2 py-0">
                  Tax: {data.summary.effective_tax_rate}%
                </Badge>
              </div>
            </div>

            {/* Expandable breakup */}
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex w-full items-center justify-between rounded-xl border border-border/50 px-4 py-2.5 text-xs font-medium text-muted-foreground hover:bg-muted/40 transition-colors"
            >
              <span>View Full Breakup</span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {expanded && (
              <div className="space-y-3 animate-in fade-in-0 slide-in-from-top-1 duration-200">
                {/* Earnings */}
                <div className="rounded-xl border border-border/50 p-3">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Earnings (Monthly)
                  </p>
                  <div className="space-y-1.5">
                    <BreakupRow label="Basic" amount={data.breakup.basic_monthly} />
                    <BreakupRow label="HRA" amount={data.breakup.hra_monthly} />
                    <BreakupRow label="Special Allowance" amount={data.breakup.special_allowance_monthly} />
                    <BreakupRow label="Employer PF" amount={data.breakup.pf_employer_monthly} subtle />
                    <BreakupRow label="Gratuity" amount={data.breakup.gratuity_monthly} subtle />
                    <div className="border-t border-border/50 pt-1.5 mt-1.5">
                      <BreakupRow label="Gross" amount={data.summary.gross_monthly} bold />
                    </div>
                  </div>
                </div>

                {/* Deductions */}
                <div className="rounded-xl border border-border/50 p-3">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Deductions (Monthly)
                  </p>
                  <div className="space-y-1.5">
                    <BreakupRow label="Employee PF" amount={data.deductions.pf_employee_monthly} negative />
                    <BreakupRow label="Professional Tax" amount={data.deductions.professional_tax_monthly} negative />
                    <BreakupRow label="Income Tax" amount={data.deductions.income_tax_monthly} negative />
                    <div className="border-t border-border/50 pt-1.5 mt-1.5">
                      <BreakupRow
                        label="In-Hand"
                        amount={data.summary.in_hand_monthly}
                        bold
                        highlight
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : ctc ? (
          <p className="text-xs text-muted-foreground text-center py-4">
            Enter a valid CTC and city to see the breakup.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function BreakupRow({
  label,
  amount,
  bold = false,
  subtle = false,
  negative = false,
  highlight = false,
}: {
  label: string;
  amount: number;
  bold?: boolean;
  subtle?: boolean;
  negative?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className={cn("flex items-center justify-between text-xs", subtle && "text-muted-foreground/60")}>
      <span className={cn(bold && "font-semibold", highlight && "text-primary")}>{label}</span>
      <span className={cn(
        "font-mono",
        bold && "font-semibold",
        negative && "text-red-500 dark:text-red-400",
        highlight && "text-primary font-bold",
      )}>
        {negative ? "- " : ""}&#8377;{formatIndian(amount)}
      </span>
    </div>
  );
}
