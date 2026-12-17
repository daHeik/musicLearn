'use strict';
// Run with: node tests/trainer.test.js
var assert = require('node:assert/strict');
var CT = require('../content.js');
var C = require('../trainer.js');
var DAY = '2026-12-13';

// Spelling: words must be exact, near misses are marked letter by letter.
var word = CT.byId['grund-def-puls'];
var graded = C.grade(word, ['Grundschlak'], true);
assert.equal(graded.correct, false);
assert(graded.rows[0].diff, 'near miss is compared');
assert(C.grade(word, ['grundschlag'], true).rows[0].diff.actual.some(function (part) { return part.mark === 'case'; }));
assert.equal(C.grade(word, ['grundschlag'], false).correct, true, 'case can be relaxed');
assert.equal(C.grade(word, ['Metrum'], true).correct, true);
// A different answer is not shown as a spelling mistake; single letters are never compared.
assert.equal(C.grade(word, ['Rhythmus'], true).rows[0].diff, undefined);
assert.equal(C.grade(CT.byId['lesen-name-c1'], ['d'], true).rows[0].diff, undefined);
// Note letters count in upper and lower case, with or without the octave mark.
["c", "C", "c'", "c\u00b4", "c1"].forEach(function (v) { assert.equal(C.grade(CT.byId['lesen-name-c1'], [v], true).correct, true, v); });
// The spellings on the exercise sheet are corrected, not accepted.
assert.equal(C.grade(CT.byId['dynamik-cresc-name'], ['crescende'], true).correct, false);
assert.equal(C.grade(CT.byId['dynamik-decresc-name'], ['decrescendo'], true).correct, true);
// Dynamic signs must not be mixed up.
assert.equal(C.grade(CT.byId['dynamik-zeichen-pp'], ['p'], true).correct, false);

// Order questions check the position.
var order = CT.byId['dynamik-reihe'];
var right = order.answers.map(function (g) { return g[0]; });
assert.equal(C.grade(order, right, true).correct, true);
assert.equal(C.grade(order, right.slice().reverse(), true).correct, false);

// Filling bars: exactly full, whatever notes are used.
var fill = CT.byId['takte-fuellen-f1'];
assert.equal(C.grade(fill, ['h'], true).correct, true);
assert.equal(C.grade(fill, ['q', 'e', 'e'], true).correct, true);
assert.equal(C.grade(fill, ['q'], true).correct, false);
assert.equal(C.grade(fill, ['w'], true).correct, false);

// Playing and rhythm dictation: order matters.
assert.equal(C.grade(CT.byId['klavier-lied-entchen'], [-2, -1, 0, 1, 2, 2], true).correct, true);
assert.equal(C.grade(CT.byId['klavier-lied-entchen'], [-2, -1, 0, 1, 2], true).correct, false);
assert.equal(C.grade(CT.byId['hoeren-rhythmus-a'], ['q', 'q', 'h'], true).correct, true);
assert.equal(C.grade(CT.byId['hoeren-rhythmus-a'], ['h', 'q', 'q'], true).correct, false, 'same length, other rhythm');

// A round, rewards and the separate records per direction.
var root = C.root();
var p = root.profiles.p1;
p.config.rewardEvery = 2;
assert(C.start(p, {}, DAY));
assert.equal(p.today.queue.length, p.config.tasksPerDay);
var id = p.today.queue[0];
C.result(p, id, false, 900, DAY, 'write');
assert.equal(p.records[id].wrongCount, 1);
assert(!p.mcRecords[id]);
assert(p.today.queue.lastIndexOf(id) > 0, 'wrong answers come back');
C.result(p, id, true, 900, DAY, 'mc');
C.result(p, id, true, 900, DAY, 'write');
assert.equal(C.totalCorrect(p), 2);
assert.equal(p.reward.availablePlays, 0, 'two quick answers are not ten minutes');
assert(C.complete(p, DAY));
assert.equal(p.streak, 1);

