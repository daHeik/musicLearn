'use strict';
var assert=require('node:assert/strict'),A=require('../arcade/arcade-extra.js');
function ctx(){return new Proxy({createLinearGradient:function(){return {addColorStop:function(){}};}},{get:function(o,k){return k==='createRadialGradient'?o.createLinearGradient:k in o?o[k]:function(){};}});}
var games={},losses=[],api=A.create({
 get:function(kind){return games[kind];},
 begin:function(kind){games[kind].awaitingStart=false;games[kind].running=true;return true;},
 advance:function(g,dt){if(!g.active||!g.running||g.pausedAt!=null)return 0;g.playTimeMs=(g.playTimeMs||0)+dt*1000;return dt;},
 lose:function(kind,reason){var g=games[kind];losses.push({kind:kind,reason:reason});g.attempts++;g.running=false;if(g.attempts>=3)g.active=false;else{api.definitions[kind].recover(g);g.awaitingStart=true;}}
});
function start(kind){
 var g=games[kind]={kind:kind,active:true,running:true,awaitingStart:false,attempts:0,score:0,elapsed:0,canvas:{width:480,height:640},ctx:ctx()};api.definitions[kind].init(g);return g;
}
assert.deepEqual(A.mergeLine([2,2,2,2]),{line:[4,4,0,0],score:8});
assert.deepEqual(A.mergeLine([2,2,4,0]),{line:[4,4,0,0],score:4});
assert.deepEqual(A.mergeLine([0,4,4,8]),{line:[8,8,0,0],score:8});
var grid=[2,2,4,4,0,0,0,0,0,0,0,0,0,0,0,0];
assert.deepEqual(A.slideBoard(grid,'left').board.slice(0,4),[4,8,0,0]);assert.equal(A.slideBoard(grid,'left').score,12);
assert.deepEqual(A.slideBoard(grid,'right').board.slice(0,4),[0,0,4,8]);
assert.deepEqual(A.slideBoard([2,0,0,0,2,0,0,0,2,0,0,0,2,0,0,0],'down').board,[0,0,0,0,0,0,0,0,4,0,0,0,4,0,0,0]);
var tiles=start('tiles');tiles.board=[2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];api.action('tiles','left',true);assert.equal(tiles.moves,0);assert.equal(tiles.board.filter(Boolean).length,1);
tiles.board=grid.slice();api.action('tiles','left',true);assert.equal(tiles.score,12);assert.equal(tiles.moves,1);assert.equal(tiles.board.filter(Boolean).length,3);api.update('tiles',.14);
tiles.board=[2,4,2,4,4,2,4,2,2,4,2,4,4,2,4,2];tiles.score=880;api.update('tiles',.01);assert.equal(tiles.attempts,1);assert.equal(tiles.score,880);assert.equal(tiles.board.filter(Boolean).length,14);assert(tiles.board.includes(4));assert(A.canMove(tiles.board));
api.draw('tiles');
// Even at the highest difficulty every next platform is within the normal jump
// envelope, including the worst opposing positions of two moving platforms.
function checkDoodleChain(g){
 var ordered=g.platforms.slice().sort(function(a,b){return b.y-a.y;});
 for(var i=1;i<ordered.length;i++){
  var prev=ordered[i-1],next=ordered[i],rise=prev.y-next.y;
  assert(rise>=70&&rise<=106.01);
  var shift=Math.abs(next.baseX+next.w/2-prev.baseX-prev.w/2);
  assert(shift>=85.99&&shift<=136.01);
  var moving=(prev.type==='moving'?14:0)+(next.type==='moving'?14:0);
  var descendingTime=(510+Math.sqrt(510*510-2*1100*rise))/1100;
  assert(shift+moving<245*descendingTime+next.w/2+11,'next platform remains reachable');
 }
}
for(var route=0;route<80;route++){
 var easy=start('doodle');checkDoodleChain(easy);assert(easy.platforms.slice(1).every(function(p){return p.w===84;}));
 easy.cameraY=-6000;easy.topY=-5800;easy.topX=240;easy.player.y=-5700;easy.player.vy=0;easy.platforms=[];api.update('doodle',.001);assert(easy.platforms.every(function(p){return p.w>83.9;}),'height cannot accelerate difficulty');
 easy.elapsed=119;easy.topY=-5800;easy.topX=240;easy.platforms=[];api.update('doodle',.001);assert(easy.platforms.every(function(p){return p.w>48;}),'full difficulty cannot arrive before two active minutes');
 easy.elapsed=120;easy.topY=-5800;easy.topX=240;easy.platforms=[];api.update('doodle',.001);
 checkDoodleChain(easy);assert(easy.platforms.length>=3);assert(easy.platforms.every(function(p){return p.w===48;}));
}
var doodle=start('doodle');
doodle.platforms=[{x:190,y:300,w:90,type:'spring',baseX:190}];doodle.topY=-10000;doodle.player={x:230,y:265,vy:200};api.update('doodle',.01);assert.equal(doodle.player.vy,-760);assert.equal(doodle.player.y,266);
doodle.player.x=479;doodle.axis=1;api.update('doodle',.02);assert(doodle.player.x<10);
doodle.score=450;var before=doodle.height;doodle.player.y=doodle.cameraY+700;api.update('doodle',.01);assert.equal(doodle.attempts,1);assert(doodle.awaitingStart);assert(doodle.height>=before);assert(doodle.platforms.length>0);assert(doodle.player.y<doodle.cameraY+640);
api.draw('doodle');
// Broken platforms remain in the world, cannot support a landing/respawn,
// and return exactly four active seconds later, even across a retry or pause.
var crumbGame=start('doodle'),crumb={x:190,y:300,w:80,type:'crumb',baseX:190};
crumbGame.platforms=[crumb,{x:190,y:400,w:90,type:'normal',baseX:190}];crumbGame.topY=-10000;
crumbGame.player={x:230,y:265,vy:200};api.update('doodle',.01);
assert.equal(crumb.broken,true);assert.equal(crumb.respawnAt,crumbGame.elapsed+4);assert(crumbGame.platforms.includes(crumb));
var brokenAt=crumbGame.elapsed;crumbGame.elapsed=brokenAt+3.98;crumbGame.player={x:230,y:265,vy:200};api.update('doodle',.01);
assert.equal(crumb.broken,true);assert(crumbGame.player.vy>0,'broken platform is non-solid');
crumbGame.pausedAt=1;var frozen=crumbGame.elapsed;api.update('doodle',2);assert.equal(crumbGame.elapsed,frozen);assert.equal(crumb.broken,true);crumbGame.pausedAt=null;
api.definitions.doodle.recover(crumbGame);assert.equal(crumbGame.player.y,366,'respawn uses the intact lower platform');assert.equal(crumb.broken,true);
crumbGame.elapsed=brokenAt+4-.01;crumbGame.player={x:230,y:265,vy:200};api.update('doodle',.01);
assert.equal(crumbGame.player.vy,-510,'platform supports landing again at four seconds');
assert.equal(crumb.respawnAt,crumbGame.elapsed+4,'second break starts a new four-second cooldown');
crumbGame.elapsed=crumb.respawnAt;crumbGame.player={x:400,y:330,vy:0};api.update('doodle',.001);assert.equal(crumb.broken,false);assert.equal(crumb.respawnAt,null);api.draw('doodle');
// Every dot in generated labyrinths can be reached, including the wrap tunnel.
for(var sample=0;sample<12;sample++){
 var maze=start('maze'),queue=[19*19+1],seen=new Set(queue);
 for(var at=0;at<queue.length;at++){var id=queue[at],x=id%19,y=Math.floor(id/19);[[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){var xx=(x+d[0]+19)%19,yy=y+d[1],ii=yy*19+xx;if(yy>=0&&yy<21&&!maze.grid[ii]&&!seen.has(ii)){seen.add(ii);queue.push(ii);}});}
 assert.equal(seen.size,maze.grid.filter(function(v){return !v;}).length);assert.equal(maze.ghosts.length,4);assert(maze.ghosts.every(function(p){return seen.has(p.home);}));
}
var maze=start('maze');maze.ghosts.forEach(function(g){g.wait=999;});maze.player={x:1,y:1,dx:0,dy:0,t:0};maze.wanted={x:0,y:0};api.update('maze',.01);assert(maze.powerUntil>maze.elapsed);assert.equal(maze.score,50);
maze.ghosts[0]={x:1,y:1,dx:0,dy:0,t:0,home:9*19+9,wait:0};api.update('maze',.001);assert(maze.score>=250);assert.equal(maze.attempts,0);
maze.powerUntil=0;maze.grace=0;maze.ghosts[0]={x:1,y:1,dx:0,dy:0,t:0,home:9*19+9,wait:0};var pellets=maze.pellets.slice(),score=maze.score;api.update('maze',.001);assert.equal(maze.attempts,1);assert.equal(maze.score,score);assert.deepEqual(maze.pellets,pellets);api.draw('maze');
// Inertial ship wraps, fires without tiny controls, and rocks split instead of resetting a wave.
var asteroid=start('asteroid');asteroid.rocks=[{x:100,y:100,r:38,vx:0,vy:0,angle:0,spin:0,points:Array(10).fill(1)}];asteroid.shots=[{x:100,y:100,vx:0,vy:0,life:1}];api.update('asteroid',.001);assert.equal(asteroid.rocks.length,2);assert(asteroid.rocks.every(function(r){return r.r===22.8;}));assert.equal(asteroid.score,20);
asteroid.ship.x=479;asteroid.ship.vx=200;api.update('asteroid',.02);assert(asteroid.ship.x<10);
api.action('asteroid','up',true);var vy=asteroid.ship.vy;api.update('asteroid',.05);assert(asteroid.ship.vy<vy);api.action('asteroid','up',false);assert.equal(asteroid.keys.up,false);
asteroid.grace=0;asteroid.rocks=[{x:asteroid.ship.x,y:asteroid.ship.y,r:38,vx:0,vy:0,angle:0,spin:0,points:Array(10).fill(1)}];asteroid.shots=[];asteroid.shotIn=99;api.update('asteroid',.001);assert.equal(asteroid.attempts,1);assert.equal(asteroid.rocks.length,1);assert.equal(asteroid.score,20);assert(asteroid.grace>asteroid.elapsed);api.draw('asteroid');
// Finger aiming steers acceleration, never teleports or replaces momentum.
var touch=start('asteroid');touch.grace=999;touch.shotIn=99;
touch.rocks=[{x:30,y:30,r:8,vx:0,vy:0,angle:0,spin:0,points:Array(10).fill(1)}];
touch.ship={x:240,y:320,vx:160,vy:40,angle:0};touch.touchTarget={x:200,y:320};
api.update('asteroid',.05);
assert.equal(touch.ship.angle,Math.PI);assert(touch.ship.x>240,'momentum still carries ship past target');
assert(touch.ship.vx>0&&touch.ship.vx<160,'counter-thrust brakes rather than instantly reversing');
assert(touch.ship.vy>39,'perpendicular velocity persists');
touch.ship={x:240,y:320,vx:160,vy:0,angle:0};touch.touchTarget={x:260,y:320};
for(var i=0;i<4;i++)api.update('asteroid',.05);
assert(touch.ship.x>260);assert(touch.ship.vx>0);assert(Math.abs(touch.ship.angle)>3,'nose turns back after overshoot');
for(var i=0;i<20;i++)api.update('asteroid',.05);
assert(touch.ship.vx<0,'continued counter-thrust eventually reverses velocity');
touch.touchTarget=null;var vx=touch.ship.vx,x=touch.ship.x;
api.update('asteroid',.05);assert(Math.abs(touch.ship.vx-vx*Math.exp(-.12*.05))<1e-9);assert.notEqual(touch.ship.x,x);
touch.touchTarget={x:touch.ship.x,y:touch.ship.y};api.update('asteroid',.01);assert(Number.isFinite(touch.ship.vx)&&Number.isFinite(touch.ship.angle));
api.definitions.asteroid.recover(touch);assert.equal(touch.touchTarget,null);
touch.touchTarget={x:20,y:30};touch.canvas.height=300;api.resize('asteroid',640);assert.equal(touch.touchTarget,null);
A.kinds.forEach(function(kind){var g=start(kind);g.pausedAt=1;var before=JSON.stringify(g);api.update(kind,1);api.action(kind,'left',true);assert.equal(JSON.stringify(g),before);g.canvas.height=300;api.draw(kind);g.canvas.height=960;api.draw(kind);});
console.log('OK: canonical 2048 merges/no-op/spawn/rescue, reachable Doodle chain/bounce/wrap/recovery, connected maze/power/ghosts, inertial Asteroid split/wrap/respawn, pause and portrait/landscape rendering.');

