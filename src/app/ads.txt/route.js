import { NextResponse } from 'next/server';

export async function GET() {
  const publisherId = process.env.NEXT_PUBLIC_GOOGLE_ADSENSE_ID || 'ca-pub-8293822128703110';
  // Strip 'ca-' prefix if user entered ca-pub-xxx instead of pub-xxx
  const cleanPubId = publisherId.replace(/^ca-/, '');

  const adsTxtContent = `google.com, ${cleanPubId}, DIRECT, f08c47fec0942fa0
`;

  return new NextResponse(adsTxtContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=43200',
    },
  });
}