// Writing mode only asks questions that can be written.
assert(C.pool(p, null, 'write').every(function (q) { return q.modes.indexOf('write') >= 0; }));
assert(C.pool(p, 'takte', 'mc').every(function (q) { return q.topic === 'takte'; }));

// Backups keep everything and reject foreign files.
var copy = C.validateRoot(JSON.parse(JSON.stringify(root)));
assert.equal(C.totalCorrect(copy.profiles.p1), 2);
assert.throws(function () { C.validateRoot({ app: 'vocuabulator', version: 1, profiles: {} }); });
console.log('trainer ok');

// Look-alikes of ß from the tablet keyboard count as ß, also with case checking.
['\u1E9E','\u03B2','\u03D0'].forEach(function(look){
  var T=require('../trainer.js');
  assert.equal(T.normalizeText('grö'+look+'te',true),'größte');
});
(function(){var C=require('../trainer.js'),assert=require('node:assert/strict');
// One level per card and day; the date survives reload and backup.
(function(){
  var p=C.profile();for(var i=0;i<12;i++)C.result(p,'card-a',true,1000,'2027-01-05','write');
  assert.equal(p.records['card-a'].box,1);C.result(p,'card-a',true,1000,'2027-01-06','write');assert.equal(p.records['card-a'].box,2,'the next day may rise again');
  var root=C.root();root.profiles.p1=p;assert.equal(C.validateRoot(JSON.parse(JSON.stringify(root))).profiles.p1.records['card-a'].leveledOn,'2027-01-06');
  var old=C.profile();for(i=0;i<4;i++)C.result(old,'card-a',true,1000,'2026-12-01','write');assert.equal(old.records['card-a'].box,2,'replayed older answers keep their result');
})();

// Difficult questions are asked the way they went wrong, so they can be cleared.
(function(){
  var Content=require('../content.js'),q=Content.QUESTIONS.find(function(x){return x.modes.indexOf('mc')!==-1&&x.modes.indexOf('write')!==-1;});
  ['mc','write'].forEach(function(direction){
    var p=C.profile();C.result(p,q.id,false,1000,'2027-01-05',direction);C.result(p,q.id,false,1000,'2027-01-05',direction);
    assert(C.start(p,{mistakes:true,mode:'mixed'},'2027-01-05'));assert.equal(p.today.directions[q.id],direction);
    for(var i=0;i<3;i++)C.result(p,q.id,true,1000,'2027-01-06',direction,{skipRound:true});assert.equal(C.start(p,{mistakes:true,mode:'mixed'},'2027-01-06'),false);
  });
  assert.equal(C.normalizeText('2962m'),C.normalizeText('2962 m'));assert.equal(C.normalizeText('1 214 km²'),C.normalizeText('1 214km²'));assert.equal(C.normalizeText('A8'),'a8');assert.equal(C.normalizeText('3 Löwen'),'3 löwen');assert.equal(C.normalizeText('1803m.'),'1803 m');
})();
})();

