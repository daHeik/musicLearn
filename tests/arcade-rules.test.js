'use strict';
// Run with: node tests/arcade-rules.test.js
// This app's own game rules and the stored reward format. The shared arcade core
// must not change either: a sync of the core that alters a rule fails here.
var assert = require('assert');
var boot = require('./arcade-boot');

var ROOT_KEY = 'musiklearn_v1';
var EXTENSION = true;
var TILES_HELP = 'Wische in eine Richtung. Gleiche Zahlen verschmelzen. Erreiche 2048!';
function duration(){ return 180000; }
function attemptsViaHost(){ return 3; }
function blocked(kind, block, reason){
  var a = app(), g = block(a);
  assert.strictEqual(g.active, true, kind + ': a blocked field costs one of three attempts');
  assert.strictEqual(g.attempts, 1);
  assert(g.awaitingStart);
  if (reason) assert.strictEqual(overlay(a, kind), reason);
}

var ARCADE = ['brick','snake','snow','runner','doodle','tiles','maze','asteroid','golf','grab','pinball','merge','harbor'];

function app(){ var a = boot(); a.api.state().reward.availablePlays = 40; return a; }
function started(a, kind){
  a.api.start(kind, false);
  var g = a.api.games[kind];
  a.clock.now += 5000;
  assert(a.api.begin(kind), kind + ' starts');
  return g;
}
function overlay(a, kind){ return a.el[kind + 'OverlayTitle'].textContent; }

// Time and attempts per game.
ARCADE.forEach(function(kind){
  var a = app(), g = started(a, kind);
  assert.strictEqual(a.api.duration(g), duration(kind), kind + ' duration');
  assert.strictEqual(a.api.state().reward.availablePlays, 39, kind + ' costs one credit');
  var losses = 0;
  while (attemptsViaHost(kind) && g.active && losses < 9){
    a.clock.now += 5000;
    if (g.awaitingStart) assert(a.api.begin(kind));
    a.api.lose(kind, 'Testgrund');
    losses++;
  }
  // loseArcadeAttempt itself counts three attempts; single-attempt games end in the engine.
  assert.strictEqual(losses, attemptsViaHost(kind), kind + ' attempts');
  assert.strictEqual(a.api.state().reward.availablePlays, 39, kind + ' is charged once');
});

// Blocked fields go through the engine, which is where the rules differ.
function blockMerge(a){
  var g = started(a, 'merge');
  g.score = 64; g.elapsed = 5; g.overflow = 1.49;
  g.balls = [{ x:100, y:185, r:19, value:2, vx:0, vy:0, born:-5 }, { x:100, y:574, r:19, value:4, vx:0, vy:0, born:-5 }];
  a.api.engine.update('merge', 1 / 60);
  return g;
}
function blockHarbor(a){
  var g = started(a, 'harbor');
  g.board = Array(64).fill(0).map(function(v, n){ return (n % 8 + Math.floor(n / 8)) % 2 ? 1 : 0; });
  g.board[0] = 0;
  g.tray = [{ cells:[[0,0]], color:1 }, { cells:[[0,0],[1,0],[2,0],[3,0]], color:1 }, null];
  g.row = 0; g.col = 0; g.score = 7;
  a.api.engine.action('harbor', 'fire', true);
  return g;
}
function blockTiles(a){
  var g = started(a, 'tiles');
  g.board = [2,4,2,4, 4,2,4,2, 2,4,2,4, 4,2,4,2]; g.score = 880;
  a.api.engine.update('tiles', .01);
  return g;
}
blocked('merge', blockMerge, 'Das Glas ist voll!');
blocked('harbor', blockHarbor, 'Der Hafen ist voll!');
blocked('tiles', blockTiles, null);

var help = app();
help.api.start('tiles', true);
assert.strictEqual(help.el.tilesOverlayText.textContent, TILES_HELP);

// Time up: extension dialog only where the app offers it.
['brick','snake','grab','merge'].forEach(function(kind){
  var a = app(), g = started(a, kind);
  g.playTimeMs = duration(kind) - 1;
  a.api.step(g, 1);
  assert.strictEqual(g.active, false, kind + ' ends at the time limit');
  assert.strictEqual(!!g.waitingForTimeChoice, EXTENSION, kind + ' time extension');
});

// The four older games: three minutes, three attempts, charged by the first action.
['Dino','Flappy','Tower','Gravity'].forEach(function(name){
  var a = app(); a.api['start' + name](false);
  var g = a.api.classic()[name.toLowerCase()];
  assert.strictEqual(a.api.duration(g), 180000, name + ' duration');
});

