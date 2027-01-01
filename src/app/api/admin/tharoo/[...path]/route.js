import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ADMIN_COOKIE_NAME, verifyAdminToken } from '@/lib/auth';
import { isSafeSubPath } from '@/lib/adminSecurity';

const THAROO_API = (process.env.NEXT_PUBLIC_THAROO_API_URL || 'http://127.0.0.1:4000')
  .replace(/\/$/, '')
  .replace(/^http:\/\/localhost:/i, 'http://127.0.0.1:');
const THAROO_ADMIN_KEY = (process.env.THAROO_REALTIME_API_KEY || '').trim();
const noStoreHeaders = { 'Cache-Control': 'private, no-store' };

async function isAdmin() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value);
}

async function proxy(request, context) {
  if (!(await isAdmin())) {
    return NextResponse.json(
      { success: false, error: { message: 'Portfolio admin login required' } },
      { status: 401, headers: noStoreHeaders }
    );
  }

  if (!THAROO_ADMIN_KEY) {
    return NextResponse.json(
      { success: false, error: { message: 'THAROO_REALTIME_API_KEY is not configured.' } },
      { status: 503, headers: noStoreHeaders }
    );
  }

  const { path = [] } = await context.params;
  const subPath = Array.isArray(path) ? path.join('/') : String(path || '');
  if (!isSafeSubPath(subPath)) {
    return NextResponse.json(
      { success: false, error: { message: 'Invalid Tharoo admin path.' } },
      { status: 400, headers: noStoreHeaders }
    );
  }

  const search = request.nextUrl?.search || '';
  const targetUrl = `${THAROO_API}/api/v1/admin/${subPath}${search}`;

  const headers = {
    'x-tharoo-admin-key': THAROO_ADMIN_KEY,
  };

  let body;
  if (!['GET', 'HEAD'].includes(request.method)) {
    const contentType = request.headers.get('content-type');
    if (contentType) headers['content-type'] = contentType;
    body = await request.text();
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      body: body && body.length > 0 ? body : undefined,
      cache: 'no-store',
    });

    const data = await upstream.json().catch(() => ({
      success: false,
      error: { message: `Invalid response from Tharoo API (${upstream.status})` },
    }));

    return NextResponse.json(data, { status: upstream.status, headers: noStoreHeaders });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: { message: err?.message || `Unable to reach Tharoo API at ${THAROO_API}` },
      },
      { status: 502, headers: noStoreHeaders }
    );
  }
}

export async function GET(request, context) {
  return proxy(request, context);
}

export async function POST(request, context) {
  return proxy(request, context);
}

export async function PATCH(request, context) {
  return proxy(request, context);
}

export async function DELETE(request, context) {
  return proxy(request, context);
}
