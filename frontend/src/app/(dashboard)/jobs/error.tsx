"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Briefcase } from "lucide-react";

export default function JobsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Jobs page error:", error);
  }, [error]);

  return (
    <div className="text-center py-16">
      <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
      <h3 className="text-lg font-semibold">Something went wrong</h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
        We couldn&apos;t load the job listings. Please try again.
      </p>
      <Button variant="outline" className="mt-4" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
