'use strict';
// Run with: node tests/sync-win.test.js
// The prize of the Leckerbude travels as its own event; replay keeps the latest day.
var assert=require('assert'),S=require('../sync.js'),C=require('../trainer.js');
var base=C.profile();
var p=S.replay(C,base,[{event:{id:'1',type:'win',day:'2026-12-15'}},{event:{id:'2',type:'win',day:'2026-12-14'}}]);
assert.strictEqual(p.reward.kioskWonDay,'2026-12-15');
// Backups and old profiles: valid days survive, anything else becomes empty.
var root=C.root(),id=root.activeProfileId;
root.profiles[id].reward.kioskWonDay='2026-12-15';assert.strictEqual(C.validateRoot(JSON.parse(JSON.stringify(root))).profiles[id].reward.kioskWonDay,'2026-12-15');
root.profiles[id].reward.kioskWonDay='<b>';assert.strictEqual(C.validateRoot(JSON.parse(JSON.stringify(root))).profiles[id].reward.kioskWonDay,'');
delete root.profiles[id].reward.kioskWonDay;delete root.profiles[id].reward.kioskLeaderboard;delete root.profiles[id].reward.bestKioskScore;
var old=C.validateRoot(JSON.parse(JSON.stringify(root))).profiles[id].reward;assert.deepStrictEqual([old.kioskWonDay,old.kioskLeaderboard,old.bestKioskScore],['',[],0]);
var seen=S.replay(C,base,[{event:{id:'3',type:'score',key:'seenKiosk',value:2}}]);assert.strictEqual(seen.reward.seenKiosk,2);
// The server knows every key the apps may send.
var server=require('fs').readFileSync(require('path').join(__dirname,'../server/sync_server.py'),'utf8');
require('../arcade/records.js').SEEN_KEYS.forEach(function(k){assert(server.split('SCORE_KEYS |=')[1].split('\n')[0].indexOf("'"+k.slice(4)+"'")>0,k);});
console.log('OK: win events, backups and old profiles keep a valid prize day.');
