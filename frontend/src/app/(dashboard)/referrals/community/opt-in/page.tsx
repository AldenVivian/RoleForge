"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useCreateReferrerProfile } from "@/hooks/use-referrals";
import { toast } from "sonner";

export default function OptInPage() {
  const router = useRouter();
  const createProfile = useCreateReferrerProfile();

  const [form, setForm] = useState({
    company_name: "",
    job_title: "",
    department: "",
    display_name: "",
    bio: "",
    alma_mater: "",
    max_referrals_per_month: 5,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company_name || !form.display_name) {
      toast.error("Company name and display name are required");
      return;
    }

    try {
      await createProfile.mutateAsync({
        company_name: form.company_name,
        job_title: form.job_title || undefined,
        department: form.department || undefined,
        display_name: form.display_name,
        bio: form.bio || undefined,
        alma_mater: form.alma_mater || undefined,
        max_referrals_per_month: form.max_referrals_per_month,
      });
      toast.success("You're now a referrer!");
      router.push("/referrals/community");
    } catch {
      toast.error("Failed to create referrer profile");
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">
          Become a Referrer
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Help fellow job seekers by offering referrals at your company.
        </p>
      </div>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base">Your Referrer Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="company_name">Company Name *</Label>
              <Input
                id="company_name"
                placeholder="e.g., Google, Flipkart, TCS"
                value={form.company_name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, company_name: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="display_name">Display Name *</Label>
              <Input
                id="display_name"
                placeholder="e.g., Amit K."
                value={form.display_name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, display_name: e.target.value }))
                }
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Shown to candidates. Use first name + last initial for privacy.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="job_title">Job Title</Label>
                <Input
                  id="job_title"
                  placeholder="e.g., Senior Engineer"
                  value={form.job_title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, job_title: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  placeholder="e.g., Engineering"
                  value={form.department}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, department: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="alma_mater">Alma Mater</Label>
              <Input
                id="alma_mater"
                placeholder="e.g., IIT Bombay"
                value={form.alma_mater}
                onChange={(e) =>
                  setForm((f) => ({ ...f, alma_mater: e.target.value }))
                }
              />
              <p className="text-[11px] text-muted-foreground">
                Helps match with alumni from the same institution.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bio">Why do you refer?</Label>
              <Textarea
                id="bio"
                placeholder="I believe in paying it forward..."
                value={form.bio}
                onChange={(e) =>
                  setForm((f) => ({ ...f, bio: e.target.value }))
                }
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="max_referrals">Max referrals per month</Label>
              <Input
                id="max_referrals"
                type="number"
                min={1}
                max={20}
                value={form.max_referrals_per_month}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    max_referrals_per_month: parseInt(e.target.value) || 5,
                  }))
                }
                className="w-24"
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={createProfile.isPending}
            >
              {createProfile.isPending ? "Creating..." : "Become a Referrer"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
