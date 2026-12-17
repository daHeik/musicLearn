'use strict';
// The audio context must be replaced when iOS has left it dead, and only then.
var assert=require('assert'),S=require('../sound.js');
var clock=0,made=[];
var audio=S.keeper(function(){
  var c={state:'suspended',currentTime:0,resumed:0,closed:false,
    resume:function(){c.resumed++;},close:function(){c.closed=true;c.state='closed';}};
  made.push(c);return c;
},function(){return clock;});

audio.touch();assert.strictEqual(made.length,0,'a tap alone creates nothing');
var a=audio.get();assert.strictEqual(a.resumed,1);
a.state='running';a.currentTime=1;clock=1000;
assert.strictEqual(audio.get(),a);
a.currentTime=2;clock=2000;assert.strictEqual(audio.get(),a,'a running clock is healthy');
clock=2100;assert.strictEqual(audio.get(),a,'two sounds right after each other');

// Running, but the clock stands still.
clock=3000;var b=audio.get();assert.notStrictEqual(b,a);assert.ok(a.closed);

// Never starts, although resumed.
clock=3100;assert.strictEqual(audio.get(),b,'it gets a moment');
clock=3500;var c=audio.get();assert.notStrictEqual(c,b);

// Back from the background.
c.state='running';c.currentTime=1;audio.get();audio.leave();
var d=audio.get();assert.notStrictEqual(d,c);

// Interrupted by a call or Siri.
d.state='interrupted';assert.notStrictEqual(audio.get(),d);
console.log('sound ok');
