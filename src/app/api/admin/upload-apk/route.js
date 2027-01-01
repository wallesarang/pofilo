import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';

async function isAdmin() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value);
}

export async function POST(request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    if (!String(file.name || '').toLowerCase().endsWith('.apk')) {
      return NextResponse.json({ error: 'Only .apk files are allowed' }, { status: 400 });
    }
    if (file.size > 150 * 1024 * 1024) {
      return NextResponse.json({ error: 'APK exceeds 150 MB limit' }, { status: 400 });
    }

    // Check environment variables
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    const endpoint = process.env.R2_ENDPOINT;
    const bucketName = process.env.R2_BUCKET_NAME || 'nof-backups';

    if (!accessKeyId || !secretAccessKey || !endpoint) {
      return NextResponse.json(
        { error: 'Cloudflare R2 credentials are not configured in .env' },
        { status: 500 }
      );
    }

    // Read file data into buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Initialize S3 client for Cloudflare R2
    const s3Client = new S3Client({
      region: 'auto',
      endpoint: endpoint,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });

    const fileName = 'RemoteConnect.apk';

    // Upload command
    const uploadCommand = new PutObjectCommand({
      Bucket: bucketName,
      Key: fileName,
      Body: buffer,
      ContentType: 'application/vnd.android.package-archive',
      CacheControl: 'no-cache, no-store, must-revalidate',
    });

    await s3Client.send(uploadCommand);

    // Parse Account ID from R2 endpoint to build target URL
    // e.g. https://f14e378c5591f15b014811b0b777bece.r2.cloudflarestorage.com
    let accountId = '';
    try {
      const url = new URL(endpoint);
      const hostParts = url.hostname.split('.');
      if (hostParts.length > 0) {
        accountId = hostParts[0];
      }
    } catch (e) {
      // Fallback
    }

    // Build the default R2 file access URL
    const fileUrl = accountId 
      ? `https://${bucketName}.${accountId}.r2.cloudflarestorage.com/${fileName}`
      : `${endpoint}/${bucketName}/${fileName}`;

    return NextResponse.json({
      success: true,
      fileName,
      url: fileUrl,
      bucketName,
    });
  } catch (error) {
    console.error('R2 Upload Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to upload to Cloudflare R2' },
      { status: 500 }
    );
  }
}