// A cancelled drag never takes a shot. A ball holed on its sixth stroke still scores.
var golf=start('golf'),golfDef=api.definitions.golf;
golfDef.pointer(golf,'down',{x:200,y:300});golfDef.pointer(golf,'cancel',{});assert.equal(golf.strokes,0);
golfDef.pointer(golf,'down',{x:200,y:300});golfDef.pointer(golf,'up',{x:175,y:355});
assert.equal(golf.strokes,1);assert(golf.ball.vx>0&&golf.ball.vy<0);
golf.ball={x:345,y:150,vx:2,vy:0};golf.strokes=6;api.update('golf',1/60);
assert.equal(golf.hole,2);assert.equal(golf.score,25);assert.equal(golf.attempts,0);
golf.ball={x:240,y:400,vx:1,vy:0};golf.strokes=6;golf.rolling=true;api.update('golf',1/60);
assert.equal(golf.attempts,1);assert.equal(golf.hole,2);assert.equal(golf.ball.y,400);

// The jump clears the divider, the castle transports the ball, all six cups score.
golf.running=true;golf.awaitingStart=false;golf.ball={x:236,y:372,vx:0,vy:-350};golf.rolling=true;
api.update('golf',.25);assert(golf.ball.y<305&&golf.air>0);
[[242,146],[336,152],[359,503],[234,143],[330,159]].forEach(function(cup){
 if(golf.hole===3){golf.ball={x:110,y:335,vx:0,vy:-30};golf.rolling=true;api.update('golf',.01);assert(golf.portalLock&&golf.ball.x>310);}
 golf.ball={x:cup[0],y:cup[1],vx:0,vy:0};golf.rolling=true;api.update('golf',.01);
});
assert.equal(golf.hole,7);

