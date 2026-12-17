'use strict';
// Run with: node tests/arcade-snow.test.js
// Schneefahrt pursuit and camera, shared by both apps.
var assert = require('assert');
var boot = require('./arcade-boot');

function chase(){
  var a = boot(), api = a.api;
  api.start('snow', true); a.clock.now += 1000; api.begin('snow');
  var g = api.games.snow;
  g.elapsed = 35; g.nextChaseAt = 35; g.speedPercent = 100; g.gaps = []; g.chaser = null;
  api.snowChaser(g, 0);
  assert(g.chaser);
  return { a:a, api:api, g:g };
}
// Never faster than a rider after two flips.
var run = chase(), g = run.g;
g.chaser = null; g.speedPercent = 200; run.api.snowChaser(g, 0);
assert(Math.abs(g.chaser.speed - 400.4) < 1e-8, 'Pursuer speed is capped at 140 %');
// Close is not caught: only real contact costs a try.
run = chase(); g = run.g;
g.chaser.gap = 28; g.chaser.speed = 286; g.graceUntil = 0; g.boostUntil = 0;
run.api.snowChaser(g, .1);
assert.strictEqual(g.attempts, 0, 'No loss without contact');
g.chaser.gap = 1; g.chaser.speed = 302;
run.api.snowChaser(g, .1);
assert.strictEqual(g.attempts, 1);
assert.strictEqual(g.lastCrashReason, 'Verfolger berührt');
// The camera keeps the rider in view, high above and far below the old frame.
run = chase(); g = run.g;
[-600, 40, 900].forEach(function(y){
  g.player.y = y; g.cameraY = y > 0 ? -1000 : 1000;
  run.api.snowCamera(g, 0);
  var top = g.player.y - g.cameraY;
  assert(top >= 0 && top + g.player.h <= run.api.snowHeight(), 'Rider visible at ' + y);
});
console.log('OK: pursuer speed cap, contact-only loss and rider kept in view.');
