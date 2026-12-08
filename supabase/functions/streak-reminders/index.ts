import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async () => {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const resendApiKey = Deno.env.get("RESEND_API_KEY") ?? "";

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: "Missing Supabase service configuration." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

    const { data: yesterdaySessions, error: sessionErr } = await supabase
      .from("reading_sessions")
      .select("user_id")
      .eq("session_date", yesterday);

    if (sessionErr) throw sessionErr;

    const { data: todaySessions, error: todayErr } = await supabase
      .from("reading_sessions")
      .select("user_id")
      .eq("session_date", today);

    if (todayErr) throw todayErr;

    const readTodaySet = new Set((todaySessions ?? []).map((row) => row.user_id));
    const candidateIds = Array.from(
      new Set((yesterdaySessions ?? []).map((row) => row.user_id))
    ).filter((id) => !readTodaySet.has(id));

    if (!resendApiKey || candidateIds.length === 0) {
      return new Response(
        JSON.stringify({
          checkedDate: today,
          candidatesFound: candidateIds.length,
          emailsSent: 0,
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    let emailsSent = 0;
    for (const userId of candidateIds) {
      const { data: authUser } = await supabase.auth.admin.getUserById(userId);
      const email = authUser?.user?.email;
      if (!email) continue;

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: "PageTurn <noreply@pageturn.app>",
          to: [email],
          subject: "Your reading desk is waiting",
          html: "<p>You read yesterday on PageTurn. Ten quiet minutes today will keep your reading cadence intact.</p>",
        }),
      });

      if (res.ok) {
        emailsSent += 1;
      }
    }

    return new Response(
      JSON.stringify({
        checkedDate: today,
        candidatesFound: candidateIds.length,
        emailsSent,
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
});