// Depth limits the size and slows the fish; at equal size, deeper is worth more.
var school=start('grab').treasures.filter(function(t){return t.type==='fish';});
var rank=['S','M','L','XL'];
function largest(f){return Math.max.apply(null,f.sizes.map(function(k){return rank.indexOf(k);}));}
assert.equal(school.length,6);
school.slice(1).forEach(function(f,i){
 var above=school[i];
 assert(f.depth>above.depth&&f.points>above.points&&f.glide<above.glide&&largest(f)>=largest(above));
});
assert.equal(largest(school[0]),0,'Only small fish at the top');
assert.equal(largest(school[5]),3,'Giants live at the bottom');
assert(school[5].sizes.indexOf('S')>=0&&school[5].kind==='XL'&&school[5].value===300);
// A caught fish waits outside the picture and swims in from the side.
var pond=start('grab'),back=pond.treasures[5];
pond.cargo=back;back.readyAt=Infinity;pond.phase='in';pond.length=24;api.update('grab',.001);
assert(back.x+22*back.size<0||back.x-22*back.size>480,'Respawns outside the picture');
var outside=back.x,heading=back.facing;pond.elapsed=back.readyAt-.5;api.update('grab',.1);
assert.equal(back.x,outside,'Waits there until it is due');
for(var i=0;i<80;i++){pond.sharkAt=1e9;api.update('grab',.1);}
assert(back.facing===heading&&back.x>0&&back.x<480,'Has swum into the picture');
var grab=start('grab'),fish=grab.treasures[0],oldX=fish.x;
api.update('grab',.1);assert.notEqual(fish.x,oldX);
for(var i=0;i<6;i++){grab.phase='in';grab.length=24;api.update('grab',.02);}
assert.equal(grab.attempts,0);assert(grab.running);
function deliver(type,score){
 grab.cargo={type:type,home:200};grab.phase='in';grab.length=24;
 api.update('grab',.02);assert.equal(grab.score,score);
}
deliver('boot',-500);deliver('can',-1000);
var big=grab.treasures[5];
grab.cargo=grab.treasures[0];grab.phase='in';grab.length=24;api.update('grab',.02);assert.equal(grab.score,-990);
grab.cargo=big;grab.phase='in';grab.length=24;api.update('grab',.02);assert.equal(grab.score,-690);
assert(big.kind==='M'&&big.value===120&&big.size<2,'A caught fish returns in its next size');
grab.score=-20;grab.streak=0;
grab.treasures=[];grab.crab.x=240+174*Math.sin((grab.elapsed+.001)*.468);
var dx=grab.crab.x-240,dy=grab.crab.y-26-89;grab.angle=Math.atan2(dx,dy);
grab.length=Math.hypot(dx,dy);grab.phase='out';api.update('grab',.001);
assert.equal(grab.cargo.type,'crown');assert(grab.crab.readyAt>grab.elapsed);
grab.length=24;api.update('grab',.01);assert.equal(grab.score,180);

