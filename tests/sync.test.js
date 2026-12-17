'use strict';
// Run with: node tests/sync.test.js  (two devices against a temporary server)
var assert = require('node:assert/strict');
var C = require('../trainer.js');
var S = require('../sync.js');
var fs = require('node:fs');
var os = require('node:os');
var path = require('node:path');
var cp = require('node:child_process');
var net = require('node:net');
var crypto = require('node:crypto').webcrypto;
var DAY = '2026-12-13';

function device(base, name) {
  var root = C.root();
  root.profiles.p1.config.childName = name;
  root.profiles.p1.config.rewardEvery = 2;
  var storage = { values: {}, getItem: function (k) { return this.values[k] || null; }, setItem: function (k, v) { this.values[k] = v; } };
  var client = S.create({
    deferProfile: function () { return false; }, C: C, storage: storage, crypto: crypto,
    AbortController: AbortController, setTimeout: setTimeout, clearTimeout: clearTimeout,
    root: function () { return root; },
    save: function () { storage.setItem('root', JSON.stringify(root)); },
    fetch: function (url, init) { return fetch(base + url.replace('api/', ''), init); }
  });
  return {
    client: client, root: root, storage: storage,
    answer: function (card, correct, direction) {
      C.result(root.profiles.p1, card, correct, 250, DAY, direction, { learn: 60 });
      client.push('p1', { type: 'answer', card: card, correct: correct, elapsed: 250, learn: 60, day: DAY, direction: direction });
      client.observe();
    }
  };
}

(async function () {
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'musik-sync-test-'));
  var listener = net.createServer();
  await new Promise(function (resolve) { listener.listen(0, '127.0.0.1', resolve); });
  var port = listener.address().port;
  await new Promise(function (resolve) { listener.close(resolve); });
  var server = cp.spawn('python3', ['server/sync_server.py', '--database', path.join(tmp, 'sync.sqlite3'), '--port', String(port)], { stdio: 'ignore', cwd: path.join(__dirname, '..') });
  var base = 'http://127.0.0.1:' + port + '/';
  try {
    for (var n = 0; n < 60; n++) {
      try { if ((await fetch(base + 'health')).ok) break; } catch (e) {}
      await new Promise(function (resolve) { setTimeout(resolve, 50); });
    }
    var a = device(base, 'Gemeinsam'), b = device(base, 'Zweitgeraet');
    await a.client.connect('p1', null, 'iPad');
    var pair = await a.client.pair('p1');
    await b.client.connect('p1', pair.code, 'Telefon');
    assert.equal(b.root.profiles.p1.config.childName, 'Gemeinsam');
    a.answer('grund-rhythmus-teile', true, 'write');
    b.answer('dynamik-name-p', true, 'mc');
    await a.client.flush('p1');
    await b.client.flush('p1');
    await a.client.flush('p1');
    [a, b].forEach(function (d) {
      var p = d.root.profiles.p1;
      assert.equal(p.records['grund-rhythmus-teile'].correctCount, 1);
      assert.equal(p.mcRecords['dynamik-name-p'].correctCount, 1);
    });
    // A credit is reserved for one device only, so it cannot be played twice offline.
    assert.equal(a.root.profiles.p1.reward.availablePlays + b.root.profiles.p1.reward.availablePlays, 1, 'two minutes of learning give one game');
    a.root.profiles.p1.config.topics = ['grund', 'dynamik'];
    a.root.profiles.p1.config.caseSensitive = false;
    a.client.observe();
    await a.client.flush('p1');
    await b.client.flush('p1');
    assert.deepEqual(b.root.profiles.p1.config.topics, ['grund', 'dynamik']);
    assert.equal(b.root.profiles.p1.config.caseSensitive, false);
    console.log('sync ok');
  } finally {
    server.kill();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(function (e) { console.error(e); process.exit(1); });
