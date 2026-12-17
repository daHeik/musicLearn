'use strict';
// Run with: node tests/arcade-sync.test.js
// The files in arcade/ are copies of the shared arcade core. A hand edit here
// would be lost at the next sync, so it fails this test.
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var root = path.join(__dirname, '..');
var dir = path.join(root, 'arcade');
var manifest = JSON.parse(fs.readFileSync(path.join(dir, 'MANIFEST.json'), 'utf8'));
var names = fs.readdirSync(dir).filter(function(n){ return n !== 'MANIFEST.json' && n[0] !== '.'; }).sort();
assert.deepStrictEqual(names, Object.keys(manifest.files).sort(), 'arcade/ holds exactly the manifest files');
names.forEach(function(name){
  var hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, name))).digest('hex');
  assert.strictEqual(hash, manifest.files[name], 'arcade/' + name + ' was edited by hand; change the core and sync');
});
// Every script of the core is loaded by the page and cached for offline use.
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
names.filter(function(n){ return /\.js$/.test(n); }).forEach(function(name){
  var tag = html.match(new RegExp('<script src="(arcade/' + name.replace('.', '\\.') + '\\?v=[^"]+)"'));
  assert(tag, 'index.html loads arcade/' + name);
  assert(worker.indexOf('./' + tag[1]) >= 0, 'sw.js caches ' + tag[1]);
  assert(html.indexOf(tag[0]) < html.indexOf('<script src="app.js?'), name + ' loads before app.js');
});
// The shared game shell comes after the app's own styles, because it overrides them.
var shell = html.match(/<link rel="stylesheet" href="(arcade\/arcade\.css\?v=[^"]+)">/);
assert(shell, 'index.html loads arcade/arcade.css');
assert(worker.indexOf('./' + shell[1]) >= 0, 'sw.js caches ' + shell[1]);
assert(html.lastIndexOf('<link rel="stylesheet"') === html.indexOf(shell[0]), 'arcade.css is the last stylesheet');
console.log('OK: arcade/ matches its manifest, is loaded before the app and cached offline.');
// The sync server rejects unknown score and board names: keep its lists in step.
var Records = require('../arcade/records.js');
var server = fs.readFileSync(path.join(root, 'server', 'sync_server.py'), 'utf8');
var scores = server.match(/SCORE_KEYS = \{'best'\+name\+'Score' for name in \[([^\]]+)\]/)[1]
  .split(',').map(function(n){ return 'best' + n.trim().slice(1, -1) + 'Score'; });
var expected = Object.keys(Records.rewardDefaults()).filter(function(k){
  return /^best.*Score$/.test(k) && k !== 'bestChickenScore';   // sent with its signed board
});
assert.deepStrictEqual(scores.sort(), expected.sort(), 'Sync server score names');
var boards = server.match(/ARCADE_BOARDS = (\{[^}]+\})/)[1];
assert.deepStrictEqual(JSON.parse(boards.replace(/'/g, '"')), Records.BOARDS, 'Sync server boards');
console.log('OK: sync server knows every record and board.');