// Streak, shark, golden fish and final swarm.
function reel(g,cargo){g.cargo=cargo;g.phase='in';g.length=24;api.update('grab',.001);}
var run=start('grab');
for(var i=0;i<5;i++)reel(run,{type:'pearl',home:200});
assert.equal(run.score,30+30+60+60+90,'Streak doubles from the third catch, triples from the fifth');
reel(run,{type:'can',home:200});assert(run.streak===0&&run.score===-230,'Rubbish ends the streak and is not multiplied');
run.streak=3;reel(run,null);assert.equal(run.streak,0,'A miss ends the streak');
run.streak=3;run.shark={x:240,y:300,dir:1,warn:0};run.cargo={type:'chest',home:200};run.angle=0;run.phase='in';run.length=210;
api.update('grab',.001);assert(run.cargo===null&&run.streak===0&&run.score===-230,'Shark takes the catch');
run.shark={x:240,y:300,dir:1,warn:1};run.cargo={type:'chest',home:200};run.phase='in';run.length=210;
api.update('grab',.001);assert(run.cargo,'A shark that is only announced does not bite');
run=start('grab');run.elapsed=18;api.update('grab',.001);assert(run.gold&&run.gold.label==='+10s');
reel(run,run.gold);assert(run.bonusMs===10000&&run.score===50,'Golden fish adds time');
run.bonusMs=30000;reel(run,{type:'fish',gold:true,value:50,weight:230,size:1.2});assert.equal(run.bonusMs,30000,'Extra time is capped');
run=start('grab');run.elapsed=149;api.update('grab',.001);assert(!run.swarm);
var before=run.treasures.length;run.elapsed=150;api.update('grab',.001);
assert(run.swarm&&run.treasures.length===before+7);
reel(run,{type:'chest',home:200});assert.equal(run.score,200,'Swarm doubles points');
api.draw('grab');run.shark={x:100,y:300,dir:1,warn:0};api.draw('grab');

