import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, verifySession, isAdmin, cookieHeader, sameOrigin } from '../lib/blog-session.mjs';
import { createBlobStorage, createBlogStore, BlogConflictError, BlogValidationError } from '../lib/blog-store.mjs';

process.env.BLOG_ADMIN_PASSWORD_HASH = 'test-session-signing-key';

test('admin sessions reject forgery, expiry and password rotation', () => {
  const token = createSession();
  assert.equal(verifySession(token), true);
  assert.equal(verifySession(token + 'x'), false);
  assert.equal(verifySession(createSession(Date.now() - 9 * 60 * 60 * 1000)), false);
  assert.equal(verifySession('not-a-session'), false);
  const req = new Request('https://example.com', { headers: { cookie: `other=value; blog-admin=${token}` } });
  assert.equal(isAdmin(req), true);
  const cookie = cookieHeader(token, req);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /; Secure/);
  assert.match(cookieHeader('', req, true), /Max-Age=0/);
  process.env.BLOG_ADMIN_PASSWORD_HASH = 'rotated';
  assert.equal(isAdmin(req), false);
  process.env.BLOG_ADMIN_PASSWORD_HASH = 'test-session-signing-key';
});

test('write requests require the website origin', () => {
  const request = origin => new Request('https://example.com/api/blogs/', { headers: { host: 'example.com', ...(origin ? { origin } : {}) } });
  assert.equal(sameOrigin(request('https://example.com')), true);
  assert.equal(sameOrigin(request('https://attacker.example')), false);
  assert.equal(sameOrigin(request('invalid')), false);
  assert.equal(sameOrigin(request()), false);
});

function memoryStorage() {
  let posts = [], version = 0;
  return {
    async read() { return { posts: structuredClone(posts), etag: String(version) }; },
    async write(next, etag) {
      if (etag !== String(version)) throw new BlogConflictError();
      posts = structuredClone(next);
      version++;
    },
    isConflict: error => error instanceof BlogConflictError,
  };
}

test('saved posts persist across store instances; edits preserve order and line breaks', async () => {
  const storage = memoryStorage();
  const store = createBlogStore(storage);
  const older = await store.savePost({ title: 'First', body: 'Paragraph one.\n\nParagraph two.\n  indentation' });
  await new Promise(resolve => setTimeout(resolve, 5));
  const newer = await store.savePost({ title: 'Second', body: 'Newer post' });
  const reopened = createBlogStore(storage);
  assert.deepEqual((await reopened.listPosts()).map(post => post.id), [newer.id, older.id]);
  const edited = await reopened.savePost({ ...older, title: 'First, edited' });
  assert.equal(edited.createdAt, older.createdAt);
  assert.equal(edited.body, older.body);
  assert.deepEqual((await reopened.listPosts()).map(post => post.id), [newer.id, older.id]);
  await assert.rejects(reopened.savePost({ ...older, body: 'Stale edit' }), BlogConflictError);
  await assert.rejects(reopened.savePost({ title: '', body: 'No title' }), BlogValidationError);
  await assert.rejects(reopened.savePost({ title: 'No body', body: '  ' }), BlogValidationError);
  await assert.rejects(reopened.savePost({ title: 'Too long', body: 'a'.repeat(100001) }), BlogValidationError);
});

test('concurrent new posts cannot overwrite each other', async () => {
  const storage = memoryStorage();
  await Promise.all([
    createBlogStore(storage).savePost({ title: 'A', body: 'A body' }),
    createBlogStore(storage).savePost({ title: 'B', body: 'B body' }),
  ]);
  assert.equal((await createBlogStore(storage).listPosts()).length, 2);
});

test('deleting hides only the selected post, keeps a copy, and rejects stale revisions', async () => {
  const storage = memoryStorage();
  const store = createBlogStore(storage);
  const first = await store.savePost({ title: 'First', body: 'First body' });
  const second = await store.savePost({ title: 'Second', body: 'Second body' });
  await assert.rejects(store.deletePost({ ...first, revision: 'stale' }), BlogConflictError);
  await store.deletePost(first);
  assert.deepEqual((await store.listPosts()).map(post => post.id), [second.id]);
  const deleted = (await storage.read()).posts.find(post => post.id === first.id);
  assert.equal(deleted.body, first.body);
  assert.ok(deleted.deletedAt);
  await assert.rejects(store.savePost({ ...first, body: 'Must not resurrect' }), BlogValidationError);
});


test('Blob saves and deletes use the strong storage ETag when GET returns a weak tag', async () => {
  let posts = [], version = 1;
  const adapter = createBlobStorage({
    async get() { return { stream: new Response(JSON.stringify(posts)).body, blob: { etag: `W/"v${version}"` } }; },
    async head() { return { etag: `"v${version}"` }; },
    async put(path, body, options) {
      assert.equal(options.ifMatch, `"v${version}"`);
      assert.equal(options.allowOverwrite, true);
      posts = JSON.parse(body);
      version++;
    },
  });
  const store = createBlogStore(adapter);
  const post = await store.savePost({ title: 'Strong version', body: 'Preserved text' });
  const edited = await store.savePost({ ...post, body: 'Edited text' });
  await store.deletePost(edited);
  assert.equal(posts[0].body, 'Edited text');
  assert.ok(posts[0].deletedAt);
});

test('Blob reads retry if content changes before the strong ETag is fetched', async () => {
  let reads = 0;
  const adapter = createBlobStorage({
    async get() { reads++; return { stream: new Response(JSON.stringify([{ title: `Version ${reads}` }])).body, blob: { etag: `W/"v${reads}"` } }; },
    async head() { return { etag: '"v2"' }; },
  });
  assert.deepEqual(await adapter.read(), { posts: [{ title: 'Version 2' }], etag: '"v2"' });
  assert.equal(reads, 2);
});
