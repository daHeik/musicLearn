/* Arcade records and Top-5 lists: the stored names and formats. Edit in arcade-core.
   These names are in users' browser storage. Never rename one. */
(function(global){
  'use strict';
  var RECORDS={dino:'bestDinoScore',flappy:'bestFlappyScore',tower:'bestTowerScore',gravity:'bestGravityScore',brick:'bestBrickScore',snake:'bestSnakeScore',snow:'bestSnowScore',runner:'bestRunnerScore',doodle:'bestDoodleScore',tiles:'bestTilesScore',maze:'bestMazeScore',asteroid:'bestAsteroidScore',golf:'bestGolfScore',grab:'bestGrabScore',pinball:'bestPinballScore',merge:'bestMergeScore',harbor:'bestHarborScore',frog:'bestFrogScore',chicken:'bestChickenScore',kiosk:'bestKioskScore'};
  // Each pinball table keeps its own record and Top 5; Orbit-Express uses the original fields.
  var PIN_SUFFIX={fair:'Fair',clock:'Clock',deep:'Deep'};
  // Top 5 for every game. Frog Punch and Chicken Shooter keep their own lists and sync events.
  var LEADER_KINDS=['dino','flappy','tower','gravity','brick','snake','snow','runner','doodle','tiles','maze','asteroid','golf','grab','pinball','merge','harbor','kiosk'];
  var BOARDS={pinballFairLeaderboard:'pinball',pinballClockLeaderboard:'pinball',pinballDeepLeaderboard:'pinball'};
  LEADER_KINDS.forEach(function(kind){BOARDS[kind+'Leaderboard']=kind;});
  function pinSuffix(kind,tableId){return kind==='pinball'&&PIN_SUFFIX[tableId]||'';}
  function recordKey(kind,tableId){var s=pinSuffix(kind,tableId);return s?'bestPinball'+s+'Score':RECORDS[kind];}
  function leaderKey(kind,tableId){return kind+pinSuffix(kind,tableId)+'Leaderboard';}
  function pinTable(id){return PIN_SUFFIX[id]?id:'orbit';}
  function wonDay(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:'';}
  // Badges in the game list. After a visible change raise rev by one; fresh marks a game that is new.
  // Each profile stores the rev it last played, so the badge disappears with the first paid game.
  var NEWS={dino:{rev:1},flappy:{rev:1},tower:{rev:1},gravity:{rev:1},brick:{rev:1},snake:{rev:1},doodle:{rev:1},maze:{rev:1},asteroid:{rev:1},grab:{rev:1},pinball:{rev:1},kiosk:{rev:3,fresh:true}};
  function seenKey(kind){return 'seen'+kind.charAt(0).toUpperCase()+kind.slice(1);}
  var SEEN_KEYS=Object.keys(RECORDS).map(seenKey);
  function badge(reward,kind){
    var news=NEWS[kind],seen=reward[seenKey(kind)]||0;if(!news||seen>=news.rev)return '';
    return news.fresh&&!seen&&!reward[RECORDS[kind]]?'NEU':'UPDATE';
  }
  // Valid entries only, best five first. maxScore is optional.
  function topFive(input,kind,maxScore){
    var seen={},pattern=new RegExp('^'+kind+'-[a-z0-9-]{1,64}$'),max=maxScore===undefined?Infinity:maxScore;
    return (Array.isArray(input)?input:[]).filter(function(e){
      if(!e||!Number.isSafeInteger(e.score)||e.score<0||e.score>max||!Number.isFinite(e.at)||e.at<0||e.at>8640000000000000||typeof e.id!=='string'||!pattern.test(e.id)||seen[e.id])return false;
      seen[e.id]=true;return true;
    }).map(function(e,i){return {id:e.id,at:e.at,score:e.score,order:i};}).sort(function(a,b){return b.score-a.score||b.at-a.at||a.order-b.order;}).slice(0,5).map(function(e){return {id:e.id,at:e.at,score:e.score};});
  }
  // The game fields of a new profile's reward object. Credits stay with the app.
  function rewardDefaults(){
    var reward={};
    ['dino','flappy','tower','gravity','brick','snake','snow','runner','doodle','tiles','maze','asteroid','golf','grab','pinball','merge','harbor','kiosk'].forEach(function(kind){reward[RECORDS[kind]]=0;});
    Object.keys(BOARDS).forEach(function(key){reward[key]=[];});reward.pinballTable='orbit';
    ['fair','clock','deep'].forEach(function(table){reward[recordKey('pinball',table)]=0;});
    SEEN_KEYS.forEach(function(key){reward[key]=0;});
    reward.kioskWonDay=''; // day of the last credit prize, one per day
    reward.bestFrogScore=0;reward.frogLeaderboard=[];reward.bestChickenScore=0;reward.chickenLeaderboard=[];
    return reward;
  }
  var api={RECORDS:RECORDS,BOARDS:BOARDS,LEADER_KINDS:LEADER_KINDS,pinSuffix:pinSuffix,recordKey:recordKey,leaderKey:leaderKey,pinTable:pinTable,topFive:topFive,wonDay:wonDay,NEWS:NEWS,SEEN_KEYS:SEEN_KEYS,seenKey:seenKey,badge:badge,rewardDefaults:rewardDefaults};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.ArcadeRecords=api;
})(typeof window!=='undefined'?window:this);