// An extension ends the swarm and schedules it again near the new end.
var longer=start('grab');longer.elapsed=150;api.update('grab',.001);assert(longer.swarm);
longer.bonusMs=10000;longer.elapsed=190;api.definitions.grab.extend(longer,180);
assert(!longer.swarm&&longer.treasures.length===15);
api.update('grab',.001);assert(!longer.swarm);longer.elapsed=340;api.update('grab',.001);assert(longer.swarm);

var pin=start('pinball');assert(pin.ball.y<1350);var initialCamera=pin.camera;
api.update('pinball',1);assert(pin.ball.y<710&&pin.camera<initialCamera-250&&!pin.ride);
[[106,1350],[96,824],[104,402]].forEach(function(deck){
 ['left','right'].forEach(function(side){
  var g=start('pinball');g.ride=null;
  g.ball={x:side==='left'?deck[0]+60:480-deck[0]-60,y:deck[1],vx:0,vy:240};
  api.action('pinball',side,true);api.update('pinball',.06);
  assert(g.ball.vy<-700,side+' shoots from deck '+deck[1]);
 });
});
pin=start('pinball');pin.ride=null;pin.ball={x:105,y:1016,vx:0,vy:400};api.update('pinball',.02);
assert(pin.lamps[0]);assert.equal(pin.score,20);
[[371,924,140],[104,487,160],[232,170,250]].forEach(function(route){
 pin.ride=null;pin.lamps.fill(true);pin.ball={x:route[0],y:route[1]+1,vx:0,vy:-150};
 var score=pin.score;api.update('pinball',.01);assert(pin.ride);assert.equal(pin.score,score+route[2]);
 api.update('pinball',1.27);assert(!pin.ride);
});
pin.ball.y=1490;pin.safeUntil=0;api.update('pinball',.02);
assert.equal(pin.attempts,1);assert(pin.ball.y<1350&&pin.ride);
pin=start('pinball');pin.viewHeight=300;api.resize('pinball',640);
assert(pin.camera>=-120&&pin.camera<=pin.table.height-300,'Rotating the device keeps the camera on the table');
// Holding a flipper cradles the ball; releasing and pressing again shoots it.
pin=start('pinball');pin.ride=null;pin.safeUntil=0;pin.ball={x:240,y:700,vx:0,vy:0};
api.action('pinball','left',true);api.update('pinball',.2);pin.ride=null;pin.ball={x:160,y:1300,vx:0,vy:100};
for(var f=0;f<240;f++)api.update('pinball',1/60);
assert.equal(pin.lift.left,1,'Held flipper stays up');
assert(Math.hypot(pin.ball.vx,pin.ball.vy)<60&&pin.ball.y<1350,'Ball rests on the held flipper');
api.action('pinball','left',false);
for(var f=0;f<12;f++)api.update('pinball',1/60);
assert(pin.lift.left<.01,'Released flipper drops');
api.action('pinball','left',true);api.update('pinball',.08);
assert(pin.ball.vy<-600,'Second press shoots the cradled ball');
// A very short tap still completes the stroke.
pin=start('pinball');api.action('pinball','right',true);api.action('pinball','right',false);api.update('pinball',.06);
assert.equal(pin.lift.right,1);
// Jahrmarkt: can rounds, raffle booth, centred camera.
var fair=games.pinball={kind:'pinball',tableId:'fair',active:true,running:true,attempts:0,score:0,elapsed:0,viewHeight:960,canvas:{width:480,height:640},ctx:ctx()};
api.definitions.pinball.init(fair);
assert.equal(fair.table.name,'Jahrmarkt');assert.equal(fair.coins.length,0);
// Tilted view: a tall screen shows the whole table including the back wall, centred and without scrolling.
assert(fair.camera<-100&&fair.camera>-400,'Whole table in view');
function throwAt(x,y,vy){fair.ride=null;fair.hold=null;fair.ball={x:x,y:y,vx:0,vy:vy};api.update('pinball',.02);}
for(var round=1;round<=3;round++){
 [150,240,330].forEach(function(x){throwAt(x,382,300);});
 assert.equal(fair.banks,round%3);
 fair.elapsed=fair.canAt;throwAt(240,600,0);assert(fair.cans.every(Boolean),'Cans stand up again');
}
assert(fair.score>=1000+2*200+9*50);
assert.equal(fair.teddies,1);assert(fair.cheer>fair.elapsed,'Main prize is celebrated');api.draw('pinball');
fair.wheel=8;var before=fair.score;throwAt(84,330,0);
assert(fair.hold&&fair.score>=before+200&&fair.wheel===0,'Full wheel pays a raffle prize');
api.update('pinball',.9);assert(!fair.hold,'Booth ejects the ball');
api.draw('pinball');
function startTable(id){var g=games.pinball={kind:'pinball',tableId:id,active:true,running:true,attempts:0,score:0,elapsed:0,viewHeight:640,canvas:{width:480,height:640},ctx:ctx()};api.definitions.pinball.init(g);return g;}
function place(g,x,y,vx,vy){g.ride=null;g.hold=null;g.ball={x:x,y:y,vx:vx,vy:vy};api.update('pinball',.01);}
// Uhrturm: alternating stairs count double, twelve starts the ghost hour, the bell pays.
var tower=startTable('clock');
function stair(x){place(tower,x,1001,0,-150);assert(tower.ride,'Stair entrance catches the ball');tower.ride=null;}
stair(150);assert.equal(tower.hour,2);stair(330);assert.equal(tower.hour,5);
tower.elapsed+=9;stair(150);assert.equal(tower.hour,7,'Alternating too late counts only two');
for(var n=0;n<2;n++)stair(n%2?150:330);
assert.equal(tower.hour,12);assert(tower.ghostUntil>tower.elapsed);
var before=tower.score;place(tower,240,145,0,-300);assert.equal(tower.score,before+1000,'Bell jackpot in the ghost hour');
before=tower.score;stair(150);assert.equal(tower.score,before+300,'Stairs count triple');
tower.elapsed+=31;place(tower,240,600,0,0);assert.equal(tower.hour,0,'Ghost hour ends and the clock restarts');api.draw('pinball');
// The single side flipper only reacts to the right key.
tower.ride=null;api.action('pinball','right',true);api.update('pinball',.06);assert.equal(tower.lift.right,1);api.draw('pinball');
// Tiefsee: letters open the shell; a closed shell bounces, an open one pays once.
var deep=startTable('deep');
place(deep,240,125,0,200);assert(!deep.hold&&deep.pearls===0,'Closed shell only bounces');
[[105,260],[372,405],[240,420],[140,705],[350,740]].forEach(function(p){place(deep,p[0],p[1],0,0);});
assert(deep.letters.every(Boolean));
place(deep,240,170,0,0);assert(deep.hold&&deep.pearls===1&&deep.letters.every(function(v){return !v;}));
api.update('pinball',1.1);assert(!deep.hold);
place(deep,70,700,0,0);api.update('pinball',.1);assert(deep.ball.vy<-30,'Current lifts the ball');api.draw('pinball');
// Orbit: every third hyperspace jump (Mars, Saturn, Neptun) pays the galaxy jackpot.
var orbit=startTable('orbit');
for(var jump=1;jump<=3;jump++){
 orbit.lamps.fill(true);var old=orbit.score;place(orbit,232,171,0,-150);
 assert(orbit.ride&&orbit.lamps.every(function(v){return !v;}));
 assert.equal(orbit.score,old+(jump===3?1250:250));assert.equal(orbit.planets,jump%3);orbit.ride=null;
}
api.draw('pinball');
// Jahrmarkt: lanes raise the rescue post, coasters fill the wheel.
var ride=startTable('fair');
[170,240,310].forEach(function(x){place(ride,x,130,0,0);});
assert(ride.postUntil>ride.elapsed&&ride.boost===2);
place(ride,240,1165,0,300);assert(ride.ball.vy<0,'Raised post saves a centre drain');
place(ride,335,901,0,-150);assert(!ride.ride,'Without a flipper press the fair coaster stays closed');
ride.played=true;place(ride,335,901,0,-150);assert(ride.ride&&ride.wheel===2,'Coaster fills two wheel lamps');
api.draw('pinball');
// Ramps give the player a chance: without any input the ball arrives at a flipper.
[['fair',0,650,'right'],['fair',1,650,'left'],['clock',0,402,'left'],['clock',1,402,'right']].forEach(function(spec){
 var g=startTable(spec[0]),deck=spec[2],reached=false;g.ride={index:spec[1],t:0};
 while(g.ride)api.update('pinball',1/120);
 for(var f=0;f<240&&!reached;f++){
  api.update('pinball',1/120);assert(!g.ride,'No ramp-to-ramp loop');
  var x=spec[3]==='left'?g.ball.x:480-g.ball.x;reached=g.ball.y>deck-30&&g.ball.y<deck+50&&x<240;
 }
 assert(reached,spec[0]+' ramp '+spec[1]+' feeds the '+spec[3]+' flipper');
});
// Flipper aim: pivot contact goes to the own side, tip contact across, mirrored left and right.
[['left',1],['right',-1]].forEach(function(spec){
 var angles=[.08,.4,.9].map(function(t){
  var g=startTable('orbit'),d=g.table.flippers[0],a=.37,x=d.x+Math.cos(a)*d.len*t,y=d.y+Math.sin(a)*d.len*t;
  // ball resting just above the paddle at fraction t, then flip
  x+=Math.sin(a)*17;y-=Math.cos(a)*17;
  g.ride=null;g.ball={x:spec[0]==='left'?x:480-x,y:y,vx:0,vy:0};
  api.action('pinball',spec[0],true);
  for(var f=0;f<30&&g.ball.vy>-600;f++)api.update('pinball',1/120);
  assert(g.ball.vy<-600,'Flipper shoots at '+t);
  return Math.atan2(g.ball.vx*spec[1],-g.ball.vy)*180/Math.PI;
 });
 assert(angles[0]<-5&&angles[2]>10&&angles[0]<angles[1]&&angles[1]<angles[2],spec[0]+' aim '+angles.map(Math.round));
 console.log('Flipper '+spec[0]+': Schusswinkel Drehpunkt/Mitte/Spitze '+angles.map(Math.round).join(' / ')+' Grad (+ = quer)');
});
console.log('OK: six golf courses, jump and castle tunnel; timed fishing, signed catches and treasure crab; launch, scrolling, three flipper pairs, tube, orbit and hyperlane.');

