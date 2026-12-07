import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const sessionCookie = 'blog-admin';
const lifetime = 8 * 60 * 60;

function signature(value) {
  const secret = process.env.BLOG_ADMIN_PASSWORD_HASH;
  if (!secret) throw new Error('Admin authentication is not configured.');
  return createHmac('sha256', secret).update('blog-session:' + value).digest('base64url');
}

export function createSession(now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ expires: now + lifetime * 1000, nonce: randomBytes(16).toString('hex') })).toString('base64url');
  return payload + '.' + signature(payload);
}

export function verifySession(token, now = Date.now()) {
  try {
    if (!process.env.BLOG_ADMIN_PASSWORD_HASH || !token || token.length > 512) return false;
    const [payload, signed, extra] = token.split('.');
    if (!payload || !signed || extra) return false;
    const expected = Buffer.from(signature(payload));
    const actual = Buffer.from(signed);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;
    const { expires } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return Number.isFinite(expires) && expires > now && expires <= now + lifetime * 1000;
  } catch {
    return false;
  }
}

export function isAdmin(request) {
  const cookies = request.headers.get('cookie') || '';
  const token = cookies.split(';').map(value => value.trim()).find(value => value.startsWith(sessionCookie + '='))?.slice(sessionCookie.length + 1);
  return verifySession(token);
}

export function cookieHeader(token, request, clear = false) {
  const secure = new URL(request.url).protocol === 'https:' || process.env.NODE_ENV === 'production';
  return `${sessionCookie}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${clear ? 0 : lifetime}${secure ? '; Secure' : ''}`;
}

export function sameOrigin(request) {
  try {
    const origin = request.headers.get('origin');
    return !!origin && new URL(origin).host === request.headers.get('host');
  } catch {
    return false;
  }
}
