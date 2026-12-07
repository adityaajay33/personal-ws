'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import AdminCat from './AdminCat';
import styles from '../../styles/blog.module.css';

const emptyDraft = () => ({ title: '', body: '' });
const newestFirst = (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

function WritingArea({ value, onChange, className, label, placeholder, autoFocus, readOnly, maxLength }) {
  const input = useRef(null);
  useLayoutEffect(() => {
    const element = input.current;
    function fit() {
      if (!element.isConnected) return;
      element.style.height = '0px';
      element.style.height = element.scrollHeight + 'px';
    }
    fit();
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth !== width) {
        width = element.clientWidth;
        fit();
      }
    });
    observer.observe(element);
    document.fonts.ready.then(fit);
    return () => observer.disconnect();
  }, [value]);
  return <textarea ref={input} className={className} aria-label={label} placeholder={placeholder} value={value} onChange={event => onChange(event.target.value)} rows={1} autoFocus={autoFocus} readOnly={readOnly} maxLength={maxLength} />;
}

export default function BlogWorkspace() {
  const [posts, setPosts] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [draft, setDraft] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const selected = posts.find(post => post.id === selectedId);
  const dirty = draft !== null && (draft.title !== (selected?.title || '') || draft.body !== (selected?.body || ''));
  const canSave = isAdmin && dirty && draft?.title.trim() && draft?.body.trim() && !isSaving;

  useEffect(() => {
    let active = true;
    async function load() {
      const [postResult, authResult] = await Promise.allSettled([
        fetch('/api/blogs/', { cache: 'no-store' }).then(async response => {
          if (!response.ok) throw new Error('Unable to load posts. Please refresh to try again.');
          return response.json();
        }),
        fetch('/api/blog-auth/', { cache: 'no-store' }).then(response => response.ok),
      ]);
      if (!active) return;
      const admin = authResult.status === 'fulfilled' && authResult.value;
      setIsAdmin(admin);
      if (postResult.status === 'fulfilled') {
        const items = postResult.value.posts.sort(newestFirst);
        const hash = window.location.hash.slice(1);
        const post = items.find(item => item.id === hash) || items[0];
        setPosts(items);
        setSelectedId(post?.id || null);
        if (admin) setDraft(post ? { ...post } : emptyDraft());
      } else {
        setError(postResult.reason.message);
      }
      setLoaded(true);
    }
    load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function warn(event) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function canLeave() {
    return !isSaving && (!dirty || window.confirm('Discard unsaved changes?'));
  }

  function openPost(post) {
    if (post.id === selectedId || !canLeave()) return;
    setSelectedId(post.id);
    setDraft(isAdmin ? { ...post } : null);
    setStatus('');
    setError('');
    window.history.replaceState(null, '', '#' + post.id);
  }

  function newPost() {
    if (!canLeave()) return;
    setSelectedId(null);
    setDraft(emptyDraft());
    setStatus('');
    setError('');
    window.history.replaceState(null, '', window.location.pathname);
  }

  function change(field, value) {
    setDraft(previous => ({ ...previous, [field]: value }));
    setStatus('');
  }

  async function save() {
    if (!canSave) return;
    setIsSaving(true);
    setError('');
    setStatus('');
    try {
      const response = await fetch('/api/blogs/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const result = await response.json();
      if (response.status === 401) setIsAdmin(false);
      if (!response.ok) throw new Error(result.error || 'Unable to save. Please try again.');
      const post = result.post;
      setPosts(previous => [...previous.filter(item => item.id !== post.id), post].sort(newestFirst));
      setSelectedId(post.id);
      setDraft({ ...post });
      setStatus('Saved');
      window.history.replaceState(null, '', '#' + post.id);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function deletePost(post) {
    if (isSaving || !window.confirm(`Delete “${post.title}”?`)) return;
    if (post.id === selectedId && !canLeave()) return;
    setIsSaving(true);
    setError('');
    setStatus('');
    try {
      const response = await fetch('/api/blogs/', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: post.id, revision: post.revision }),
      });
      const result = await response.json();
      if (response.status === 401) setIsAdmin(false);
      if (!response.ok) throw new Error(result.error || 'Unable to delete. Please try again.');
      const remaining = posts.filter(item => item.id !== post.id);
      setPosts(remaining);
      if (post.id === selectedId) {
        const next = remaining[0];
        setSelectedId(next?.id || null);
        setDraft(next ? { ...next } : emptyDraft());
        window.history.replaceState(null, '', window.location.pathname + (next ? '#' + next.id : ''));
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setIsSaving(false);
    }
  }

  function authenticate() {
    setIsAdmin(true);
    // Keep an unsaved draft if the session expired while writing.
    setDraft(previous => previous || (selected ? { ...selected } : emptyDraft()));
    setError('');
  }

  async function signOut() {
    if (!canLeave()) return;
    try {
      const response = await fetch('/api/blog-auth/', { method: 'DELETE' });
      if (!response.ok) throw new Error('Unable to sign out. Please try again.');
      setIsAdmin(false);
      setDraft(null);
      setStatus('');
      setError('');
    } catch (failure) { setError(failure.message); }
  }

  return <main className={styles.blog}>
    <header className={styles.header}>
      <h1 className={styles.title}>Blog</h1>
      {isAdmin && <div className={styles.actions}>
        <span className={styles.status} role="status">{status}</span>
        <button type="button" onClick={newPost} disabled={isSaving || !loaded}>New</button>
        <button type="button" onClick={save} disabled={!canSave}>{isSaving ? 'Saving…' : 'Save'}</button>
      </div>}
    </header>
    <div className={styles.layout}>
      <nav className={styles.sidebar} aria-label="Blog posts">
        {posts.map(post => <div key={post.id} className={styles.postRow}>
          <a className={post.id === selectedId ? styles.active : undefined} href={'#' + post.id} aria-current={post.id === selectedId ? 'page' : undefined} onClick={event => { event.preventDefault(); openPost(post); }}>{post.title}</a>
          {isAdmin && <button className={styles.delete} type="button" aria-label={'Delete ' + post.title} disabled={isSaving} onClick={() => deletePost(post)}>Delete</button>}
        </div>)}
      </nav>
      <div className={styles.reader}>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {draft ? <div aria-label="Blog editor" className={styles.editor}>
          <WritingArea key={(selectedId || 'new') + '-title'} className={`${styles.postTitle} ${styles.writing}`} label="Blog title" placeholder="Title" value={draft.title} onChange={value => change('title', value)} autoFocus={!selectedId} readOnly={!isAdmin || isSaving} maxLength={200} />
          <WritingArea key={(selectedId || 'new') + '-body'} className={`${styles.prose} ${styles.writing}`} label="Blog body" placeholder="Start writing…" value={draft.body} onChange={value => change('body', value)} readOnly={!isAdmin || isSaving} maxLength={100000} />
        </div> : selected ? <article aria-label={selected.title}>
          <h2 className={styles.postTitle}>{selected.title}</h2>
          <div className={styles.prose}>{selected.body}</div>
        </article> : null}
      </div>
    </div>
    <AdminCat isAdmin={isAdmin} onAuthenticated={authenticate} onSignOut={signOut} />
  </main>;
}
