import { get, head, put, BlobPreconditionFailedError, BlobError } from '@vercel/blob';
import { randomUUID } from 'node:crypto';

const pathname = process.env.BLOG_POSTS_PATH || 'blog/posts.json';

export class BlogConflictError extends Error {}
export class BlogValidationError extends Error {}

export function validatePost(input) {
  if (!input || typeof input.title !== 'string' || typeof input.body !== 'string') throw new BlogValidationError('A title and body are required.');
  const title = input.title.trim();
  const body = input.body.replace(/\r\n?/g, '\n');
  if (!title || title.length > 200 || !body.trim() || body.length > 100_000) throw new BlogValidationError('Add a title and body (up to 200 and 100,000 characters).');
  if (input.id !== undefined && !/^[0-9a-f-]{36}$/.test(input.id)) throw new BlogValidationError('Invalid post.');
  return { title, body };
}

// The adapter keeps persistence testable without writing test posts to the live site.
export function createBlogStore(storage) {
  return {
    async listPosts() {
      const { posts } = await storage.read();
      return posts.filter(post => !post.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    },
    async savePost(input) {
      const content = validatePost(input);
      const id = input.id || randomUUID();
      for (let attempt = 0; attempt < 3; attempt++) {
        const { posts, etag } = await storage.read();
        const existing = posts.find(post => post.id === id);
        if (input.id && (!existing || existing.deletedAt)) throw new BlogValidationError('This post no longer exists.');
        if (existing && existing.revision !== input.revision) throw new BlogConflictError('This post changed in another window. Reload before editing.');
        const timestamp = new Date().toISOString();
        const post = { id, revision: randomUUID(), ...content, createdAt: existing?.createdAt || timestamp, updatedAt: timestamp };
        const next = [...posts.filter(item => item.id !== id), post];
        try {
          await storage.write(next, etag);
          return post;
        } catch (error) {
          if (!storage.isConflict(error)) throw error;
        }
      }
      throw new BlogConflictError('Another save is in progress. Please try again.');
    },
    async deletePost(input) {
      if (!input || !/^[0-9a-f-]{36}$/.test(input.id || '')) throw new BlogValidationError('Invalid post.');
      for (let attempt = 0; attempt < 3; attempt++) {
        const { posts, etag } = await storage.read();
        const existing = posts.find(post => post.id === input.id);
        if (!existing || existing.deletedAt) throw new BlogValidationError('This post no longer exists.');
        if (existing.revision !== input.revision) throw new BlogConflictError('This post changed in another window. Reload before deleting.');
        // Keep a stored copy while removing the post from the public website.
        const next = posts.map(post => post.id === input.id ? { ...post, deletedAt: new Date().toISOString(), revision: randomUUID() } : post);
        try {
          await storage.write(next, etag);
          return;
        } catch (error) {
          if (!storage.isConflict(error)) throw error;
        }
      }
      throw new BlogConflictError('Another save is in progress. Please try again.');
    },
  };
}

export function createBlobStorage(client = { get, head, put }) {
  return {
    async read() {
      for (let attempt = 0; attempt < 3; attempt++) {
        const result = await client.get(pathname, { access: 'private', useCache: false });
        if (!result) return { posts: [], etag: null };
        if (!result.stream) throw new Error('Blog storage is unavailable.');
        const posts = await new Response(result.stream).json();
        if (!Array.isArray(posts)) throw new Error('Invalid blog data.');
        // HTTP delivery may weaken the GET ETag (W/), which conditional writes reject.
        // Get the authoritative strong tag, and verify it describes the content read.
        const metadata = await client.head(pathname);
        if (!metadata.etag || metadata.etag.startsWith('W/')) throw new Error('Blog storage version is unavailable.');
        if (result.blob.etag.replace(/^W\//, '') !== metadata.etag) continue;
        return { posts, etag: metadata.etag };
      }
      throw new BlogConflictError('Posts changed while loading. Please try again.');
    },
    async write(posts, etag) {
      await client.put(pathname, JSON.stringify(posts), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ...(etag ? { ifMatch: etag } : {}),
      });
    },
    isConflict: error => error instanceof BlobPreconditionFailedError || (error instanceof BlobError && /already exists/i.test(error.message)),
  };
}

export const blogStore = createBlogStore(createBlobStorage());
