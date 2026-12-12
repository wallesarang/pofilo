import { supabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function POST(req, { params }) {
  try {
    const { id } = await params;

    // Fetch current likes
    const { data: current } = await supabase
      .from("blogs")
      .select("likes")
      .eq("id", id)
      .single();

    if (current) {
      await supabase
        .from("blogs")
        .update({ likes: (current.likes || 0) + 1 })
        .eq("id", id);
    }

    return NextResponse.json({ ok: true, likes: (current.likes || 0) + 1 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
