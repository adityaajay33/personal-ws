'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import styles from './history.module.css';

const moduleNames = ['Foundations', 'Gods & creation', 'Apollo & Artemis', 'Love, wisdom & war', 'Demeter & Persephone', 'Hermes & Dionysus', 'Death & the afterlife', 'The great sagas', 'The Trojan War', 'Odysseus', 'Perseus & Theseus', 'Heracles'];

function RichText({ text }) {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s]+\))/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s]+)\)$/);
    return link ? <a key={i} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a> : part;
  });
}

export default function HistoryReader({ course }) {
  const [selected, setSelected] = useState(course.pages[0].id);
  const [query, setQuery] = useState('');
  const [module, setModule] = useState('all');
  const title = useRef(null);
  const index = course.pages.findIndex(p => p.id === selected);
  const page = course.pages[index];
  const visible = useMemo(() => course.pages.filter(p => (module === 'all' || p.module === Number(module)) && (!query.trim() || (p.title + ' ' + p.search).toLowerCase().includes(query.trim().toLowerCase()))), [course, module, query]);
  const words = page.blocks.reduce((n, b) => n + b.text.split(/\s+/).length, 0);

  useEffect(() => {
    function restore() {
      let stored;
      try { stored = localStorage.getItem('clas104-section'); } catch {}
      const id = window.location.hash.slice(1) || stored;
      if (course.pages.some(p => p.id === id)) setSelected(id);
    }
    restore();
    window.addEventListener('hashchange', restore);
    return () => window.removeEventListener('hashchange', restore);
  }, [course]);

  useEffect(() => {
    try { localStorage.setItem('clas104-section', page.id); } catch {}
  }, [page]);

  function open(id) {
    setSelected(id);
    window.history.replaceState(null, '', '#' + id);
    window.requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  return <main className={styles.shell}>
    <a className={styles.skip} href="#reading">Skip to notes</a>
    <header className={styles.header}>
      <a href="/" className={styles.home}>Aditya Ajay</a><span className={styles.divider}>/</span><span>Study library</span>
      <a href="/history/downloads/CLAS104_study_notes.zip" className={styles.download}>Download notes</a>
    </header>
    <div className={styles.intro}>
      <p className={styles.eyebrow}>WATERLOO · CLAS 104</p>
      <h1>Greek &amp; Roman mythology</h1>
      <p className={styles.description}>Study notes, readings, and references.</p>
      <div className={styles.facts}><span>12 modules</span><span>35 sections</span><span>Original study notes</span></div>
    </div>
    <div className={styles.layout}>
      <aside className={styles.sidebar} aria-label="Course contents">
        <label className={styles.label} htmlFor="notes-search">Find a story or idea</label>
        <input id="notes-search" className={styles.search} type="search" placeholder="Try Athena, fate, or Troy" value={query} onChange={e => setQuery(e.target.value)} />
        <label className={styles.label} htmlFor="module-filter">Modules</label>
        <select id="module-filter" className={styles.select} value={module} onChange={e => setModule(e.target.value)}>
          <option value="all">All modules</option>{moduleNames.map((name, i) => <option key={name} value={i + 1}>{i + 1}. {name}</option>)}
        </select>
        <p className={styles.resultCount} aria-live="polite">{visible.length} {visible.length === 1 ? 'section' : 'sections'}</p>
        <nav className={styles.navigation} aria-label="Subsections">
          {moduleNames.map((name, i) => {
            const entries = visible.filter(p => p.module === i + 1);
            return entries.length ? <div className={styles.navGroup} key={name}><h2>Module {i + 1} · {name}</h2>{entries.map(p => <a key={p.id} href={'#' + p.id} aria-current={p.id === selected ? 'page' : undefined} className={p.id === selected ? styles.active : ''} onClick={e => { e.preventDefault(); open(p.id); }}>{p.title}</a>)}</div> : null;
          })}
          {!visible.length && <p className={styles.noResults}>No matches. Try another word or choose all modules.</p>}
        </nav>
      </aside>
      <div className={styles.reader}>
        <div className={styles.sectionMeta}><span>MODULE {page.module} · {moduleNames[page.module - 1].toUpperCase()}</span><span>{index + 1} of 35</span></div>
        <h2 id="reading" tabIndex={-1} ref={title} className={styles.title}>{page.title.replace(/^\d+[a-z]\.\s*/, '')}</h2>
        <div className={styles.readMeta}><span>{Math.ceil(words / 210)} min read</span><a href={page.url} target="_blank" rel="noreferrer">Course source</a><a href={'/history/downloads/subsections/' + page.id + '.md'} download>Markdown</a></div>
        <article className={styles.prose} aria-label={page.title}>
          {page.blocks.map((block, i) => {
            if (block.type === 'heading') return <h3 key={i}>{block.text}</h3>;
            if (block.type === 'item') return <div className={styles.item} key={i}><span aria-hidden="true">{block.number ? block.number + '.' : '•'}</span><p><RichText text={block.text} /></p></div>;
            return <p key={i}><RichText text={block.text} /></p>;
          })}
        </article>
        <details className={styles.resources}><summary>Video, reading &amp; reference links <span>{page.resources.length}</span></summary><p className={styles.resourceHelp}>Original course links. Some resources require course access; availability may change.</p><ul>{page.resources.map((r, i) => <li key={i}><a href={r.url} target="_blank" rel="noreferrer">{r.text && !['Reference URL', 'Embedded map or media'].includes(r.text) ? r.text : r.kind === 'embed' ? 'Interactive resource' : new URL(r.url).hostname}<small>{r.url}</small></a></li>)}</ul>{!page.resources.length && <p>No linked resources were listed on this course page.</p>}</details>
        <nav className={styles.pager} aria-label="Reading navigation"><button disabled={index === 0} onClick={() => open(course.pages[index - 1].id)}>Previous section</button><button disabled={index === course.pages.length - 1} onClick={() => open(course.pages[index + 1].id)}>Next section</button></nav>
        <footer className={styles.footer}>Original study notes, not a course transcript. Read alongside the course materials.<br /><a href="/history/downloads/CLAS104_complete.md" download>Complete Markdown</a><span> · </span><a href="/history/downloads/manifest.json">Source manifest</a></footer>
      </div>
    </div>
  </main>;
}