// Ten minutes of learning buy one game; quick wrong taps and idling do not help.
(function(){
  var C=require('../trainer.js'),assert=require('node:assert/strict'),p=C.profile();
  assert.equal(p.config.rewardEvery,10);
  assert.equal(C.learnSeconds(false,2000),0,'guessing counts nothing');
  assert.equal(C.learnSeconds(true,3600000),20,'leaving it open is capped');
  assert.equal(C.learnSeconds(false,3600000),20);
  var q=C.profile();C.result(q,'card-a',true,90000,'2027-02-01','mc');C.study(q,'2027-02-01',7);
  assert.equal(q.history['2027-02-01'].seconds,27);assert.equal(q.reward.learnedSeconds,27);assert.equal(q.history['2027-02-01'].wrong,0);
  var saved=C.root();saved.profiles.p1=q;assert.equal(C.validateRoot(JSON.parse(JSON.stringify(saved))).profiles.p1.history['2027-02-01'].seconds,27,'kept in the backup');
  for(var i=0;i<39;i++)C.result(p,'card-a',true,15000,'2027-02-01','mc');
  assert.equal(p.reward.availablePlays,0);assert.equal(C.secondsToNextGame(p),15);
  C.result(p,'card-a',true,15000,'2027-02-01','mc');
  assert.equal(p.reward.availablePlays,1);assert.equal(p.reward.learnedSeconds,600);
  var root=C.root();root.profiles.p1=p;assert.equal(C.validateRoot(JSON.parse(JSON.stringify(root))).profiles.p1.reward.learnedSeconds,600);
  for(i=0;i<500;i++)C.result(p,'card-b',false,1000,'2027-02-01','mc');
  assert.equal(p.reward.availablePlays,1);
  console.log('reward ok');
})();

// Variations of one task are limited per round, so a narrow topic gives a shorter round.
(function(){
  var C=require('../trainer.js'),CT=require('../content.js'),assert=require('node:assert/strict');
  assert.equal(CT.QUESTIONS.filter(function(q){return /^zeile-linie-/.test(q.id);}).length,2);
  assert.equal(CT.QUESTIONS.filter(function(q){return /^zeile-raum-/.test(q.id);}).length,2);
  CT.TOPICS.forEach(function(topic){
    for(var run=0;run<20;run++){
      var p=C.profile();p.config.tasksPerDay=30;assert(C.start(p,{topic:topic.id},'2027-03-01'));
      var used={};p.today.queue.forEach(function(id){var q=CT.byId[id];used[q.prompt]=(used[q.prompt]||0)+1;assert(used[q.prompt]<=q.perRound,topic.id+' repeats '+q.prompt);});
    }
  });
  var short=C.profile();C.start(short,{topic:'woerter'},'2027-03-01');assert.equal(short.today.queue.length,4);
  console.log('round length ok');
})();

// Note and rest names are accepted in short and in any case; a different value stays wrong.
(function(){
  var C=require('../trainer.js'),CT=require('../content.js'),assert=require('node:assert/strict');
  var right=function(id,value){return C.grade(CT.byId[id],[value],true).correct;};
  ['halb','Halb','halbe','Halbe','halbe Note','Halbe Note','halbe note','HALBE NOTE','Halbenote','eine halbe','1/2',' Halbe. '].forEach(function(v){assert(right('takte-fehlt-ein-h2',v),v);});
  ['ganz','Ganze','ganze Note','Viertel','viertelnote','halbe Pause'].forEach(function(v){assert(!right('takte-fehlt-ein-h2',v),v);});
  ['Viertel','viertel Note','eine Viertelnote','1/4'].forEach(function(v){assert(right('takte-fehlt-ein-q',v),v);});
  ['achtel','Achtelnote'].forEach(function(v){assert(right('takte-fehlt-ein-e',v),v);});
  ['Ganz','ganze Pause','Ganzpause'].forEach(function(v){assert(right('pausen-name-w',v),v);});
  assert(!right('pausen-name-w','ganze Note'));
  assert.equal(C.grade(CT.byId['takte-fehlt-ein-h2'],['Viertel'],true).rows[0].solution,'halbe Note');
  console.log('short note names ok');
})();

// A wrong test answer is counted for the day but leaves the question untouched.
(function(){
  var C=require('../trainer.js'),assert=require('node:assert/strict'),p=C.profile();
  C.miss(p,'2027-02-01',9);C.miss(p,'2027-02-01',0);
  assert.deepEqual([p.history['2027-02-01'].wrong,p.history['2027-02-01'].correct,p.history['2027-02-01'].seconds],[2,0,9]);
  assert.equal(p.reward.learnedSeconds,9);assert.deepEqual(p.records,{});
  console.log('test misses ok');
})();