var merge=start('merge');
function advanceFrames(kind,n){for(var frame=0;frame<n;frame++)api.update(kind,1/60);}
api.action('merge','fire',true);
api.action('merge','fire',true);
assert.equal(merge.balls.length,1,'Rapid taps cannot overlap drops');
advanceFrames('merge',75);
api.action('merge','fire',true);
advanceFrames('merge',75);
assert.equal(merge.largest,4);
assert.equal(merge.score,4);
assert.equal(merge.balls.length,1);
merge.current=4;
api.action('merge','fire',true);
advanceFrames('merge',100);
assert.equal(merge.largest,8);
assert.equal(merge.score,12);
assert(merge.active,'Passing through the rim is safe');
api.draw('merge');

var harbor=start('harbor');
api.action('harbor','fire',true);
assert.equal(harbor.lines,1);
assert.equal(harbor.score,13);
assert.equal(harbor.load,1);
assert.equal(harbor.tray.filter(Boolean).length,2);
harbor.row=0;harbor.col=0;
api.action('harbor','rotate',true);
api.action('harbor','fire',true);
var prior=harbor.score;
harbor.row=0;harbor.col=1;
api.action('harbor','fire',true);
assert.equal(harbor.score,prior,'Overlap cannot consume cargo');
harbor.row=4;
api.action('harbor','fire',true);
assert.equal(harbor.load,2);
assert.equal(harbor.tray.filter(Boolean).length,3);
harbor.board=Array(64).fill(0);
for(var edge=1;edge<8;edge++){harbor.board[edge]=1;harbor.board[edge*8]=1;}
harbor.row=0;harbor.col=0;
harbor.tray[0].cells=[[0,0]];
prior=harbor.score;
api.action('harbor','fire',true);
assert.equal(harbor.score-prior,41);
assert.equal(harbor.board.filter(Boolean).length,0,'Crossing lines clear together');
api.draw('harbor');
console.log('Kugel-Merge: opening pair, gravity, drop cooldown and doubling. Blockhafen: rotation, opening line, invalid placement, refill and crossing lines OK.');

