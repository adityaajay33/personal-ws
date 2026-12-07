import { createSession, cookieHeader, isAdmin, sameOrigin } from '../../../lib/blog-session.mjs';
import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const deriveKey = promisify(scrypt);
const attempts = new Map();
const windowMs = 60_000;

function reply(status, ok = false) {
  return Response.json({ ok }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request) {
  if (!sameOrigin(request)) return reply(403);

  const verifier = process.env.BLOG_ADMIN_PASSWORD_HASH;
  if (!verifier) return reply(503);

  // An additional per-instance guard against repeated password guesses.
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const now = Date.now();
  for (const [key, value] of attempts) {
    if (value.resetAt <= now) attempts.delete(key);
  }
  const attempt = attempts.get(ip) || { count: 0, resetAt: now + windowMs };
  if (attempt.count >= 5 || attempts.size >= 1000) return reply(429);
  attempt.count += 1;
  attempts.set(ip, attempt);

  if (Number(request.headers.get('content-length')) > 1024) return reply(413);
  let password;
  try {
    const body = await request.text();
    if (body.length > 1024) return reply(413);
    password = JSON.parse(body).password;
  } catch {
    return reply(400);
  }
  if (typeof password !== 'string' || !password.length || password.length > 256) {
    return reply(400);
  }

  const [salt, hash] = verifier.split(':');
  if (!/^[a-f0-9]{32}$/.test(salt || '') || !/^[a-f0-9]{128}$/.test(hash || '')) {
    return reply(503);
  }
  const expected = Buffer.from(hash, 'hex');
  const actual = await deriveKey(password, salt, expected.length);
  if (!timingSafeEqual(actual, expected)) return reply(401);
  attempts.delete(ip);
  const response = reply(200, true);
  response.headers.set('Set-Cookie', cookieHeader(createSession(), request));
  return response;
}

export async function GET(request) {
  return reply(isAdmin(request) ? 200 : 401, isAdmin(request));
}

export async function DELETE(request) {
  if (!sameOrigin(request)) return reply(403);
  const response = reply(200, true);
  response.headers.set('Set-Cookie', cookieHeader('', request, true));
  return response;
}
