import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { supabase } from '@/lib/supabase';
import sharp from 'sharp';

const BUCKET = 'blog-images';

async function isAdmin() {
  const store = await cookies();
  const token = store.get('admin_token')?.value;
  if (!token) return false;
  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    await jwtVerify(token, secret);
    return true;
  } catch {
    return false;
  }
}

export async function POST(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get('file');

  if (!file) return NextResponse.json({ error: 'No file' }, { status: 400 });
  if (!file.type.startsWith('image/')) {
    return NextResponse.json({ error: 'Only images allowed' }, { status: 400 });
  }
  if (file.size > 20 * 1024 * 1024) {
    return NextResponse.json({ error: 'Max 20 MB' }, { status: 400 });
  }

  // Create bucket if it does not exist
  const { data: buckets } = await supabase.storage.listBuckets();
  if (!buckets?.find((b) => b.name === BUCKET)) {
    await supabase.storage.createBucket(BUCKET, { public: true });
  }

  // Convert to WebP, crop to 4:5
  const raw = Buffer.from(await file.arrayBuffer());
  const meta = await sharp(raw).metadata();
  const srcW = meta.width;
  const srcH = meta.height;

  const TARGET_RATIO = 4 / 5;
  let cropW, cropH;
  if (srcW / srcH > TARGET_RATIO) {
    cropH = srcH;
    cropW = Math.round(srcH * TARGET_RATIO);
  } else {
    cropW = srcW;
    cropH = Math.round(srcW / TARGET_RATIO);
  }

  const buffer = await sharp(raw)
    .resize(cropW, cropH, { fit: 'cover', position: 'centre' })
    .resize({ width: Math.min(cropW, 1200), height: Math.min(cropH, 1500), fit: 'cover' })
    .webp({ quality: 85 })
    .toBuffer();

  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(filename, buffer, { contentType: 'image/webp', upsert: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(filename);
  return NextResponse.json({ url: publicUrl });
}
