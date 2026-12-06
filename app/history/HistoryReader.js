'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createNarrator } from './narrator.mjs';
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
  const [voices, setVoices] = useState([]);
  const [voiceURI, setVoiceURI] = useState('');
  const [rate, setRate] = useState(1);
  const [supported, setSupported] = useState(null);
  const [audio, setAudio] = useState({ state: 'idle', index: 0, total: 0 });
  const narrator = useRef(null);
  const title = useRef(null);
  const index = course.pages.findIndex(p => p.id === selected);
  const page = course.pages[index];
  const voice = voices.find(v => v.voiceURI === voiceURI);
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
    try { const saved = Number(localStorage.getItem('clas104-rate')); if (saved >= .7 && saved <= 1.75) setRate(saved); } catch {}
    const ok = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
    setSupported(ok);
    if (!ok) return () => window.removeEventListener('hashchange', restore);
    const synth = window.speechSynthesis;
    narrator.current = createNarrator(synth, window.SpeechSynthesisUtterance, setAudio);
    function updateVoices() {
      const available = synth.getVoices();
      const english = available.filter(v => /^en(?:-|$)/i.test(v.lang));
      const list = (english.length ? english : available).sort((a, b) => Number(b.localService) - Number(a.localService) || a.name.localeCompare(b.name));
      setVoices(list);
      let savedVoice;
      try { savedVoice = localStorage.getItem('clas104-voice'); } catch {}
      const preferred = list.find(v => v.voiceURI === savedVoice) ||
        list.find(v => v.localService && /samantha/i.test(v.name)) ||
        list.find(v => v.localService && /alex|aria|jenny|ava.*natural|daniel|karen/i.test(v.name)) ||
        list.find(v => v.default) || list[0];
      setVoiceURI(previous => list.some(v => v.voiceURI === previous) ? previous : preferred?.voiceURI || '');
    }
    updateVoices();
    synth.addEventListener('voiceschanged', updateVoices);
    return () => { narrator.current?.dispose(); synth.removeEventListener('voiceschanged', updateVoices); window.removeEventListener('hashchange', restore); };
  }, [course]);

  useEffect(() => {
    narrator.current?.load(page.blocks);
    try { localStorage.setItem('clas104-section', page.id); } catch {}
  }, [page, supported]);

  useEffect(() => {
    narrator.current?.configure({ rate, voice });
    try { localStorage.setItem('clas104-rate', String(rate)); } catch {}
    try { if (voiceURI) localStorage.setItem('clas104-voice', voiceURI); } catch {}
  }, [rate, voice, voiceURI]);

  function open(id) {
    narrator.current?.stop();
    setSelected(id);
    window.history.replaceState(null, '', '#' + id);
    window.requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  const playing = audio.state === 'playing';
  const progress = audio.state === 'finished' ? 100 : audio.total ? Math.round(audio.index / audio.total * 100) : 0;
  const audioLabel = playing ? 'Pause' : audio.state === 'paused' ? 'Resume' : audio.state === 'finished' ? 'Listen again' : 'Listen to this section';

  return <main className={styles.shell}>
    <a className={styles.skip} href="#reading">Skip to notes</a>
    <header className={styles.header}>
      <a href="/" className={styles.home}>Aditya Ajay</a><span className={styles.divider}>/</span><span>Study library</span>
      <a href="/history/downloads/CLAS104_study_notes.zip" className={styles.download}>Download notes</a>
    </header>
    <div className={styles.intro}>
      <p className={styles.eyebrow}>WATERLOO · CLAS 104</p>
      <h1>Greek &amp; Roman mythology</h1>
      <p className={styles.description}>A place to read, listen, and connect the stories.</p>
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
        <section className={styles.audio} aria-label="Read-aloud controls">
          <div className={styles.audioTop}><button className={styles.play} disabled={supported !== true} onClick={() => playing ? narrator.current?.pause() : narrator.current?.play({ rate, voice })}><svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M6 4h4v16H6zm8 0h4v16h-4z" /> : <path d="M7 3v18l15-9z" />}</svg>{audioLabel}</button><button className={styles.stop} disabled={!supported || ['idle', 'finished'].includes(audio.state)} onClick={() => narrator.current?.stop()}>Stop</button><span className={styles.percent}>{progress}%</span></div>
          <progress max="100" value={progress} aria-label="Narration progress" />
          <div className={styles.audioOptions}><label>Voice<select aria-label="Narration voice" value={voiceURI} disabled={!supported || !voices.length} onChange={e => setVoiceURI(e.target.value)}>{voices.length ? voices.map(v => <option value={v.voiceURI} key={v.voiceURI}>{v.name}{v.localService ? ' · device' : ''}</option>) : <option value="">Browser default</option>}</select></label><label>Speed<select aria-label="Narration speed" value={rate} disabled={!supported} onChange={e => setRate(Number(e.target.value))}>{[.75, 1, 1.15, 1.35, 1.5].map(n => <option value={n} key={n}>{n}×</option>)}</select></label></div>
          <p className={styles.audioHelp} role="status">{supported === false ? 'Read-aloud is unavailable in this browser. Try a recent version of Chrome, Edge, or Safari.' : audio.state === 'error' ? 'Narration could not start. Try another voice, check your audio output, and press Listen again.' : audio.state === 'finished' ? 'Section complete. Choose the next section when you’re ready.' : audio.state === 'paused' ? 'Paused. Resume continues from the current sentence.' : 'Free browser narration. Voice availability varies by device.'}</p>
        </section>
        <article className={styles.prose} aria-label={page.title}>
          {page.blocks.map((block, i) => {
            const className = playing && audio.block === i ? styles.speaking : undefined;
            if (block.type === 'heading') return <h3 className={className} key={i}>{block.text}</h3>;
            if (block.type === 'item') return <div className={[styles.item, className].filter(Boolean).join(' ')} key={i}><span aria-hidden="true">{block.number ? block.number + '.' : '•'}</span><p><RichText text={block.text} /></p></div>;
            return <p className={className} key={i}><RichText text={block.text} /></p>;
          })}
        </article>
        <details className={styles.resources}><summary>Video, reading &amp; reference links <span>{page.resources.length}</span></summary><p className={styles.resourceHelp}>Original course links. Some resources require course access; availability may change.</p><ul>{page.resources.map((r, i) => <li key={i}><a href={r.url} target="_blank" rel="noreferrer">{r.text && !['Reference URL', 'Embedded map or media'].includes(r.text) ? r.text : r.kind === 'embed' ? 'Interactive resource' : new URL(r.url).hostname}<small>{r.url}</small></a></li>)}</ul>{!page.resources.length && <p>No linked resources were listed on this course page.</p>}</details>
        <nav className={styles.pager} aria-label="Reading navigation"><button disabled={index === 0} onClick={() => open(course.pages[index - 1].id)}>Previous section</button><button disabled={index === course.pages.length - 1} onClick={() => open(course.pages[index + 1].id)}>Next section</button></nav>
        <footer className={styles.footer}>Original study notes, not a course transcript. Read alongside the course materials.<br /><a href="/history/downloads/CLAS104_complete.md" download>Complete Markdown</a><span> · </span><a href="/history/downloads/manifest.json">Source manifest</a></footer>
      </div>
    </div>
  </main>;
}
