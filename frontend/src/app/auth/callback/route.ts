import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Check if this is a LinkedIn OAuth login — sync profile metadata
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const provider = user.app_metadata?.provider;
        const meta = user.user_metadata ?? {};

        if (provider === "linkedin_oidc") {
          // Sync LinkedIn profile data to our profiles table
          const {
            data: { session },
          } = await supabase.auth.getSession();
          const token = session?.access_token;

          if (token) {
            try {
              await fetch(`${BACKEND_URL}/api/v1/profile/sync-linkedin`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  full_name: meta.full_name || meta.name || null,
                  email: meta.email || user.email || null,
                  avatar_url: meta.avatar_url || meta.picture || null,
                  linkedin_sub: meta.sub || null,
                }),
              });
            } catch {
              // Non-blocking — profile sync failure shouldn't prevent login
            }
          }

          // Check if user has connections imported already
          const { count } = await supabase
            .from("referral_connections")
            .select("id", { count: "exact", head: true })
            .eq("user_id", user.id);

          // First LinkedIn login with no connections → redirect to import
          if (count === 0) {
            return NextResponse.redirect(
              `${origin}/referrals/connections/import?from=linkedin`
            );
          }
        }
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Return the user to login on error
  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}
