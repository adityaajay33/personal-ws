import { blogStore, BlogConflictError, BlogValidationError } from '../../../lib/blog-store.mjs';
import { isAdmin, sameOrigin } from '../../../lib/blog-session.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET() {
  try {
    return reply({ posts: await blogStore.listPosts() });
  } catch {
    return reply({ error: 'Unable to load posts. Please try again.' }, 503);
  }
}

export async function POST(request) {
  if (!sameOrigin(request)) return reply({ error: 'Invalid request.' }, 403);
  if (!isAdmin(request)) return reply({ error: 'Please sign in again.' }, 401);
  if (Number(request.headers.get('content-length')) > 500_000) return reply({ error: 'Post is too long.' }, 413);
  let input;
  try {
    const body = await request.text();
    if (body.length > 500_000) return reply({ error: 'Post is too long.' }, 413);
    input = JSON.parse(body);
  } catch {
    return reply({ error: 'Invalid post.' }, 400);
  }
  try {
    return reply({ post: await blogStore.savePost(input) });
  } catch (error) {
    if (error instanceof BlogValidationError) return reply({ error: error.message }, 400);
    if (error instanceof BlogConflictError) return reply({ error: error.message }, 409);
    return reply({ error: 'Unable to save. Your text is still here; please try again.' }, 503);
  }
}

export async function DELETE(request) {
  if (!sameOrigin(request)) return reply({ error: 'Invalid request.' }, 403);
  if (!isAdmin(request)) return reply({ error: 'Please sign in again.' }, 401);
  let input;
  try {
    const body = await request.text();
    if (body.length > 1024) return reply({ error: 'Invalid request.' }, 413);
    input = JSON.parse(body);
  } catch {
    return reply({ error: 'Invalid post.' }, 400);
  }
  try {
    await blogStore.deletePost(input);
    return reply({ ok: true });
  } catch (error) {
    if (error instanceof BlogValidationError) return reply({ error: error.message }, 400);
    if (error instanceof BlogConflictError) return reply({ error: error.message }, 409);
    return reply({ error: 'Unable to delete. Please try again.' }, 503);
  }
}
