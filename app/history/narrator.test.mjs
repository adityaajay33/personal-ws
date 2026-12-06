import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNarrator, splitSpeech, plainText } from './narrator.mjs';

function setup() {
  const spoken = [], events = [];
  const synth = { speak: u => spoken.push(u), cancel() {} };
  const narrator = createNarrator(synth, class { constructor(text) { this.text = text; } }, event => events.push(event));
  narrator.load([{ text: 'First sentence. Second sentence.' }, { text: '**Second block**.' }]);
  return { narrator, spoken, events };
}

test('splits long text without losing decimal values or words', () => {
  const text = 'Read at 1.35 times the speed. ' + 'Long text with detail. '.repeat(50);
  const chunks = splitSpeech(text);
  assert.equal(chunks.join(' '), text.trim());
  assert.ok(chunks.every(s => s.length <= 240));
  assert.equal(plainText('**Read** [this](https://example.com).'), 'Read this.');
});
test('progresses through chunks and reports the correct highlighted block', () => {
  const { narrator, spoken, events } = setup();
  narrator.play({ rate: 1.5, voice: { lang: 'en-CA', name: 'Test' } });
  assert.equal(spoken[0].rate, 1.5);
  assert.equal(spoken[0].lang, 'en-CA');
  spoken[0].onend(); spoken[1].onend();
  assert.equal(events.at(-1).block, 1);
  spoken[2].onend();
  assert.equal(events.at(-1).state, 'finished');
  narrator.play(); assert.equal(spoken.at(-1).text, 'First sentence.');
});
test('pause, resume, and section changes ignore stale browser callbacks', () => {
  const { narrator, spoken, events } = setup();
  narrator.play(); const stale = spoken[0];
  narrator.pause(); stale.onend();
  assert.equal(events.at(-1).state, 'paused');
  narrator.play(); assert.equal(spoken.at(-1).text, 'First sentence.');
  const old = spoken.at(-1);
  narrator.load([{ text: 'Another section.' }]); old.onend();
  assert.equal(events.at(-1).state, 'idle');
  narrator.play(); assert.equal(spoken.at(-1).text, 'Another section.');
});
test('voice or speed changes restart the current chunk and errors remain recoverable', () => {
  const { narrator, spoken, events } = setup();
  narrator.play(); narrator.configure({ rate: .75 });
  assert.equal(spoken.at(-1).rate, .75);
  spoken.at(-1).onerror({ error: 'voice-unavailable' });
  assert.equal(events.at(-1).state, 'error');
  narrator.play(); assert.equal(events.at(-1).state, 'playing');
  narrator.stop(); assert.equal(events.at(-1).index, 0);
});
