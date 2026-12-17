'use strict';
// Run with: node tests/game-wiring.test.js
// Every game of the shared core (arcade/records.js) must be wired into this app in
// every place a game is named. A game that is missing in one place fails here with
// the file and the game name. Checklist: ../arcade-core/AGENTS.md ("Checkliste: neues Spiel").
// Keep this file identical in vocuabulator and mathServer (it adapts to the app files it finds).
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var root = path.join(__dirname, '..');
var app = path.basename(root);
var HINT = ' (Checkliste: ../arcade-core/AGENTS.md, "neues Spiel")';
var problems = [];

function read(rel) {
  var file = path.join(root, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}
function fail(file, game, what) {
  problems.push(app + '/' + file + ' is missing game "' + game + '": ' + what);
}
function extra(file, game, what) {
  problems.push(app + '/' + file + ' names "' + game + '" but the core has no such game: ' + what);
}
function cap(name) { return name.charAt(0).toUpperCase() + name.slice(1); }
function need(rel) {
  var text = read(rel);
  if (text === null) { problems.push(app + '/' + rel + ' does not exist (needed for the game wiring check)'); text = ''; }
  return text;
}

// The core (as copied into arcade/) is the source of the game list. "dino" is the
// original reward game: its screen is screen-game and it has no ?demo= starter.
var games = Object.keys(require('../arcade/records.js').RECORDS);
if (games.length < 19) problems.push('arcade/records.js lists only ' + games.length + ' games; expected at least 19');
var screenOf = function (g) { return g === 'dino' ? 'game' : g; };
var starters = games.filter(function (g) { return g !== 'dino'; });

var html = need('index.html'), js = need('app.js'), css = need('styles.css'), worker = need('sw.js');

// 1 + 2: choice button and game screen in index.html
games.forEach(function (g) {
  if (html.indexOf('id="choose' + cap(g) + 'Btn"') < 0) fail('index.html', g, 'choice button id="choose' + cap(g) + 'Btn"');
  if (html.indexOf('id="screen-' + screenOf(g) + '"') < 0) fail('index.html', g, 'screen id="screen-' + screenOf(g) + '"');
});
(html.match(/<button class="game-choice" id="choose(\w+)Btn"/g) || []).forEach(function (m) {
  var g = m.match(/choose(\w+)Btn/)[1].toLowerCase();
  if (games.indexOf(g) < 0) extra('index.html', g, 'choice button ' + m.split('id=')[1]);
});

// 3: app.js lists (screen list, choice button list, ?demo= regex)
games.forEach(function (g) {
  var id = "'screen-" + screenOf(g) + "'", call = "el('screen-" + screenOf(g) + "')";
  if (js.indexOf(id) < 0 && js.indexOf(call) < 0 && !(g === 'dino' && /screenGame\s*=\s*el\('screen-game'\)/.test(js))) fail('app.js', g, 'screen list entry ' + id);
});
var choose = js.match(/\[((?:'[A-Z]\w*',?\s*)+)\]\.forEach\(function\(name\)\{el\('choose'/);
if (!choose) problems.push(app + '/app.js: the list of choice buttons (["Dino",...].forEach(... el("choose"+name+"Btn"))) was not found');
else {
  var chosen = choose[1].match(/'(\w+)'/g).map(function (s) { return s.slice(1, -1); });
  games.forEach(function (g) { if (chosen.indexOf(cap(g)) < 0) fail('app.js', g, 'choice button list entry \'' + cap(g) + '\' (credit lock)'); });
  chosen.forEach(function (n) { if (games.indexOf(n.toLowerCase()) < 0) extra('app.js', n, 'choice button list'); });
}
var demo = js.match(/location\.search\.match\(\/\[\?&\]demo=\(([^)]+)\)/);
var demos = demo ? demo[1].split('|') : [];
if (!demo) problems.push(app + '/app.js: the ?demo= regex was not found');
starters.forEach(function (g) { if (demos.indexOf(g) < 0) fail('app.js', g, '?demo= regex alternative'); });
demos.forEach(function (g) { if (starters.indexOf(g) < 0) extra('app.js', g, '?demo= regex'); });

// 4: direct starter <name>.html pointing at ?demo=<name>
starters.forEach(function (g) {
  var page = read(g + '.html');
  if (page === null) return fail(g + '.html', g, 'direct starter file');
  ['<meta http-equiv="refresh" content="0; url=./index.html?demo=' + g + '">',
   '<a href="./index.html?demo=' + g + '">', "location.replace('./index.html?demo=" + g + "')"].forEach(function (needle) {
    if (page.indexOf(needle) < 0) fail(g + '.html', g, 'redirect "' + needle + '"');
  });
});
fs.readdirSync(root).filter(function (n) { return /\.html$/.test(n); }).forEach(function (n) {
  var m = read(n).match(/url=\.\/index\.html\?demo=(\w+)/);
  if (m && starters.indexOf(m[1]) < 0) extra(n, m[1], 'direct starter');
});

// 5: sw.js ASSETS (offline cache): starters and every core script
var assets = [];
try { assets = vm.runInNewContext(worker.match(/ASSETS\s*=\s*(\[[^\]]*\])/)[1]); } catch (e) { problems.push(app + '/sw.js: ASSETS list not readable'); }
starters.forEach(function (g) { if (assets.indexOf('./' + g + '.html') < 0) fail('sw.js', g, 'ASSETS entry ./' + g + '.html'); });
assets.forEach(function (a) {
  var m = a.match(/^\.\/(\w+)\.html$/);
  if (m && m[1] !== 'index' && starters.indexOf(m[1]) < 0) extra('sw.js', m[1], 'ASSETS entry ' + a);
});
fs.readdirSync(path.join(root, 'arcade')).filter(function (n) { return /\.js$/.test(n); }).forEach(function (n) {
  if (!assets.some(function (a) { return a.indexOf('./arcade/' + n + '?') === 0; })) fail('sw.js', n, 'ASSETS entry ./arcade/' + n + '?v=...');
});

// 6: styles.css only has rules for known screens
(css.match(/#screen-([a-z]+)/g) || []).forEach(function (m) {
  var g = m.slice(8);
  var known = games.concat(['game', 'home', 'question', 'done', 'stickers', 'statistics', 'achievements', 'paper', 'sync', 'words', 'game-choice']);
  if (known.indexOf(g) < 0 && !/^(semi|table|study|unit|phrase|test)/.test(g)) extra('styles.css', g, 'selector #screen-' + g);
});

// 7: README and AGENTS.md state the number of games
var words = { 19: 'neunzehn', 20: 'zwanzig', 21: 'einundzwanzig', 22: 'zweiundzwanzig', 23: 'dreiundzwanzig', 24: 'vierundzwanzig', 25: 'fünfundzwanzig' };
var readme = need('README.md'), rules = need('AGENTS.md');
if (!words[games.length]) problems.push('extend the number words in tests/game-wiring.test.js for ' + games.length + ' games');
else if (readme.toLowerCase().indexOf(words[games.length] + ' spiele') < 0) fail('README.md', 'count', 'the sentence about "' + words[games.length] + ' Spiele" (core has ' + games.length + ')');
if (rules.indexOf('Alle ' + games.length + ' Spiele') < 0) fail('AGENTS.md', 'count', '"Alle ' + games.length + ' Spiele" (core has ' + games.length + ')');

// 8: mathServer deploy command in README lists every starter
var deploy = readme.match(/^sudo cp index\.html .*$/m);
if (deploy) starters.forEach(function (g) { if (deploy[0].indexOf(' ' + g + '.html') < 0) fail('README.md', g, 'deploy command "sudo cp ..." entry ' + g + '.html'); });

// 9: vocabulator only: public build and sync server
var build = read('scripts/build_public.py');
if (build !== null) starters.forEach(function (g) { if (build.indexOf("'" + g + ".html'") < 0) fail('scripts/build_public.py', g, "file list entry '" + g + ".html'"); });
var server = read('server/sync_server.py');
if (server !== null) {
  var keys = (server.match(/SCORE_KEYS = \{'best'\+name\+'Score' for name in \[([^\]]+)\]/) || [, ''])[1];
  var Records = require('../arcade/records.js');
  games.forEach(function (g) {
    var key = Records.RECORDS[g];
    var named = keys.indexOf("'" + key.slice(4, -5) + "'") >= 0;
    if (!named && g !== 'chicken') fail('server/sync_server.py', g, "SCORE_KEYS name '" + key.slice(4, -5) + "'");
  });
  ['frog', 'chicken'].forEach(function (g) {
    if (server.indexOf("kind=='" + g + "-leaderboard'") < 0) fail('server/sync_server.py', g, "branch kind=='" + g + "-leaderboard'");
  });
}

if (problems.length) {
  console.error('FAIL: ' + problems.length + ' game wiring problem(s) in ' + app + ':\n - ' + problems.join('\n - ') + '\n' + HINT.trim());
  process.exit(1);
}
console.log('OK: all ' + games.length + ' games are wired into ' + app + ' (button, screen, app.js, starter, sw.js, docs' + (build !== null ? ', public build, sync server' : '') + ').');
