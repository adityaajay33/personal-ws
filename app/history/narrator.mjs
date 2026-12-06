// Short utterances avoid text-length limits in browser speech engines.
export function splitSpeech(text, limit = 240) {
  const chunks = [];
  for (const sentence of text.trim().split(/(?<=[.!?])\s+/)) {
    const words = sentence.trim().split(/\s+/);
    let current = '';
    for (const word of words) {
      if (current && current.length + word.length + 1 > limit) {
        chunks.push(current);
        current = '';
      }
      current += (current ? ' ' : '') + word;
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

export function plainText(text) {
  return text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '');
}

export function createNarrator(synth, Utterance, onChange) {
  let chunks = [], index = 0, generation = 0, state = 'idle', settings = {}, current;
  const emit = (error = '') => onChange({ state, index, total: chunks.length, block: chunks[index]?.block, error });
  const cancel = () => { generation++; synth.cancel(); current = null; };
  const speak = () => {
    if (index >= chunks.length) { state = 'finished'; emit(); return; }
    const token = generation;
    current = new Utterance(chunks[index].text);
    current.lang = settings.voice?.lang || 'en-US';
    current.rate = settings.rate || 1;
    if (settings.voice) current.voice = settings.voice;
    current.onend = () => {
      if (token !== generation || state !== 'playing') return;
      index++; speak();
    };
    current.onerror = (event) => {
      if (token !== generation || ['canceled', 'interrupted'].includes(event.error)) return;
      state = 'error'; emit(event.error || 'synthesis-failed');
    };
    state = 'playing'; emit();
    try { synth.speak(current); }
    catch { state = 'error'; emit('synthesis-unavailable'); }
  };
  return {
    load(blocks) {
      cancel(); index = 0; state = 'idle';
      chunks = blocks.flatMap((b, block) => splitSpeech(plainText(b.text)).map(text => ({ text, block })));
      emit();
    },
    play(options = {}) {
      if (!chunks.length) return;
      settings = options;
      if (state === 'finished') index = 0;
      cancel(); speak();
    },
    pause() { cancel(); state = 'paused'; emit(); },
    stop() { cancel(); index = 0; state = 'idle'; emit(); },
    configure(options) { settings = options; if (state === 'playing') { cancel(); speak(); } },
    dispose() { cancel(); state = 'idle'; },
  };
}
