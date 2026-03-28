"use client";

import { useSearchParams } from "next/navigation";
import { ConnectionImportWizard } from "@/components/referrals/connection-import-wizard";

export default function ImportPage() {
  const searchParams = useSearchParams();
  const fromLinkedIn = searchParams.get("from") === "linkedin";

  return (
    <div className="space-y-6">
      {fromLinkedIn && (
        <div className="mx-auto max-w-lg rounded-lg border border-primary/20 bg-primary/5 p-4 text-center">
          <p className="text-sm font-medium">
            Welcome! You signed in with LinkedIn.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Import your connections to unlock referral path discovery. RoleForge
            will map your network to companies that are hiring.
          </p>
        </div>
      )}

      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">
          Import Connections
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Upload your LinkedIn connections CSV to discover referral paths.
        </p>
      </div>

      <ConnectionImportWizard />
    </div>
  );
}
