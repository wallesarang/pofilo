import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';

const THAROO_API = (process.env.NEXT_PUBLIC_THAROO_API_URL || 'http://127.0.0.1:4000')
  .replace(/\/$/, '')
  .replace(/^http:\/\/localhost:/i, 'http://127.0.0.1:');
const THAROO_ADMIN_KEY = process.env.THAROO_REALTIME_API_KEY || 'dev-realtime-secret';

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

async function proxy(request, context) {
  if (!(await isAdmin())) {
    return NextResponse.json(
      { success: false, error: { message: 'Portfolio admin login required' } },
      { status: 401 }
    );
  }

  const { path = [] } = await context.params;
  const subPath = Array.isArray(path) ? path.join('/') : String(path || '');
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

    return NextResponse.json(data, { status: upstream.status });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: { message: err?.message || `Unable to reach Tharoo API at ${THAROO_API}` },
      },
      { status: 502 }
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
