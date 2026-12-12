import { supabase } from "@/lib/supabase";
import { Resend } from 'resend';
import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const resend = new Resend(process.env.RESEND_API_KEY || "re_placeholder");

export async function POST(request, context) {
  try {
    // Await the params object before accessing its properties
    const params = await context.params;
    const blogId = params.id;
    
    const body = await request.json();
    let { author_name, content, email, parent_id, is_admin } = body;

    // Secure is_admin check using JWT
    if (is_admin) {
      try {
        const token = request.cookies.get('admin_token')?.value;
        if (!token) throw new Error('No token');
        const secret = new TextEncoder().encode(process.env.JWT_SECRET);
        await jwtVerify(token, secret);
      } catch (err) {
        // Validation failed, strip admin rights
        is_admin = false;
      }
    }

    if (!author_name || !content) {
      return NextResponse.json({ error: 'Name and content are required' }, { status: 400 });
    }

    // Insert comment
    const { data: newComment, error: insertError } = await supabase
      .from('comments')
      .insert([{
        blog_id: blogId,
        author_name: is_admin ? `Sarang` : author_name,
        content,
        email,
        parent_id,
        is_admin: is_admin || false
      }])
      .select()
      .single();

    if (insertError) throw insertError;

    // Send email notification if it's a reply and parent has email
    if (parent_id) {
      const { data: parentComment } = await supabase
        .from('comments')
        .select('author_name, email, content, blog_id')
        .eq('id', parent_id)
        .single();

      if (parentComment && parentComment.email) {
        try {
          await resend.emails.send({
            from: 'Sarang Blog <reply@5araang.in>',
            to: parentComment.email,
            subject: `New reply to your comment from ${is_admin ? 'Sarang' : author_name}`,
            html: `
              <div style="font-family: sans-serif; max-w-2xl">
                <h2>Hi ${parentComment.author_name},</h2>
                <p><strong>${is_admin ? 'Admin - Sarang' : author_name}</strong> just replied to your comment:</p>
                <blockquote style="border-left: 4px solid #ccc; padding-left: 1rem; color: #555;">
                  ${parentComment.content}
                </blockquote>
                <p><strong>Their reply:</strong></p>
                <p>${content}</p>
                <br/>
                <a href="${process.env.NEXT_PUBLIC_SITE_URL}/blog/${blogId}" style="display:inline-block; padding: 10px 20px; background: #ff6b1a; color: white; text-decoration: none; border-radius: 5px;">View Comment</a>
              </div>
            `
          });
        } catch (emailError) {
          console.error("Failed to send email:", emailError);
          // don't fail the comment submission if email fails
        }
      }
    }

    return NextResponse.json(newComment);
  } catch (error) {
    console.error('Error adding comment:', error);
    return NextResponse.json({ error: error.message || error.toString() }, { status: 500 });
  }
}

