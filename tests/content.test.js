'use strict';
// Run with: node tests/content.test.js
// Questions, pictures, notation and listening examples must fit together.
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var CT = require('../content.js');
var N = require('../notes.js');
var S = require('../sound.js');
var Art = require('../art.js');
var root = path.join(__dirname, '..');
var topics = CT.TOPICS.map(function (t) { return t.id; });

function checkSpec(spec, where) {
  if (!spec) return;
  assert(['note', 'rest', 'dyn', 'hairpin', 'parts', 'bar', 'tree', 'staff', 'noteChoice', 'symbols', 'listen'].indexOf(spec.type) >= 0, where + ' picture ' + spec.type);
  if (spec.type === 'bar') assert(N.beats(spec.items) <= spec.total, where + ' bar overflows');
  if (spec.type === 'symbols') spec.items.forEach(function (item) { assert(Art.has(item[1]), where + ' ' + item[1]); });
  if (spec.sound) S.plan(spec.sound).forEach(function (n) {
    assert(n.freq > 100 && n.freq < 2000 && n.length > 0 && n.gain > 0 && n.gain <= 1, where + ' sound');
  });
}

var ids = new Set();
CT.QUESTIONS.forEach(function (q) {
  assert(!ids.has(q.id), 'duplicate ' + q.id);
  ids.add(q.id);
  assert(/^[a-zA-Z0-9_-]{1,150}$/.test(q.id), q.id + ' id');
  assert(topics.indexOf(q.topic) >= 0, q.id + ' topic');
  assert(q.prompt, q.id + ' prompt');
  assert(!q.icon || Art.has(q.icon), q.id + ' icon ' + q.icon);
  assert(q.modes.length && q.modes.every(function (m) { return m === 'mc' || m === 'write'; }), q.id + ' modes');
  if (q.kind === 'text') {
    assert(q.answer, q.id + ' answer');
    assert(q.options.length >= 2, q.id + ' options');
    assert(q.options.indexOf(q.answer) < 0, q.id + ' answer twice');
    assert.equal(new Set(q.options).size, q.options.length, q.id + ' options repeat');
  } else if (q.kind === 'list' || q.kind === 'order') {
    assert(q.answers.every(function (group) { return group.length; }), q.id + ' answers');
    if (q.kind === 'order') assert(q.first && q.last && q.hint, q.id + ' order texts');
  } else if (q.kind === 'play') {
    assert(q.notes.length && q.notes.every(function (s) { return CT.PITCHES.some(function (p) { return p.step === s; }); }), q.id + ' notes');
    assert.deepEqual(q.modes, ['mc']);
  } else if (q.kind === 'fill') {
    if (q.exact) assert.equal(N.beats(q.exact), q.total, q.id + ' rhythm fills the bar');
    var free = q.total - N.beats(q.given);
    assert(free > 0 && free % 0.5 === 0, q.id + ' nothing to fill');
    assert.deepEqual(q.modes, ['mc']);
  } else {
    assert.equal(q.kind, 'tap', q.id);
    if (q.pic.type === 'symbols') assert(q.pic.items.some(function (i) { return i[0] === q.target; }), q.id + ' target');
    else assert(CT.PITCHES.some(function (p) { return p.id === q.target && q.pic.target === p.id; }), q.id + ' target');
  }
  checkSpec(q.pic, q.id);
  checkSpec(q.reveal, q.id);
});
topics.forEach(function (topic) {
  assert(CT.QUESTIONS.some(function (q) { return q.topic === topic; }), topic + ' is empty');
});
CT.TOPICS.forEach(function (t) { assert(Art.has(t.icon), t.id + ' icon'); });

// The pitches sit where the treble clef puts them, and sound right.
var at = {};
CT.PITCHES.forEach(function (p) { at[p.id] = p; });
assert.equal(at.g1.step, 2);
assert.equal(at.h1.step, 4);
assert.equal(Math.round(S.frequency(at.c1.step)), 262);
assert.equal(Math.round(S.frequency(at.a1.step)), 440);
assert.equal(Math.round(S.frequency(at.c2.step)), 523);
// Only the range from c' below the lines to c'' in the third space is used.
assert.equal(CT.PITCHES.length, 8);
(function inRange(value, where) {
  if (!value || typeof value !== 'object') return;
  ['steps', 'notes'].forEach(function (key) {
    (Array.isArray(value[key]) ? value[key] : []).forEach(function (n) {
      var step = typeof n === 'number' ? n : n.step;
      if (step !== undefined) assert(step >= -2 && step <= 5, where + ' note out of range ' + step);
    });
  });
  Object.keys(value).forEach(function (k) { inRange(value[k], value.id || where); });
})(CT.QUESTIONS, 'content');
// Note words really spell their word.
CT.QUESTIONS.filter(function (q) { return q.topic === 'woerter'; }).forEach(function (q) {
  var spelled = q.pic.notes.map(function (n) { return CT.PITCHES.filter(function (p) { return p.step === n.step; })[0].letter; }).join('');
  assert.equal(spelled, q.answer.toLowerCase(), q.id);
});

var emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2B00}-\u{2BFF}]/u;
['content.js', 'views.js', 'app.js', 'notes.js'].forEach(function (file) {
  var code = fs.readFileSync(path.join(root, file), 'utf8');
  assert(!emoji.test(code), file + ' contains ' + (code.match(emoji) || [''])[0]);
});
// Every file the app loads is cached for offline use.
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
(html.match(/(?:src|href)="[^"#:]+\.(?:js|css)\?v=[\w-]+"/g) || []).forEach(function (m) {
  var file = m.split('"')[1];
  assert(fs.existsSync(path.join(root, file.split('?')[0])), 'missing file ' + file);
  assert(worker.indexOf("'./" + file + "'") >= 0, 'sw.js does not cache ' + file);
});
console.log('content ok: ' + CT.QUESTIONS.length + ' questions');

// Piano recordings: all there, cached, and every note close to one of them.
S.SAMPLES.forEach(function (s) {
  assert(fs.statSync(path.join(root, 'sounds', s[0] + '.mp3')).size > 10000, s[0]);
  assert(worker.indexOf("'./sounds/" + s[0] + ".mp3'") >= 0, 'sw.js does not cache ' + s[0]);
});
CT.PITCHES.forEach(function (p) {
  var f = S.frequency(p.step);
  assert(Math.abs(12 * Math.log2(f / S.sampleFor(f)[1])) <= 1.01, p.id + ' too far from a recording');
});
console.log('piano ok');

// The metronome tick: full level at once, silent again after a moment, never clipping.
(function () {
  var data = S.tick(44100), peak = function (from, to) { return data.slice(from, to).reduce(function (m, v) { return Math.max(m, Math.abs(v)); }, 0); };
  assert.equal(peak(0, data.length), 1);
  assert(peak(0, 441) > 0.9, 'sharp attack');
  assert(peak(data.length - 441) < 0.02, 'dies away');
  console.log('tick ok');
})();
