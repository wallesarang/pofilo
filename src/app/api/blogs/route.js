import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE_NAME, verifyAdminToken } from "@/lib/auth";
import { escapeHtml } from "@/lib/adminSecurity";
import { triggerInstantIndexing } from "@/lib/indexing";
import { createNotification } from "@/lib/notifications";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function isAdmin() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value);
}

export async function GET() {
  try {
    // Use service role key — bypasses RLS so admin + public reads always work
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { data, error } = await supabase
      .from("blogs")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
    });
  } catch (error) {
    console.error("[GET /api/blogs]", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const body = await req.json();

    console.log("[POST /api/blogs] Inserting:", body.title);

    // ── Auto-deduplicate slug ─────────────────────────────────────────
    let slug = body.slug;
    let insertData = null;
    let insertError = null;
    let attempt = 0;
    const MAX_ATTEMPTS = 10;

    while (attempt < MAX_ATTEMPTS) {
      const trySlug = attempt === 0 ? slug : `${body.slug}-${attempt + 1}`;
      const result = await supabase
        .from("blogs")
        .insert([{ ...body, slug: trySlug }])
        .select()
        .single();

      if (!result.error) {
        insertData = result.data;
        break;
      }

      // Only retry on duplicate slug — throw immediately on other errors
      if (result.error.code === "23505" && result.error.message.includes("slug")) {
        console.warn(`[POST /api/blogs] Slug "${trySlug}" taken, trying suffix -${attempt + 2}`);
        attempt++;
        continue;
      }

      insertError = result.error;
      break;
    }

    if (insertError) {
      console.error("[POST /api/blogs] Insert error:", insertError.message);
      throw insertError;
    }
    if (!insertData) throw new Error("Failed to insert after 10 slug attempts");
    const data = insertData;

    console.log("[POST /api/blogs] Success, id:", data.id, "slug:", data.slug);


    // Newsletter — wrapped in try/catch so failure never blocks the blog save
    try {
      const { data: subscribers } = await supabase
        .from("subscribers")
        .select("email");

      if (subscribers && subscribers.length > 0 && process.env.RESEND_API_KEY) {
        const emailList = subscribers.map((s) => s.email);
        // Use data.slug (may be -2/-3 if deduplicated) + UTM for source tracking
        const postUrl = `https://5araang.in/blog/${data.slug}?utm_source=email&utm_medium=newsletter&utm_campaign=new_post`;

        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: "Sarang Blog <blog@5araang.in>",
            to: emailList,
            subject: `New Blog Post: ${data.title}`,
            html: `
              <div style="font-family:sans-serif;max-width:600px;margin:auto;padding:32px;">
                <h2 style="color:#ff6b1a;">${escapeHtml(data.title)}</h2>
                <p style="color:#555;">${escapeHtml(data.meta_description || "Read my latest blog post now.")}</p>
                <a href="${postUrl}" style="display:inline-block;padding:12px 24px;background:#ff6b1a;color:#000;text-decoration:none;font-weight:bold;border-radius:8px;margin-top:20px;">
                  Read Article
                </a>
              </div>
            `,
          }),
        });
      }
    } catch (newsletterErr) {
      // Newsletter failure is non-fatal — log it, but still return success
      console.error("[POST /api/blogs] Newsletter error (non-fatal):", newsletterErr.message);
    }

    // ── Instant Search Engine Indexing Pings (Google & IndexNow) ─────────
    triggerInstantIndexing([
      `https://5araang.in/blog/${data.slug}`,
      "https://5araang.in/blog"
    ]);

    // ── Live notification popup for visitors ─────────────────────────────
    try {
      await createNotification({
        title: data.title,
        message: `${data.title} new arrived`,
        type: 'blog',
        link: `/blog/${data.slug}`,
        image_url: data.image_url || '',
      });
    } catch (notifErr) {
      console.warn("[POST /api/blogs] Notification error (non-fatal):", notifErr.message);
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("[POST /api/blogs] Fatal error:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
