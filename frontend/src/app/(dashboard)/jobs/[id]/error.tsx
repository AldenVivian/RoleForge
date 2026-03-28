"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Briefcase } from "lucide-react";

export default function JobDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Job detail error:", error);
  }, [error]);

  return (
    <div className="text-center py-16">
      <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
      <h3 className="text-lg font-semibold">Couldn&apos;t load this job</h3>
      <p className="text-sm text-muted-foreground mt-1">
        The job may have been removed or there was a connection issue.
      </p>
      <div className="flex items-center justify-center gap-2 mt-4">
        <Button variant="outline" onClick={reset}>
          Try again
        </Button>
        <Link href="/jobs" className={buttonVariants({ variant: "outline" })}>
          Back to Jobs
        </Link>
      </div>
    </div>
  );
}
