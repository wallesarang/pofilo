import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { supabase } from '@/lib/supabase';
import sharp from 'sharp';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';

const BUCKET = 'project-photos';
const ALLOWED_VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogg']);

async function isAdmin() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value);
}

export async function POST(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get('file');

  if (!file) return NextResponse.json({ error: 'No file' }, { status: 400 });
  if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
    return NextResponse.json({ error: 'Only images and videos allowed' }, { status: 400 });
  }
  if (file.size > 50 * 1024 * 1024) {
    return NextResponse.json({ error: 'Max 50 MB' }, { status: 400 });
  }

  // Create bucket if it doesn't exist
  const { data: buckets } = await supabase.storage.listBuckets();
  if (!buckets?.find((b) => b.name === BUCKET)) {
    await supabase.storage.createBucket(BUCKET, { public: true });
  }

  let buffer;
  let contentType;
  let filename;

  if (file.type.startsWith('image/')) {
    const raw = Buffer.from(await file.arrayBuffer());

    buffer = await sharp(raw)
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true
      })
      .webp({ quality: 85 })
      .toBuffer();

    contentType = 'image/webp';
    filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;
  } else {
    // Video — upload as-is with strict extension allowlist
    buffer = Buffer.from(await file.arrayBuffer());
    contentType = file.type;
    const rawExt = String(file.name || '').split('.').pop().toLowerCase();
    const ext = ALLOWED_VIDEO_EXTENSIONS.has(rawExt) ? rawExt : null;
    if (!ext) {
      return NextResponse.json({ error: 'Unsupported video extension' }, { status: 400 });
    }
    filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  }

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(filename, buffer, { contentType, upsert: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(filename);
  return NextResponse.json({ url: publicUrl });
}
