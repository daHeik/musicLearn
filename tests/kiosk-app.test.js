'use strict';
// Run with: node tests/kiosk-app.test.js
// Tierische Leckerbude inside the real app: one credit per game, one prize a day.
// Differs from the other apps: here the app switches the prize off (play time only for learning).
// The rules of the shared game are still checked with the prize switched back on.
var assert=require('assert'),fs=require('fs'),path=require('path'),boot=require('./arcade-boot');
var Kiosk=require('../arcade/kiosk.js');
function app(){
  var b=boot();b.context.Path2D=function(){};
  var levels=b.context.window.Kiosk.LEVELS;assert.strictEqual(levels.hard.prize,0,'no free games in the music app');levels.hard.prize=Kiosk.LEVELS.hard.prize;
  return b;
}
// Serves every waiting guest correctly until the attempt is over, in frames of 50 ms.
function play(b,mistake){
  var x=b.context,n=0;
  while(x.kioskGame.running&&n++<5000){
    b.clock.now+=50;x.kioskStep(b.clock.now);
    var g=x.kioskGame,q=g.line[0];
    if(q.state!=='wait'||n%4)continue;
    if(mistake){var wrong=Kiosk.DISHES.slice(0,g.rules.dishes).find(function(d){return !q.order.some(function(o){return o.dish===d;});});if(wrong){x.kioskServe(wrong);mistake=false;continue;}}
    x.kioskServe(q.order.find(function(o){return !o.done;}).dish);
  }
  for(n=0;n<40;n++){b.clock.now+=50;x.kioskStep(b.clock.now);}
}
var b=app(),x=b.context,reward=b.api.state().reward;
reward.availablePlays=5;
// Badges: new until played, updated until played again, gone after the first paid game.
var R=require('../arcade/records.js');
assert.strictEqual(R.badge(reward,'kiosk'),'NEU');assert.strictEqual(R.badge(reward,'pinball'),'UPDATE');assert.strictEqual(R.badge(reward,'golf'),'');
assert.strictEqual(R.badge({seenKiosk:1},'kiosk'),'UPDATE');assert.strictEqual(R.badge({bestKioskScore:50},'kiosk'),'UPDATE');
x.startKioskGame(false);assert.strictEqual(reward.availablePlays,5,'opening is free');
b.el.kioskHardBtn.click();assert.strictEqual(reward.availablePlays,4,'the first attempt costs one credit');assert.strictEqual(R.badge(reward,'kiosk'),'','played');
play(b,true);assert.strictEqual(x.kioskGame.result,'flawed');assert.strictEqual(reward.availablePlays,4,'no prize with a mistake');assert.strictEqual(b.el.kioskLevels.hidden,false);
// After a failed attempt the child may switch the level; that stays included.
b.el.kioskEasyBtn.click();assert.strictEqual(x.kioskGame.level,'easy');assert.strictEqual(x.kioskGame.attempt,2);assert.strictEqual(reward.availablePlays,4,'the second attempt is included');
for(var w=0;w<900&&x.kioskGame.running;w++){b.clock.now+=50;x.kioskStep(b.clock.now);}
for(w=0;w<40;w++){b.clock.now+=50;x.kioskStep(b.clock.now);}
assert.strictEqual(x.kioskGame.result,'lose');b.el.kioskHardBtn.click();assert.strictEqual(x.kioskGame.attempt,3);
play(b);assert.strictEqual(x.kioskGame.result,'win');assert.strictEqual(reward.availablePlays,7,'a flawless hard attempt pays three');
assert(/^\d{4}-\d{2}-\d{2}$/.test(reward.kioskWonDay));assert(reward.bestKioskScore>0);assert.strictEqual(reward.kioskLeaderboard.length,1);
b.el.kioskAgainBtn.click();assert.strictEqual(x.kioskGame,null);
x.startKioskGame(false);b.el.kioskHardBtn.click();play(b);assert.strictEqual(x.kioskGame.result,'win');assert.strictEqual(reward.availablePlays,6,'second win on the same day pays nothing');
reward.kioskWonDay='2020-01-01';x.startKioskGame(false);b.el.kioskHardBtn.click();play(b);assert.strictEqual(reward.availablePlays,8,'a new day pays again');
x.startKioskGame(false);b.el.kioskEasyBtn.click();play(b);assert.strictEqual(x.kioskGame.result,'win');assert.strictEqual(reward.availablePlays,7,'easy has no prize');
// The prize counts before the end card appears: leaving early loses nothing.
(function(){
  var c=app(),y=c.context,r=c.api.state().reward;r.availablePlays=5;y.startKioskGame(false);c.el.kioskHardBtn.click();
  for(var n=0;y.kioskGame.running&&n<5000;n++){c.clock.now+=50;y.kioskStep(c.clock.now);var q=y.kioskGame.line[0];if(q.state==='wait'&&n%4===0)y.kioskServe(q.order.find(function(o){return !o.done;}).dish);}
  assert.strictEqual(y.kioskGame.result,'win');assert.strictEqual(r.availablePlays,7,'prize at the last guest');assert.strictEqual(r.kioskLeaderboard.length,1);
  y.stopKioskGame();assert.strictEqual(r.availablePlays,7);assert.strictEqual(r.kioskLeaderboard.length,1,'booked once');
})();
// Pause, demo and the last credit.
x.startKioskGame(true);b.el.kioskHardBtn.click();b.el.kioskPauseBtn.click();var t=x.kioskGame.elapsed;b.clock.now+=5000;x.kioskStep(b.clock.now);assert.strictEqual(x.kioskGame.elapsed,t,'pause');b.el.kioskPauseBtn.click();
var boards=reward.kioskLeaderboard.length;play(b);assert.strictEqual(reward.availablePlays,7,'a demo neither costs nor pays');assert.strictEqual(reward.kioskLeaderboard.length,boards);
reward.availablePlays=0;x.startKioskGame(false);
// The saved profile keeps the day of the prize, so a reload cannot win twice.
reward.kioskWonDay='2026-12-15';b.api.save();var again=boot({storage:b.storage});assert.strictEqual(again.api.state().reward.kioskWonDay,'2026-12-15');assert.strictEqual(R.badge(again.api.state().reward,'kiosk'),'','the badge stays away after a reload');
// Where the app syncs, the server must pay the same amount.
var server=path.join(__dirname,'..','server','sync_server.py');
if(fs.existsSync(server))assert.strictEqual(Number(fs.readFileSync(server,'utf8').match(/WIN_PRIZE = (\d+)/)[1]),Kiosk.LEVELS.hard.prize,'server prize');
console.log('OK: Leckerbude costs one credit, pays one flawless hard win a day and survives reload, pause and demo.');
