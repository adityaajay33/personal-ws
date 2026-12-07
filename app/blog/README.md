# Blog

The public page lists saved posts newest first. The ASCII cat opens admin login; after signing in, **New** creates an empty title and body on the right. **Save** publishes the text. Selecting a saved post in admin mode lets you edit it. Clicking the cat while signed in signs out.

The editor and reader share typography, line wrapping, and paragraph spacing. Content is plain text and rendered without HTML interpretation.

Posts persist in a private Vercel Blob store at `blog/posts.json`; the server exposes published content through `/api/blogs/`. Saving uses conditional writes and per-post revisions to prevent accidental overwrite from another tab. Drafts stay in the current tab until saved; leaving with unsaved changes triggers a warning.

Server configuration:

- `BLOB_READ_WRITE_TOKEN`: provided by the connected Vercel Blob store.
- `BLOG_ADMIN_PASSWORD_HASH`: the existing salted scrypt verifier, kept in Vercel secret settings and ignored local environment files. It also signs the eight-hour HttpOnly admin session cookie. Changing it invalidates existing sessions.
- `BLOG_POSTS_PATH`: optional isolated pathname for integration tests; leave unset in production.

Run `node --test tests/blog.test.mjs` for session and persistence tests. Test content must use a separate `BLOG_POSTS_PATH` so it is never published to the real blog.

Login is a blank password field; press Enter to submit. Admin-only **Delete** controls remove posts from the public list after confirmation. Deleted copies remain in private storage.
