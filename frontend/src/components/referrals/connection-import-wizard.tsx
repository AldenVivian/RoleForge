"use client";

import { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useImportCSV } from "@/hooks/use-referrals";
import {
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  Loader2,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import type { ImportStats } from "@/types/referral";

type Step = "instructions" | "upload" | "consent" | "preview" | "importing" | "complete";

export function ConnectionImportWizard() {
  const [step, setStep] = useState<Step>("instructions");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [stats, setStats] = useState<ImportStats | null>(null);
  const [consentGiven, setConsentGiven] = useState(false);
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const importMutation = useImportCSV();

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        setSelectedFile(file);
        setStep("upload");
      }
    },
    []
  );

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith(".csv")) {
      setSelectedFile(file);
      setStep("upload");
    }
  }, []);

  const parsePreview = useCallback(async (file: File) => {
    const text = await file.text();
    const lines = text.split('\n').filter(line => line.trim());
    const rows = lines.slice(0, 6).map(line => {
      // Simple CSV parse: split by comma, handle quoted fields
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      for (const char of line) {
        if (char === '"') { inQuotes = !inQuotes; }
        else if (char === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
        else { current += char; }
      }
      result.push(current.trim());
      return result;
    });
    setPreviewRows(rows);
  }, []);

  const handleImport = async () => {
    if (!selectedFile) return;
    setStep("importing");
    try {
      const result = await importMutation.mutateAsync(selectedFile);
      setStats(result);
      setStep("complete");
    } catch {
      setStep("upload");
    }
  };

  const stepIndicators = ["instructions", "upload", "consent", "preview", "complete"] as const;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Step indicator */}
      <div className="flex items-center justify-center gap-2">
        {stepIndicators.map((s, i) => {
          const currentIndex = stepIndicators.indexOf(
            step === "importing" ? "preview" : step as typeof stepIndicators[number]
          );
          const isActive = step === s || (step === "importing" && s === "preview");
          const isPast = i < currentIndex;

          return (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : isPast
                      ? "bg-primary/20 text-primary"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {i + 1}
              </div>
              {i < stepIndicators.length - 1 && (
                <div className="h-px w-12 bg-border" />
              )}
            </div>
          );
        })}
      </div>

      {/* Step 1: Instructions */}
      {step === "instructions" && (
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Import LinkedIn Connections</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Export your LinkedIn connections as a CSV to discover referral paths.
            </p>

            <div className="rounded-lg border p-4 space-y-3">
              <h3 className="text-sm font-semibold">How to export:</h3>
              <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                <li>
                  Go to{" "}
                  <a
                    href="https://www.linkedin.com/mypreferences/d/download-my-data"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline inline-flex items-center gap-0.5"
                  >
                    LinkedIn Data Export
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
                <li>Select &ldquo;Connections&rdquo; under &ldquo;Want something in particular?&rdquo;</li>
                <li>Click &ldquo;Request archive&rdquo;</li>
                <li>Wait for email from LinkedIn (usually 10-15 minutes)</li>
                <li>Download the ZIP and extract the <code className="text-xs bg-muted px-1 py-0.5 rounded">Connections.csv</code> file</li>
              </ol>
            </div>

            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              className="relative flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-8 hover:border-primary/50 transition-colors cursor-pointer"
            >
              <Upload className="h-8 w-8 text-muted-foreground" />
              <div className="text-center">
                <p className="text-sm font-medium">
                  Drag and drop your CSV file here
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  or click to browse
                </p>
              </div>
              <input
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: File selected, confirm */}
      {step === "upload" && selectedFile && (
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Confirm Import</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <FileText className="h-8 w-8 text-primary" />
              <div>
                <p className="text-sm font-medium">{selectedFile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>

            {importMutation.isError && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                <AlertCircle className="h-4 w-4 text-destructive shrink-0" />
                <p className="text-sm text-destructive">
                  {importMutation.error?.message || "Import failed. Please check your CSV format."}
                </p>
              </div>
            )}

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedFile(null);
                  setStep("instructions");
                }}
              >
                Back
              </Button>
              <Button onClick={() => setStep("consent")}>
                Next
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: DPDP Consent */}
      {step === "consent" && (
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Data Privacy Consent</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3 text-sm">
              <p className="font-medium">What we store from your LinkedIn connections:</p>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li>Name, job title, and company of each connection</li>
                <li>LinkedIn profile URL (for matching)</li>
                <li>Connection date and education details (if available)</li>
              </ul>
              <p className="font-medium mt-3">How this data is used:</p>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li>To discover referral paths to companies you're interested in</li>
                <li>To compute warmth scores for better referral targeting</li>
                <li>Your connections' data is never shared with other users</li>
              </ul>
              <p className="font-medium mt-3">Your rights:</p>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li>You can delete all imported connections at any time</li>
                <li>Data is stored securely and only accessible to you</li>
              </ul>
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/40 p-3 transition-colors hover:bg-muted/30">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              <p className="text-sm">
                I consent to RoleForge storing my LinkedIn connections data as described above, in accordance with the Digital Personal Data Protection Act, 2023.
              </p>
            </label>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep("upload")}>
                Back
              </Button>
              <Button
                disabled={!consentGiven}
                onClick={async () => {
                  if (selectedFile) {
                    await parsePreview(selectedFile);
                  }
                  setStep("preview");
                }}
              >
                Next
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Preview */}
      {step === "preview" && previewRows.length > 0 && (
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Preview Connections</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Showing first {previewRows.length - 1} connections from your file.
            </p>

            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    {previewRows[0]?.map((header, i) => (
                      <th key={i} className="px-3 py-2 text-left font-medium text-muted-foreground">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.slice(1).map((row, i) => (
                    <tr key={i} className="border-b last:border-0">
                      {row.map((cell, j) => (
                        <td key={j} className="px-3 py-2 truncate max-w-[200px]">
                          {cell || <span className="text-muted-foreground/50">&mdash;</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep("consent")}>
                Back
              </Button>
              <Button onClick={handleImport}>
                Import {selectedFile?.name}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Importing */}
      {step === "importing" && (
        <Card className="rounded-xl">
          <CardContent className="py-12 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
            <p className="mt-4 text-sm font-medium">Importing connections...</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Parsing and normalizing company names.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Step 5: Complete */}
      {step === "complete" && stats && (
        <Card className="rounded-xl">
          <CardContent className="py-8 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
              <CheckCircle className="h-7 w-7 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">Import Complete</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Your connections are ready for referral discovery.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto">
              <div className="rounded-lg bg-muted/50 p-3 text-center">
                <p className="text-2xl font-bold text-primary">{stats.imported}</p>
                <p className="text-xs text-muted-foreground">Imported</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3 text-center">
                <p className="text-2xl font-bold text-primary">
                  {stats.companies_matched}
                </p>
                <p className="text-xs text-muted-foreground">
                  Companies with jobs
                </p>
              </div>
            </div>
            {stats.skipped_duplicates > 0 && (
              <p className="text-xs text-muted-foreground">
                {stats.skipped_duplicates} duplicates skipped
              </p>
            )}

            <div className="flex justify-center gap-3 pt-2">
              <Button variant="outline" render={<a href="/referrals/connections" />}>
                View Connections
              </Button>
              <Button render={<a href="/referrals" />}>
                Go to Referrals
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
