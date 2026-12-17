(function(global){
  'use strict';
  function copy(value){return JSON.parse(JSON.stringify(value));}
  function replay(C,baseline,events){
    var p=copy(baseline);p.config=Object.assign(C.profile().config,p.config);p.today=null;
    var completed=new Set((p.stickers||[]).map(function(s){return s.date;}));
    for(var n=0;n<p.streak&&p.lastCompletedDate;n++)completed.add(C.addDays(p.lastCompletedDate,-n));
    events.forEach(function(wrapped){
      var e=wrapped.event||wrapped;
      if(e.type==='answer')C.result(p,e.card,e.correct,e.elapsed,e.day,e.direction,{learn:e.learn});
      else if(e.type==='miss')C.miss(p,e.day,e.learn);
      else if(e.type==='config'){
        var old=p.config.rewardEvery;Object.keys(e.changes).forEach(function(k){if(Object.prototype.hasOwnProperty.call(p.config,k))p.config[k]=copy(e.changes[k]);});
        if(old!==p.config.rewardEvery)p.reward.totalEarned=C.earnedGames(p);
      }else if(e.type==='score')p.reward[e.key]=Math.max(p.reward[e.key]||0,e.value);
      else if(e.type==='chicken-leaderboard'){p.reward.chickenLeaderboard=C.chickenTopFive((p.reward.chickenLeaderboard||[]).concat(e.entries));p.reward.bestChickenScore=p.reward.chickenLeaderboard[0].score;}
      else if(e.type==='frog-leaderboard')p.reward.frogLeaderboard=C.frogTopFive((p.reward.frogLeaderboard||[]).concat(e.entries));
      else if(e.type==='arcade-leaderboard'&&Object.prototype.hasOwnProperty.call(C.ARCADE_BOARDS,e.board))p.reward[e.board]=C.arcadeTopFive((p.reward[e.board]||[]).concat(e.entries),C.ARCADE_BOARDS[e.board]);
      else if(e.type==='spend'){p.reward.availablePlays--;p.reward.gamesPlayed++;}
      else if(e.type==='win'){if(e.day>(p.reward.kioskWonDay||''))p.reward.kioskWonDay=e.day;} // the server pays the prize into the pool
      else if(e.type==='complete'&&!completed.has(e.day)){
        completed.add(e.day);if(C.STICKERS.indexOf(e.sticker)!==-1)p.stickers.push({date:e.day,emoji:e.sticker});
      }
    });
    var days=Array.from(completed).sort(),last=days[days.length-1];
    if(last){p.lastCompletedDate=last;p.streak=0;while(completed.has(C.addDays(last,-p.streak)))p.streak++;}
    // Preserve earned badges, including historical streaks split across devices.
    var previous=null,streak=0;days.forEach(function(day){streak=previous===C.addDays(day,-1)?streak+1:1;previous=day;[3,7,14,30,60,100].forEach(function(n){if(streak>=n&&p.badges.indexOf(n)===-1)p.badges.push(n);});});
    return p;
  }
  var KEEP_EVENTS=2000;
  function create(options){
    var C=options.C,storage=options.storage,key='musiklearn_sync_v1',data={bindings:{}},snapshots={},busy={},errors={},generation=0;
    try{var saved=JSON.parse(storage.getItem(key)||'null');if(saved&&saved.bindings)data=saved;}catch(e){errors.storage='Die gespeicherte Geräteverbindung ist beschädigt. Bitte eine Sicherung exportieren.';}
    // A full storage must not interrupt answering; pending events stay in memory.
    function persist(){
      try{storage.setItem(key,JSON.stringify(data));delete errors.quota;}
      catch(e){errors.quota='Der Browser-Speicher ist voll. Exportiere eine Sicherung im Adminbereich und lass die App geöffnet, bis alles synchronisiert ist.';}
    }
    // Keep only the newest copy made before joining; each one holds all data.
    function backupRoot(){
      var prefix='musiklearn_before_sync_',name=prefix+Date.now(),old=[];
      storage.setItem(name,JSON.stringify(options.root()));
      for(var i=0;i<(storage.length||0);i++){var other=storage.key(i);if(other&&other!==name&&other.indexOf(prefix)===0)old.push(other);}
      old.forEach(function(other){storage.removeItem(other);});
    }
    function binding(id){return data.bindings[id];}
    function id(){var bytes=new Uint8Array(16);options.crypto.getRandomValues(bytes);return Array.from(bytes,function(n){return n.toString(16).padStart(2,'0');}).join('');}
    function profile(profileId){return options.root().profiles[profileId];}
    function snapshot(p){var scores={};Object.keys(p.reward).filter(function(k){return /^best.*Score$|^seen[A-Z]/.test(k);}).forEach(function(k){scores[k]=p.reward[k];});var boards={};Object.keys(C.ARCADE_BOARDS).forEach(function(k){boards[k]=p.reward[k]||[];});return copy({config:p.config,scores:scores,boards:boards,frogLeaderboard:p.reward.frogLeaderboard||[],chickenLeaderboard:p.reward.chickenLeaderboard||[]});}
    function available(b){return Math.max(0,b.wallet-b.pending.filter(function(e){return e.type==='spend';}).length);}
    function changed(profileId){if(options.changed)options.changed(profileId);}
    function apply(profileId){
      var b=binding(profileId),p=profile(profileId);if(!b||!p)return;
      if(options.deferProfile&&options.deferProfile()){b.deferred=true;p.reward.availablePlays=available(b);changed(profileId);return;}
      b.deferred=false;
      var next=replay(C,b.baseline,b.events.concat(b.pending)),today=p.today;
      next.reward.pinballTable=p.reward.pinballTable; // The table choice stays on this device.
      next.testResults=copy(p.testResults||[]); // Test texts and submitted answers remain on this device.
      // Run existing backup validation against local material; unknown record IDs
      // survive so temporarily missing material never deletes learning progress.
      var candidate=copy(options.root());candidate.profiles[profileId]=next;
      var checked=C.validateRoot(candidate).profiles[profileId];checked.today=today;checked.reward.availablePlays=available(b);
      Object.keys(checked).forEach(function(k){p[k]=checked[k];});snapshots[profileId]=snapshot(p);options.save();changed(profileId);
    }
    function push(profileId,event){
      var b=binding(profileId);if(!b)return false;
      event=copy(event);event.id=id();b.pending.push(event);persist();
      profile(profileId).reward.availablePlays=available(b);changed(profileId);return true;
    }
    function observe(){
      Object.keys(data.bindings).forEach(function(profileId){
        var b=binding(profileId),p=profile(profileId);if(!p)return;
        var before=snapshots[profileId],now=snapshot(p);if(!before){snapshots[profileId]=now;return;}
        var changes={};Object.keys(now.config).forEach(function(k){if(JSON.stringify(now.config[k])!==JSON.stringify(before.config[k]))changes[k]=now.config[k];});
        if(Object.keys(changes).length)push(profileId,{type:'config',changes:changes});
        Object.keys(now.scores).forEach(function(k){if(k!=='bestChickenScore'&&now.scores[k]>before.scores[k])push(profileId,{type:'score',key:k,value:now.scores[k]});});
        var oldFrogIds=new Set((before.frogLeaderboard||[]).map(function(e){return e.id;})),freshFrog=now.frogLeaderboard.filter(function(e){return !oldFrogIds.has(e.id);});if(freshFrog.length)push(profileId,{type:'frog-leaderboard',entries:freshFrog});
        var oldChickenIds=new Set((before.chickenLeaderboard||[]).map(function(e){return e.id;})),freshChicken=now.chickenLeaderboard.filter(function(e){return !oldChickenIds.has(e.id);});if(freshChicken.length)push(profileId,{type:'chicken-leaderboard',entries:freshChicken});
        Object.keys(now.boards).forEach(function(k){var seen=new Set(before.boards[k].map(function(e){return e.id;})),fresh=now.boards[k].filter(function(e){return !seen.has(e.id);});if(fresh.length)push(profileId,{type:'arcade-leaderboard',board:k,entries:fresh});});
        p.reward.availablePlays=available(b);snapshots[profileId]=now;
      });
    }
    async function request(path,body,token){
      var controller=options.AbortController?new options.AbortController():null;
      var timer=controller?options.setTimeout(function(){controller.abort();},12000):null;
      try{
        var response=await options.fetch('api/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:token?'Bearer '+token:''},body:JSON.stringify(body),cache:'no-store',signal:controller?controller.signal:undefined});
        var result;try{result=await response.json();}catch(error){throw new Error('Der Sync-Dienst ist unter dieser Adresse nicht verfügbar. Öffne die App über den Raspberry Pi.');}if(!response.ok){var error=new Error(result.error||'Synchronisierung fehlgeschlagen.');error.status=response.status;throw error;}return result;
      }finally{if(timer!==null)options.clearTimeout(timer);}
    }
    // A released game must not be offered while the answer is still on its way.
    function dropWallet(profileId){var b=binding(profileId);b.wallet=0;persist();profile(profileId).reward.availablePlays=available(b);changed(profileId);}
    // Old confirmed events are folded into the baseline: the browser storage is small.
    function compact(b){
      if(b.events.length<=KEEP_EVENTS+1000)return;
      var old=b.events.slice(0,-KEEP_EVENTS);b.baseline=replay(C,b.baseline,old);b.events=b.events.slice(-KEEP_EVENTS);
    }
    function known(b){var last=b.events[b.events.length-1];return last&&last.seq===b.cursor?last.event.id:undefined;}
    function receive(profileId,result){
      var b=binding(profileId);if(!b)return;
      // Polling usually brings nothing new: do not replay and store the whole history then.
      var idle=!result.baseline&&!result.events.length&&!(result.accepted||[]).length&&!b.deferred&&!errors.quota&&b.wallet===result.wallet&&b.pool===result.pool&&JSON.stringify(b.devices)===JSON.stringify(result.devices);
      if(idle){b.lastSync=new Date().toISOString();delete errors[profileId];return;}
      if(result.baseline)b.baseline=result.baseline;
      if(result.restart){
        // The server database was restored from a backup: hand back what it has lost.
        var there=new Set(result.events.map(function(w){return w.event.id;})),waiting=new Set(b.pending.map(function(e){return e.id;}));
        b.pending=b.events.map(function(w){return w.event;}).filter(function(e){return !there.has(e.id)&&!waiting.has(e.id);}).concat(b.pending);
        b.events=[];
      }
      var ids=new Set(b.events.map(function(w){return w.event.id;}));result.events.forEach(function(w){if(!ids.has(w.event.id)){b.events.push(w);ids.add(w.event.id);}});
      var accepted=new Set(result.accepted||[]);b.pending=b.pending.filter(function(e){return !accepted.has(e.id);});
      b.cursor=result.cursor;b.wallet=result.wallet;b.pool=result.pool;b.devices=result.devices;b.deviceId=result.deviceId;b.lastSync=new Date().toISOString();
      compact(b);persist();delete errors[profileId];apply(profileId);
    }
    async function flush(profileId,release){
      var b=binding(profileId);if(!b)return;
      if(busy[profileId]){await busy[profileId];if(release)return flush(profileId,release);return;}
      var mine=generation;
      busy[profileId]=(async function(){
        try{
          observe();do{
            var batch=b.pending.slice(0,200),final=b.pending.length<=200;
            if(release&&final)dropWallet(profileId);
            var result=await request('sync',{since:b.cursor,known:known(b),events:batch,reserve:b.reserve,release:!!release&&final},b.token);
            if(mine!==generation||binding(profileId)!==b)return;
            receive(profileId,result);
          }while(b.pending.length);
        }catch(e){if(e.status===401){b.wallet=0;persist();profile(profileId).reward.availablePlays=0;options.save();}errors[profileId]=e.status===401?e.message:e.status===400?e.message:'Offline · Änderungen bleiben auf diesem Gerät gespeichert.';changed(profileId);throw e;}
        finally{delete busy[profileId];changed(profileId);}
      })();return busy[profileId];
    }
    async function connect(profileId,code,name){
      if(binding(profileId))throw new Error('Dieses Profil ist bereits verbunden.');
      var p=copy(profile(profileId));p.today=null;delete p.testResults;
      backupRoot();
      var result=await request(code?'join':'create',code?{code:code,name:name}:{profile:p,name:name});
      data.bindings[profileId]={token:result.token,baseline:result.baseline,events:[],pending:[],cursor:0,wallet:0,pool:0,reserve:true,devices:[]};
      receive(profileId,result);return result;
    }
    async function pair(profileId){await flush(profileId);return request('pair',{},binding(profileId).token);}
    async function reserve(profileId,value){var b=binding(profileId);if(!b)return;b.reserve=value;persist();if(!value)dropWallet(profileId);await flush(profileId,!value);}
    async function disconnect(profileId){
      var b=binding(profileId);if(!b)return;
      try{await flush(profileId,true);await request('revoke',{},b.token);}catch(error){if(error.status!==401)throw error;backupRoot();}
      // An unlinked copy keeps learning progress, but not shared unspent credits.
      generation++;delete data.bindings[profileId];delete snapshots[profileId];delete errors[profileId];persist();profile(profileId).reward.availablePlays=0;options.save();changed(profileId);
    }
    async function revoke(profileId,deviceId){await flush(profileId);await request('revoke',{deviceId:deviceId},binding(profileId).token);await flush(profileId);}
    function status(profileId){var b=binding(profileId);return {connected:!!b,pending:b?b.pending.length:0,error:errors.quota||errors[profileId]||errors.storage||'',busy:!!busy[profileId],wallet:b?available(b):0,pool:b?b.pool:0,devices:b?b.devices:[],deviceId:b?b.deviceId:null,reserve:b?b.reserve:false,lastSync:b?b.lastSync:null};}
    Object.keys(data.bindings).forEach(function(profileId){try{apply(profileId);}catch(e){errors[profileId]='Lokaler Abgleich fehlgeschlagen: '+e.message;}});
    return {refresh:function(profileId){if(binding(profileId)&&binding(profileId).deferred)apply(profileId);},connected:function(profileId){return !!binding(profileId);},push:push,observe:observe,flush:flush,connect:connect,pair:pair,reserve:reserve,disconnect:disconnect,revoke:revoke,status:status};
  }
  var api={replay:replay,create:create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.SachSync=api;
})(typeof window!=='undefined'?window:this);