// Stored reward format: loading, normalising and saving changes nothing.
function entry(kind, n, score){ return { id:kind + '-1700000000000-' + n + '-ab12', at:1700000000000 + n, score:score }; }
function board(kind){ return [entry(kind, 1, 500), entry(kind, 2, 300), entry(kind, 3, 20)]; }
var fixture = { availablePlays:7, totalEarned:31, gamesPlayed:24, gamesTrackedSince:'2026-01-05', pinballTable:'clock' };
['Dino','Flappy','Tower','Gravity','Brick','Snake','Snow','Runner','Doodle','Tiles','Maze','Asteroid','Golf','Grab','Pinball','PinballFair','PinballClock','PinballDeep','Merge','Harbor','Frog'].forEach(function(name, i){
  fixture['best' + name + 'Score'] = 100 + i;
});
fixture.bestChickenScore = -100;
['brick','grab','pinball','frog'].forEach(function(kind){ fixture[kind + 'Leaderboard'] = board(kind); });
['Fair','Clock','Deep'].forEach(function(t){ fixture['pinball' + t + 'Leaderboard'] = board('pinball'); });
fixture.chickenLeaderboard = [{ id:'chicken-1700000000000-1-ab12', score:-100, at:1700000000001 }];

var first = boot();
first.api.save();
var stored = JSON.parse(first.storage[ROOT_KEY]);
var id = stored.activeProfileId;
Object.assign(stored.profiles[id].reward, fixture);
var storage = {}; storage[ROOT_KEY] = JSON.stringify(stored);
var again = boot({ storage:storage });
again.api.save();
var after = JSON.parse(again.storage[ROOT_KEY]).profiles[id].reward;
Object.keys(fixture).forEach(function(key){
  assert.strictEqual(JSON.stringify(after[key]), JSON.stringify(fixture[key]), 'reward.' + key + ' unchanged');
});
assert.strictEqual(JSON.stringify(after), JSON.stringify(stored.profiles[id].reward), 'reward object byte for byte');
var C = require('../trainer.js');
var imported = C.validateRoot(JSON.parse(again.storage[ROOT_KEY])).profiles[id].reward;
Object.keys(fixture).forEach(function(key){
  assert.strictEqual(JSON.stringify(imported[key]), JSON.stringify(fixture[key]), 'import keeps reward.' + key);
});
// Cleo's arrow pad reacts on press. A pointer click that follows is ignored, a keyboard click still works.
(function(){
  var a = app(), g = started(a, 'snake'), press = { preventDefault:function(){} };
  g.direction = { x:1, y:0 }; g.turns = [];
  a.el.snakeUpBtn.events.pointerdown(press);
  assert.strictEqual(g.turns.length, 1, 'turn on press');
  assert.strictEqual(g.turns[0].y, -1);
  g.turns = [];
  a.el.snakeUpBtn.events.click({ detail:1 });
  assert.strictEqual(g.turns.length, 0, 'click after a press is not a second turn');
  a.el.snakeUpBtn.events.click({ detail:0 });
  assert.strictEqual(g.turns.length, 1, 'keyboard click turns');
})();
// Leaving a started, paid run with the back arrow asks first; demos and finished runs do not.
['game','flappy','tower','gravity'].concat(ARCADE).forEach(function(kind){
  var a = app(), screen = a.el['screen-' + kind], g;
  if (ARCADE.indexOf(kind) >= 0) g = started(a, kind);
  else {
    a.api[{ game:'startDino', flappy:'startFlappy', tower:'startTower', gravity:'startGravity' }[kind]](false);
    g = a.api.classic()[{ game:'dino', flappy:'flappy', tower:'tower', gravity:'gravity' }[kind]];
    g.rewardConsumed = true;
  }
  var before = screen.children.length;
  a.el[kind + 'HomeBtn'].events.click();
  assert.strictEqual(screen.children.length, before + 1, kind + ': back arrow asks');
  assert(g.active, kind + ': the run is still alive while asked');
  var box = screen.children[screen.children.length - 1].children[0];
  box.children[2].events.click();
  assert.strictEqual(screen.children.length, before, kind + ': Weiterspielen closes the question');
  a.el[kind + 'HomeBtn'].events.click();
  screen.children[screen.children.length - 1].children[0].children[3].events.click();
  assert.strictEqual(screen.children.length, before, kind + ': Beenden leaves');
});
(function(){
  var a = app(), screen = a.el['screen-snake'], g;
  a.api.start('snake', true); a.api.begin('snake');
  var before = screen.children.length;
  a.el.snakeHomeBtn.events.click();
  assert.strictEqual(screen.children.length, before, 'a demo ends without a question');
})();

// Kugel-Merge jar tuning comes from this app's host object (policy.mergeJar).
(function(){
  var a = app(), g = started(a, 'merge');
  g.current = 8; g.readyAt = 0; g.elapsed = 1;
  a.api.engine.action('merge', 'fire', true);
  assert(Math.abs(g.balls[0].r - (14.5 + 6.4 * 3)) < 1e-9, 'ball radius of an 8');
  g.balls = [{ x:100, y:215, r:19, value:2, vx:0, vy:0, born:-5 }];
  g.elapsed = 5; g.overflow = 0;
  a.api.engine.update('merge', 1 / 60);
  assert(g.overflow > 0, 'a settled ball above the line (198) fills the jar');
  var b = app(); g = started(b, 'merge');
  g.elapsed = 5; g.overflow = 0;
  g.balls = [{ x:100, y:225, r:19, value:2, vx:0, vy:0, born:-5 }];
  b.api.engine.update('merge', 1 / 60);
  assert.strictEqual(g.overflow, 0, 'a ball below the line is safe');
})();
console.log('OK: game rules (time, attempts, blocked fields, extension) and stored reward format.');
