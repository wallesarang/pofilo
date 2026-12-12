import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createNotification } from "@/lib/notifications";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY; 

export async function DELETE(req, { params }) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { id } = await params;   // ← await required in Next.js 15

    const { error } = await supabase
      .from("blogs")
      .delete()
      .eq("id", id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { id } = await params;   // ← await required in Next.js 15
    const body = await req.json();

    const { data, error } = await supabase
      .from("blogs")
      .update(body)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    if (body.title || body.content) {
      createNotification({
        title: data.title,
        message: `${data.title} updated`,
        type: 'blog',
        link: `/blog/${data.slug}`,
        image_url: data.image_url || '',
      }).catch(() => {});
    }

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
