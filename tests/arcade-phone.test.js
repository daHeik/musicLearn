'use strict';
// Run with: node tests/arcade-phone.test.js
// Phone behaviour of the shared core: pausing, resuming, start cards, tall scenes.
// This file is identical in all three apps.
var assert = require('assert');
var boot = require('./arcade-boot');
function play(kind){
  var a = boot(); a.api.state().reward.availablePlays = 5; a.api.start(kind, false); a.clock.now += 5000;
  assert(a.api.begin(kind)); return a;
}
function paused(a, kind){ return a.api.games[kind].pausedAt != null; }
function tap(a, kind, name, target){
  var stopped = false;
  a.el['screen-' + kind].events[name]({ target:target, preventDefault:function(){}, stopPropagation:function(){ stopped = true; } });
  return stopped;
}
['brick','doodle','golf'].forEach(function(kind){
  var a = play(kind), wrap = a.el[kind + 'Wrap'];
  wrap.contains = function(node){ return node === wrap; };
  assert(!tap(a, kind, 'pointerdown', wrap), 'a running game gets its taps');
  a.context.document.hidden = true; a.docEvents.visibilitychange.forEach(function(f){ f(); });
  assert(paused(a, kind), kind + ' waits while the app is hidden');
  a.context.document.hidden = false; a.docEvents.visibilitychange.forEach(function(f){ f(); });
  assert(paused(a, kind), kind + ' stays paused until the player is ready');
  assert(tap(a, kind, 'pointerdown', wrap), 'the resuming tap does not reach the game');
  assert(paused(a, kind)); tap(a, kind, 'click', {}); assert(paused(a, kind), 'a tap beside the field does not resume');
  tap(a, kind, 'click', wrap); assert(!paused(a, kind), 'a tap on the field resumes');
});
// The fixed worlds fill a tall frame, and only the picture changes.
[['brick',480,480],['snake',480,480]].forEach(function(spec){
  var a = play(spec[0]), canvas = a.el[spec[0] + 'Canvas'], before = JSON.stringify(a.api.games[spec[0]].body || a.api.games[spec[0]].bricks);
  canvas.renderBounds = { left:0, top:0, width:402, height:722 }; a.api.drawGame(spec[0]);
  assert(Math.abs(canvas.viewHeight / spec[1] - 722 / 402) < .01, spec[0] + ' fills the frame');
  canvas.renderBounds = { left:0, top:0, width:734, height:334 }; a.api.drawGame(spec[0]);
  assert.strictEqual(canvas.viewHeight, spec[2], spec[0] + ' keeps its own shape in landscape');
  assert.strictEqual(JSON.stringify(a.api.games[spec[0]].body || a.api.games[spec[0]].bricks), before);
});
// Long rules are folded, but the text stays complete.
var help = boot(); help.api.start('grab', true);
var text = help.el.grabOverlayText;
assert.deepStrictEqual(text.children.map(function(c){ return c.className; }), ['help-lead','help-rest','game-more-btn']);
assert(text.textContent.length > 200); text.children[2].events.click({ stopPropagation:function(){} });
assert(text.classList.contains('help-open'));
console.log('OK: pause on hide, tap to resume, tall scenes, folded rules');