// A host with three attempts keeps world and score for three attempts in the two newer games.
var full=start('merge');full.score=64;full.overflow=1.49;full.balls=[{x:100,y:185,r:19,value:2,vx:0,vy:0,born:-5},{x:100,y:574,r:19,value:4,vx:0,vy:0,born:-5}];
full.elapsed=5;api.update('merge',1/60);assert.equal(full.attempts,1);assert.equal(full.score,64);assert.equal(full.overflow,0);assert.equal(full.balls.length,1);
var port=start('harbor');port.board=Array(64).fill(0).map(function(v,n){return (n%8+Math.floor(n/8))%2?1:0;});port.board[0]=0;
port.tray=[{cells:[[0,0]],color:1},{cells:[[0,0],[1,0],[2,0],[3,0]],color:1},null];port.row=0;port.col=0;port.score=7;
api.action('harbor','fire',true);assert.equal(port.attempts,1);assert.equal(port.score,8);assert.equal(port.board.slice(0,32).filter(Boolean).length,0);assert(port.board.slice(32).some(Boolean));
console.log('OK: Kugel-Merge and Blockhafen retries keep score and free space.');
// Mini-Golf: the cup catches a ball within 20 units up to speed 400, and the two hard courses
// start aimed along a route whose white dots disappear once the ball is past the last route point.
(function(){
 var g=start('golf'),def=api.definitions.golf,arcs=0;
 g.ctx=new Proxy({},{get:function(o,k){return k==='createLinearGradient'||k==='createRadialGradient'?function(){return {addColorStop:function(){}};}:k==='arc'?function(){arcs++;}:o[k]||function(){};},set:function(){return true;}});
 assert(g.power>380&&g.power<720,'Muehlenhof starts with a bank-shot power');
 assert(Math.abs(g.aim-Math.atan2(355-520,75-205))<1e-9,'and aims at the bank point, not the cup');
 api.draw('golf');var withGuide=arcs;arcs=0;
 g.ball={x:200,y:230,vx:0,vy:0};api.draw('golf');
 assert(withGuide>arcs+8,'route dots are drawn from the tee and gone beyond the last route point');
 g.ball={x:345+17,y:150,vx:-380,vy:0};g.rolling=true;g.strokes=1;api.update('golf',1/600);
 assert.equal(g.hole,2,'forgiving cup: 17 units away at speed 380 drops in');
 g.ball={x:345+22,y:150,vx:0,vy:0};g.rolling=true;g.strokes=1;api.update('golf',1/600);
 assert.equal(g.hole,2,'22 units away does not');
 [[242,146],[336,152]].forEach(function(cup){g.ball={x:cup[0],y:cup[1],vx:0,vy:0};g.rolling=true;g.strokes=1;api.update('golf',1/600);});
 assert.equal(g.hole,4);assert(g.power>300&&g.power<500,'Steilkurve start power');
 assert(Math.abs(g.aim-Math.atan2(160-521,85-110))<1e-9);
})();
console.log('OK: Mini-Golf cup capture and route guide on Muehlenhof and Steilkurve.');
