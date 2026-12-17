/* Music learning core. No DOM, network or external dependencies.
   Progress, rewards, stickers and avatar follow the Vocabulator core. */
(function(global){
  'use strict';
  var node=typeof module!=='undefined'&&module.exports;
  var Content=node?require('./content.js'):global.CONTENT;
  var Notes=node?require('./notes.js'):global.MusikNotes;
  var Frog=node?require('./arcade/frog-punch.js'):global.FrogPunch;
  var Chicken=node?require('./arcade/chicken-shooter.js'):global.ChickenShooter;
  var Records=node?require('./arcade/records.js'):global.ArcadeRecords;
  var ARCADE_BOARDS=Records.BOARDS;
  var INTERVALS=[1,1,2,4,7,12,20,32];
  var MODES=['mc','write','mixed'];
  var STICKERS = ['🦄','🐬','🦊','🐢','🚀','🌈','🍦','🐼','🦖','⚽','🎨','🐙','🌟','🧁','🐨','🎸','🦋','🍩','🤖','🐳','🐶','🐱','🐰','🐹','🐻','🐯','🦁','🐸','🐵','🐷','🐧','🐥','🦉','🦅','🦆','🦜','🦩','🦚','🦢','🐝','🐞','🐌','🦀','🦈','🐠','🦑','🦔','🦒','🐘','🦓','🌻','🌷','🌹','🌵','🌴','🍀','🍄','🌙','☀️','❄️','🍓','🍒','🍉','🍍','🍎','🍌','🥝','🍇','🍪','🍿','🏀','🎾','🏓','🎯','🪁','🎈','🎁','👑','💎','🏰'];
  function date(){return new Date().toLocaleDateString('sv');}
  function addDays(day,n){var d=new Date(day+'T12:00:00');d.setDate(d.getDate()+n);return d.toLocaleDateString('sv');}
  function clamp(value,min,max,fallback){var n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.floor(n))):fallback;}
  var ONE_LEVEL_FROM='2026-12-17';
  /* Learning time: what counts for the statistics and for the games. Only answered tasks count,
     each with the time from showing it to the answer, at most TASK_SECONDS. A wrong answer
     given within 3 s is guessing and counts nothing.
     config.rewardEvery is the number of minutes per game, reward.learnedSeconds the time so far. */
  var TASK_SECONDS=20;
  function learnSeconds(correct,elapsed){
    if(!correct&&elapsed<3000)return 0;
    return Math.round(Math.max(0,Math.min(elapsed,TASK_SECONDS*1000))/1000);
  }
  // Adds learning time to a day and to the reward, without touching any question.
  function study(p,day,seconds){
    var h=p.history[day]||{correct:0,wrong:0,totalResponseMs:0};h.seconds=(h.seconds||0)+seconds;p.history[day]=h;
    p.reward.learnedSeconds=(p.reward.learnedSeconds||0)+seconds;
    var delta=Math.max(0,earnedGames(p)-p.reward.totalEarned);p.reward.availablePlays+=delta;p.reward.totalEarned+=delta;
    return delta;
  }
  // A wrong or skipped answer in the test: counted for the day, the question keeps its level.
  function miss(p,day,seconds){var gained=study(p,day,seconds);p.history[day].wrong++;return gained;}
  function earnedGames(p){return Math.floor((p.reward.learnedSeconds||0)/(p.config.rewardEvery*60));}
  function secondsToNextGame(p){var every=p.config.rewardEvery*60;return every-((p.reward.learnedSeconds||0)%every);}
  function record(day){return {box:0,seen:false,dueDate:day,correctCount:0,wrongCount:0,correctStreak:0,totalResponseMs:0,attempts:0,recentResults:'',lastPracticedDate:null,correctDays:[]};}
  var AVATAR_OPTIONS={
    gender:[['neutral','Offen'],['female','Weiblich'],['male','Männlich']],
    skin:[['#f8d8bb','Hell'],['#eaba91','Pfirsich'],['#ce956b','Goldbraun'],['#a76c47','Braun'],['#75472f','Dunkelbraun'],['#493024','Sehr dunkel']],
    eyes:[['#427bb3','Blau'],['#58916a','Grün'],['#805635','Braun'],['#44424b','Dunkel'],['#939aa4','Grau']],
    hairColor:[['#513323','Braun'],['#211d25','Schwarz'],['#eac66b','Blond'],['#ae5235','Rot'],['#ece7e2','Weiß'],['#a266c4','Lila'],['#e775a6','Rosa'],['#4da6bd','Türkis']],
    hair:[['short','Kurz'],['bob','Bob'],['long','Lang bis zum Bauch'],['waves','Lange Wellen'],['shoulderCurls','Schulterlange Wellen'],['longCurls','Lange Locken'],['braids','Zwei Zöpfe'],['bun','Dutt'],['curls','Kurze Locken'],['ponytail','Pferdeschwanz'],['spiky','Stacheln'],['bald','Ohne Haare']],
    glasses:[['no','Ohne Brille'],['yes','Mit Brille']],
    top:[['tshirt','T-Shirt'],['longsleeve','Langarmshirt'],['sweater','Pullover'],['hoodie','Hoodie'],['tank','Trägertop'],['polo','Poloshirt'],['cardigan','Strickjacke'],['stripes','Ringelshirt'],['rainbow','Regenbogen-Shirt']],
    bottom:[['jeans','Jeans'],['wide','Weite Hose'],['cargo','Cargohose'],['shorts','Kurze Hose'],['sportshorts','Sportshorts'],['culottes','Hosenrock'],['skirt','Kurzer Rock'],['pleated','Faltenrock'],['longskirt','Langer Rock'],['leggings','Leggings'],['overalls','Latzhose'],['rainbow','Regenbogenhose']],
    shoes:[['white','Weiße Sneaker'],['red','Rote Sneaker'],['yellow','Gummistiefel'],['purple','Lila Schuhe']],
    outfit:[['everyday','Alltagskleidung'],['dirndl','Dirndl'],['tracht','Lederhose'],['dinosaur','Dinosaurier'],['astronaut','Astronaut'],['superhero','Superheld'],['halloween','Halloween-Hexe'],['pumpkin','Halloween-Kürbis'],['christmas','Weihnachtswichtel'],['easter','Osterhase']],
    accessory:[['star','Stern'],['bow','Schleife'],['crown','Krone'],['headphones','Kopfhörer'],['wand','Zauberstab'],['bag','Umhängetasche'],['herz','Lebkuchenherz „Bärli“']]
  };
  function avatar(input){
    input=input&&typeof input==='object'?Object.assign({},input):{};var a={};
    // ui41/42 combined garment and colour. Migrate once without changing saved outfits.
    var oldTops={blue:['tshirt','#508fe3'],coral:['tshirt','#ed7b79'],green:['sweater','#599d83'],purple:['hoodie','#9170c8']},oldTop=oldTops[input.top];
    if(Array.isArray(oldTop)){input.top=oldTop[0];if(!input.topColor)input.topColor=oldTop[1];}
    Object.keys(AVATAR_OPTIONS).forEach(function(key){if(key==='accessory')return;var values=AVATAR_OPTIONS[key].map(function(o){return o[0];});a[key]=values.indexOf(input[key])!==-1?input[key]:values[0];});
    a.eyes=typeof input.eyes==='string'&&/^#[0-9a-f]{6}$/i.test(input.eyes)?input.eyes.toLowerCase():AVATAR_OPTIONS.eyes[0][0];
    var defaultTop={stripes:'#f6e5c3',rainbow:'#e77c9c'}[a.top]||'#508fe3';
    var defaultBottom={shorts:'#5573a8',skirt:'#b96eaa',pleated:'#b96eaa',longskirt:'#b96eaa',leggings:'#514f78',rainbow:'#9a75c3'}[a.bottom]||'#4e6eaa';
    a.topColor=typeof input.topColor==='string'&&/^#[0-9a-f]{6}$/i.test(input.topColor)?input.topColor.toLowerCase():defaultTop;
    a.bottomColor=typeof input.bottomColor==='string'&&/^#[0-9a-f]{6}$/i.test(input.bottomColor)?input.bottomColor.toLowerCase():defaultBottom;
    a.accessory=AVATAR_OPTIONS.accessory.map(function(o){return o[0];}).filter(function(v){return Array.isArray(input.accessory)&&input.accessory.indexOf(v)!==-1;});return a;
  }
  function arcadeTopFive(input,kind){return Records.topFive(input,kind,10000000);}
  function profile(){return {config:{direction:'mixed',childName:'',avatar:avatar(),accentTheme:'blue',tasksPerDay:10,newFactsPerRound:5,rewardEvery:10,sound:true,topics:[],caseSensitive:true},records:{},mcRecords:{},testResults:[],history:{},stickers:[],badges:[],streak:0,lastCompletedDate:null,today:null,reward:Object.assign({learnedSeconds:0,availablePlays:0,totalEarned:0,gamesPlayed:0,gamesTrackedSince:date()},Records.rewardDefaults())};}
  function root(){return {app:'musiklearn',version:1,pin:'6969',activeProfileId:'p1',profiles:{p1:profile()},lastBackupDate:null};}

  // ---------- Spelling ----------
  function normalizeText(value,caseSensitive){
    // Keyboards also offer a capital ẞ and the Greek β, which look like ß: both count as ß.
    var text=String(value).normalize('NFC').replace(/[\u1E9E\u03B2\u03D0]/g,'\u00DF').replace(/[’‘`]/g,"'").replace(/[‐-―]/g,'-').trim().replace(/\s+/g,' ').replace(/(\d)(?=(?:[mck]?m[\u00B2\u00B3]?|ha|k?g|t|l|%|\u00B0C)(?:$|[ ,.;!?]))/gi,'$1 ').replace(/[.!?,;]+$/,''); // "2962m" counts as "2962 m"
    return caseSensitive?text:text.toLocaleLowerCase('de-DE');
  }
  // Adjectives and phrases ("größte", "im Süden") may start a sentence.
  function prepare(value,expected,caseSensitive){
    var actual=normalizeText(value,caseSensitive),target=normalizeText(expected,caseSensitive);
    if(caseSensitive&&target&&target.charAt(0)===target.charAt(0).toLocaleLowerCase('de-DE'))actual=actual.charAt(0).toLocaleLowerCase('de-DE')+actual.slice(1);
    return {actual:actual,target:target};
  }
  function matches(value,accepted,caseSensitive){
    return accepted.some(function(a){var t=prepare(value,a,caseSensitive);return !!t.actual&&t.actual===t.target;});
  }
  // Character alignment for coloured correction. It never changes grading.
  // mark: ok | case (only upper/lower case) | wrong | extra | missing
  function align(value,expected,caseSensitive){
    var t=prepare(value,expected,caseSensitive),a=Array.from(t.actual.slice(0,200)),b=Array.from(t.target);
    function low(c){return c.toLocaleLowerCase('de-DE');}
    function cost(x,y){return x===y?0:low(x)===low(y)?0.5:1;}
    var rows=[Array.from({length:b.length+1},function(_,j){return j;})],i,j;
    for(i=1;i<=a.length;i++){rows[i]=[i];for(j=1;j<=b.length;j++)rows[i][j]=Math.min(rows[i-1][j]+1,rows[i][j-1]+1,rows[i-1][j-1]+cost(a[i-1],b[j-1]));}
    var left=[],right=[];i=a.length;j=b.length;
    while(i||j){
      if(i&&j&&rows[i][j]===rows[i-1][j-1]+cost(a[i-1],b[j-1])){
        var mark=a[i-1]===b[j-1]?'ok':low(a[i-1])===low(b[j-1])?'case':'wrong';
        left.unshift({text:a[--i],mark:mark});right.unshift({text:b[--j],mark:mark});
      }else if(j&&rows[i][j]===rows[i][j-1]+1){left.unshift({text:'_',mark:'missing'});right.unshift({text:b[--j],mark:'missing'});}
      else left.unshift({text:a[--i],mark:'extra'});
    }
    return {target:expected,distance:rows[a.length][b.length],actual:left,expected:right};
  }
  function bestAlignment(value,accepted,caseSensitive){
    return accepted.map(function(a){return align(value,a,caseSensitive);}).sort(function(x,y){return x.distance-y.distance;})[0];
  }
  function spellingHint(diff){
    var marks=diff.actual.map(function(c){return c.mark;}),count=function(m){return marks.filter(function(x){return x===m;}).length;};
    var errors=count('wrong')+count('extra')+count('missing');
    if(!errors&&count('case'))return 'Achte auf die Groß- und Kleinschreibung (lila).';
    if(errors>Math.max(2,Math.floor(diff.expected.length*0.4)))return 'Das war noch nicht das Richtige.';
    if(errors===1&&count('missing'))return 'Fast! Es fehlt ein Buchstabe.';
    if(errors===1&&count('extra'))return 'Fast! Ein Buchstabe ist zu viel.';
    return 'Fast! Schau dir die farbigen Stellen an.';
  }
  function needed(q){return q.kind==='list'?(q.need||q.answers.length):q.kind==='order'?q.answers.length:1;}
  /* Grade typed or chosen values. values: one string per input field.
     Returns {correct, rows:[{value,correct,solution,diff,hint}], open:[missing names]} */
  function grade(q,values,caseSensitive){
    var rows=[],open=[];
    // Note letters are read, not spelled: "G" and "g" are both fine.
    if(q.anyCase)caseSensitive=false;
    // A bar is right when the given and the added notes fill it exactly.
    // Rhythm dictation wants exactly what was heard; playing wants the right keys in order.
    if(q.kind==='fill')return {correct:q.exact?values.join()===q.exact.join():values.length>0&&Notes.beats(q.given.concat(values))===q.total,rows:[],open:[]};
    if(q.kind==='play')return {correct:values.map(Number).join()===q.notes.join(),rows:[],open:[]};
    if(q.kind==='list'){
      var used=q.answers.map(function(){return false;});
      values.forEach(function(value){
        var index=q.answers.findIndex(function(group,i){return !used[i]&&matches(value,group,caseSensitive);});
        if(index>=0){used[index]=true;rows.push({value:value,correct:true,solution:q.answers[index][0]});}
        else rows.push({value:value,correct:false,duplicate:q.answers.some(function(group){return matches(value,group,caseSensitive);})});
      });
      // Pair each wrong field with the closest answer that is still open.
      rows.forEach(function(row){
        if(row.correct||row.duplicate||!normalizeText(row.value,false))return;
        var best=null;q.answers.forEach(function(group,i){if(used[i])return;var diff=bestAlignment(row.value,group,caseSensitive);if(!best||diff.distance<best.diff.distance)best={index:i,diff:diff};});
        // Only a real attempt at that name is compared letter by letter.
        if(best&&best.diff.distance<=Math.max(2,q.answers[best.index][0].length*0.45)){used[best.index]=true;row.solution=best.diff.target;row.diff=best.diff;row.hint=spellingHint(best.diff);}
      });
      var right=rows.filter(function(r){return r.correct;}).length,correct=right>=needed(q)&&rows.every(function(r){return r.correct||!normalizeText(r.value,false);});
      if(!correct)open=q.answers.filter(function(_,i){return !used[i];}).map(function(group){return group[0];});
      return {correct:correct,rows:rows,open:open};
    }
    var accepted=q.kind==='order'?q.answers:[[q.answer].concat(q.alt||[])];
    if(q.anyCase)caseSensitive=false;
    accepted.forEach(function(group,i){
      var value=values[i]||'',ok=matches(value,group,caseSensitive),row={value:value,correct:ok,solution:group[0]};
      // Letters are only marked for a real spelling attempt, not for a different answer.
      if(!ok&&normalizeText(value,false)&&group[0].length>2){var diff=bestAlignment(value,group,caseSensitive);if(diff.distance<=Math.max(2,group[0].length*0.45)){row.diff=diff;row.solution=diff.target;row.hint=spellingHint(diff);}}
      rows.push(row);
    });
    return {correct:rows.every(function(r){return r.correct;}),rows:rows,open:open};
  }
  function shuffled(list,random){var a=list.slice();random=random||Math.random;for(var i=a.length-1;i>0;i--){var j=Math.floor(random()*(i+1)),v=a[i];a[i]=a[j];a[j]=v;}return a;}
  // Multiple-choice options. Lists show all wanted names plus distractors.
  function choices(q,random){
    if(q.kind==='order')return shuffled(q.answers.map(function(g){return g[0];}),random);
    if(q.kind==='list')return shuffled(q.answers.map(function(g){return g[0];}).concat(q.distractors||[]),random);
    return shuffled([q.answer].concat(shuffled(q.options||[],random).slice(0,3)),random);
  }

  // ---------- Progress ----------
  function directionRecords(p,direction){
    if(direction==='mc'){if(!p.mcRecords)p.mcRecords={};return p.mcRecords;}
    return p.records;
  }
  function difficultyScore(r){
    if(!r||!r.wrongCount)return 0;
    var recent=r.recentResults||'';
    if(/111$/.test(recent))return 0;
    var errors=(recent.match(/0/g)||[]).length;
    if(recent)return errors?errors*10+(/0$/.test(recent)?8:0):1+20*r.wrongCount/Math.max(1,r.attempts);
    return 1+20*r.wrongCount/Math.max(1,r.attempts);
  }
  function activeTopics(p){var all=Content.TOPICS.map(function(t){return t.id;}),chosen=all.filter(function(id){return p.config.topics.indexOf(id)!==-1;});return chosen.length?chosen:all;}
  function directionFor(p,q,mode){
    if(q.modes.indexOf('write')===-1)return 'mc';
    if(mode!=='mixed')return mode;
    var mc=(p.mcRecords||{})[q.id];return mc&&mc.box>=1||p.records[q.id]?'write':'mc';
  }
  // topic: one topic id, or null for all active topics.
  function pool(p,topic,mode){
    mode=mode||p.config.direction;
    var topics=topic?[topic]:activeTopics(p);
    return Content.QUESTIONS.filter(function(q){return topics.indexOf(q.topic)!==-1&&(mode==='mixed'||q.modes.indexOf(mode)!==-1);});
  }
  function troubled(p){return Content.QUESTIONS.filter(function(q){return difficultyScore(p.records[q.id])||difficultyScore((p.mcRecords||{})[q.id]);});}
  function start(p,options,day,random){
    random=random||Math.random;
    var mode=options.mode||p.config.direction,size=p.config.tasksPerDay,items,directions={};
    if(options.ids){items=options.ids.map(function(id){return Content.byId[id];}).filter(Boolean);size=items.length;}
    else items=options.mistakes?troubled(p).filter(function(q){return mode==='mixed'||q.modes.indexOf(mode)!==-1;}):pool(p,options.topic,mode);
    items.forEach(function(q){
      directions[q.id]=options.directions&&options.directions[q.id]||directionFor(p,q,mode);
      // Ask the way the open mistake was made, or it could never be cleared.
      if(options.mistakes&&mode==='mixed'){var mc=difficultyScore((p.mcRecords||{})[q.id]),write=difficultyScore(p.records[q.id]);if(mc!==write)directions[q.id]=mc>write?'mc':'write';}
    });
    function rec(q){return directionRecords(p,directions[q.id])[q.id];}
    var queue;
    if(options.ids)queue=items;
    else if(options.mistakes)queue=shuffled(items,random).sort(function(a,b){return difficultyScore(rec(b))-difficultyScore(rec(a));}).slice(0,Math.min(8,size));
    else{
      var due=shuffled(items.filter(function(q){var r=rec(q);return r&&r.seen&&r.dueDate<=day;}),random).sort(function(a,b){return rec(a).box-rec(b).box;});
      var fresh=shuffled(items.filter(function(q){var r=rec(q);return !r||!r.seen;}),random);
      var later=shuffled(items.filter(function(q){var r=rec(q);return r&&r.seen&&r.dueDate>day;}),random).sort(function(a,b){return rec(a).box-rec(b).box||rec(a).attempts-rec(b).attempts;});
      var first=fresh.slice(0,Math.min(size,p.config.newFactsPerRound));
      // Fill up in this order: some new ones, the due ones, more new ones, then older ones. A topic
      // with few different tasks gets a shorter round instead of the same task again and again.
      var used={};
      queue=first.concat(due,fresh.slice(first.length),later).filter(function(q){used[q.prompt]=(used[q.prompt]||0)+1;return used[q.prompt]<=q.perRound;}).slice(0,size);
      queue=shuffled(queue,random);
    }
    if(!queue.length)return false;
    p.today={date:day,topic:options.topic||null,mode:options.mistakes?'mistakes':options.test?'test':'normal',direction:mode,directions:directions,queue:queue.map(function(q){return q.id;}),index:0,correct:0,wrong:0,retries:{},outcomes:[],finished:false};
    return true;
  }
  function totalCorrect(p){return [p.records,p.mcRecords||{}].reduce(function(n,records){return n+Object.keys(records).reduce(function(total,key){return total+records[key].correctCount;},0);},0);}
  function result(p,id,correct,elapsed,day,direction,options){
    var records=directionRecords(p,direction);
    var r=records[id]||record(day);r.seen=true;r.attempts++;r.totalResponseMs+=elapsed;r.lastPracticedDate=day;r.recentResults=((r.recentResults||'')+(correct?'1':'0')).slice(-8);
    var h=p.history[day]||{correct:0,wrong:0,totalResponseMs:0};h.totalResponseMs+=elapsed;
    if(correct){if(!r.correctDays)r.correctDays=[];if(r.correctDays.indexOf(day)===-1&&r.correctDays.length<2)r.correctDays.push(day);r.correctCount++;r.correctStreak++;h.correct++;if(r.correctStreak>=2){
      // One level per card and day: cramming must not push the next review weeks away.
      // Only from this date on, because a sync replays all older answers.
      if(day>=ONE_LEVEL_FROM&&r.leveledOn===day)r.correctStreak=1;
      else{r.box=Math.min(7,r.box+1);r.correctStreak=0;if(day>=ONE_LEVEL_FROM)r.leveledOn=day;}}}
    else{r.wrongCount++;r.correctStreak=0;r.box=Math.max(0,r.box-2);h.wrong++;}
    r.dueDate=addDays(day,INTERVALS[r.box]);records[id]=r;p.history[day]=h;
    var delta=study(p,day,options&&options.learn!==undefined?options.learn:learnSeconds(correct,elapsed));
    var session=p.today;
    if(session&&!session.finished&&!(options&&options.skipRound)){
      session.outcomes.push({id:id,direction:direction,correct:!!correct});
      if(correct)session.correct++;
      else{session.wrong++;var retries=session.retries[id]||0;if(session.mode!=='test'&&retries<2){session.retries[id]=retries+1;session.queue.splice(Math.min(session.queue.length,session.index+3),0,id);}}
    }
    return delta;
  }
  function complete(p,day){
    if(!p.today || p.today.finished)return false;p.today.finished=true;
    if(p.lastCompletedDate===day)return false;
    p.streak=p.lastCompletedDate===addDays(day,-1)?p.streak+1:1;p.lastCompletedDate=day;
    var counts={};STICKERS.forEach(function(s){counts[s]=0;});p.stickers.forEach(function(s){if(counts[s.emoji]!==undefined)counts[s.emoji]++;});var last=p.stickers.length?p.stickers[p.stickers.length-1].emoji:null;
    var candidates=STICKERS.filter(function(s){return s!==last;});candidates.sort(function(a,b){return counts[a]-counts[b];});var min=counts[candidates[0]],least=candidates.filter(function(s){return counts[s]===min;});
    p.stickers.push({date:day,emoji:least[Math.floor(Math.random()*least.length)]});[3,7,14,30,60,100].forEach(function(n){if(p.streak>=n && p.badges.indexOf(n)===-1)p.badges.push(n);});return true;
  }
  function roundSummary(session){
    var groups={};
    (session&&session.outcomes||[]).forEach(function(o){
      var key=o.direction+':'+o.id;
      if(!groups[key])groups[key]={id:o.id,direction:o.direction,correct:0,wrong:0};
      groups[key][o.correct?'correct':'wrong']++;
    });
    var all=Object.keys(groups).map(function(key){return groups[key];});
    return {stronger:all.filter(function(o){return o.correct&&!o.wrong;}),practice:all.filter(function(o){return o.wrong>0;})};
  }
  // Share of a topic that is known: written answers count fully, chosen ones half.
  function topicProgress(p,topic){
    var list=Content.QUESTIONS.filter(function(q){return q.topic===topic;}),score=0,seen=0;
    list.forEach(function(q){
      var w=p.records[q.id],m=(p.mcRecords||{})[q.id];if(w||m)seen++;
      var mc=m&&m.recentResults.slice(-1)==='1'?1:0,written=w&&w.recentResults.slice(-1)==='1'?1:0;
      score+=q.modes.indexOf('write')===-1?mc:written?1:mc*0.5;
    });
    return {total:list.length,seen:seen,percent:list.length?Math.round(score/list.length*100):0};
  }
  function addTestResult(p,entry){p.testResults=[entry].concat(p.testResults||[]).slice(0,20);}
  function checkedTestResults(list){
    return (Array.isArray(list)?list:[]).filter(function(t){return t&&/^\d{4}-\d{2}-\d{2}$/.test(t.day)&&Number.isInteger(t.correct)&&Number.isInteger(t.total)&&t.total>0&&t.total<=200&&t.correct>=0&&t.correct<=t.total;}).slice(0,20).map(function(t){return {day:t.day,correct:t.correct,total:t.total};});
  }
  function validateRoot(input){
    if(!input||input.app!=='musiklearn'||input.version!==1||!input.profiles||Array.isArray(input.profiles)||!input.profiles[input.activeProfileId]||!/^\d{4}$/.test(input.pin))throw new Error('Keine gültige Musik-Sicherung.');
    var copy=root();copy.pin=input.pin;copy.activeProfileId=input.activeProfileId;copy.profiles={};copy.lastBackupDate=typeof input.lastBackupDate==='string'?input.lastBackupDate:null;
    var profileIds=Object.keys(input.profiles);if(!profileIds.length||profileIds.length>50)throw new Error('Ungültige Profilanzahl.');
    var topicIds=Content.TOPICS.map(function(t){return t.id;});
    profileIds.forEach(function(id){
      if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||['__proto__','constructor','prototype'].indexOf(id)!==-1)throw new Error('Ungültige Profil-ID.');
      var source=input.profiles[id];if(!source||!source.config||!source.records||Array.isArray(source.records))throw new Error('Ungültiger Lernstand.');
      var p=profile(),cfg=source.config;
      p.config.direction=MODES.indexOf(cfg.direction)!==-1?cfg.direction:'mixed';
      p.config.childName=String(cfg.childName||'').slice(0,80);p.config.avatar=avatar(cfg.avatar);p.config.accentTheme=['purple','blue','green','orange','pink'].indexOf(cfg.accentTheme)!==-1?cfg.accentTheme:'blue';
      p.config.tasksPerDay=clamp(cfg.tasksPerDay,1,30,10);p.config.newFactsPerRound=clamp(cfg.newFactsPerRound,1,15,5);p.config.rewardEvery=clamp(cfg.rewardEvery,1,100,10);
      p.config.sound=cfg.sound!==false;p.config.caseSensitive=cfg.caseSensitive!==false;
      p.config.topics=Array.isArray(cfg.topics)?topicIds.filter(function(t){return cfg.topics.indexOf(t)!==-1;}):[];
      [['records',source.records],['mcRecords',source.mcRecords||{}]].forEach(function(spec){
        var sourceRecords=spec[1],targetRecords=p[spec[0]];
        if(!sourceRecords||typeof sourceRecords!=='object'||Array.isArray(sourceRecords))throw new Error('Ungültiger Lernstand.');
      Object.keys(sourceRecords).forEach(function(key){
        if(!/^[a-zA-Z0-9_-]{1,150}$/.test(key) || ['__proto__','constructor','prototype'].indexOf(key)!==-1)throw new Error('Ungültige Lern-ID.');
        var r=sourceRecords[key];if(!r || !Number.isInteger(r.box) || r.box<0 || r.box>7 || !/^\d{4}-\d{2}-\d{2}$/.test(r.dueDate) || !['correctCount','wrongCount','correctStreak','totalResponseMs','attempts'].every(function(k){return Number.isFinite(r[k]) && r[k]>=0;}))throw new Error('Beschädigter Lernstand.');
        targetRecords[key]={box:r.box,seen:!!r.seen,dueDate:r.dueDate,correctCount:r.correctCount,wrongCount:r.wrongCount,correctStreak:r.correctStreak,totalResponseMs:r.totalResponseMs,attempts:r.attempts,recentResults:typeof r.recentResults==='string'&&/^[01]{0,8}$/.test(r.recentResults)?r.recentResults:'',correctDays:Array.isArray(r.correctDays)?Array.from(new Set(r.correctDays.filter(function(d){return typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d);}))).slice(0,2):[],lastPracticedDate:typeof r.lastPracticedDate==='string'?r.lastPracticedDate:null};
        if(typeof r.leveledOn==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.leveledOn))targetRecords[key].leveledOn=r.leveledOn;
      });
      });
      p.testResults=checkedTestResults(source.testResults);
      p.history={};Object.keys(source.history||{}).forEach(function(day){var h=source.history[day];if(!/^\d{4}-\d{2}-\d{2}$/.test(day) || !h || !['correct','wrong','totalResponseMs'].every(function(k){return Number.isFinite(h[k]) && h[k]>=0;}))throw new Error('Ungültige Tagesstatistik.');p.history[day]={correct:h.correct,wrong:h.wrong,totalResponseMs:h.totalResponseMs};if(Number.isFinite(h.seconds)&&h.seconds>0)p.history[day].seconds=h.seconds;});
      p.stickers=Array.isArray(source.stickers)?source.stickers.filter(function(s){return s && STICKERS.indexOf(s.emoji)!==-1 && /^\d{4}-\d{2}-\d{2}$/.test(s.date);}).map(function(s){return {emoji:s.emoji,date:s.date};}):[];
      p.badges=Array.isArray(source.badges)?source.badges.filter(function(n){return [3,7,14,30,60,100].indexOf(n)!==-1;}):[];p.streak=clamp(source.streak,0,99999,0);p.lastCompletedDate=/^\d{4}-\d{2}-\d{2}$/.test(source.lastCompletedDate||'')?source.lastCompletedDate:null;
      var reward=source.reward||{};Object.keys(p.reward).forEach(function(k){if(k!=='gamesTrackedSince'&&k!=='kioskWonDay'&&k!=='pinballTable'&&!(k in ARCADE_BOARDS)&&k!=='frogLeaderboard'&&k!=='chickenLeaderboard'&&k!=='bestChickenScore')p.reward[k]=clamp(reward[k],0,10000000,0);});p.reward.frogLeaderboard=Frog.topFive(reward.frogLeaderboard);Object.keys(ARCADE_BOARDS).forEach(function(k){p.reward[k]=arcadeTopFive(reward[k],ARCADE_BOARDS[k]);});p.reward.pinballTable=Records.pinTable(reward.pinballTable);p.reward.kioskWonDay=Records.wonDay(reward.kioskWonDay);p.reward.chickenLeaderboard=Chicken.topFive(reward.chickenLeaderboard);p.reward.bestChickenScore=Number.isSafeInteger(reward.bestChickenScore)?reward.bestChickenScore:(p.reward.chickenLeaderboard.length?p.reward.chickenLeaderboard[0].score:0);p.reward.gamesTrackedSince=/^\d{4}-\d{2}-\d{2}$/.test(reward.gamesTrackedSince||'')?reward.gamesTrackedSince:date();
      // A backup never resumes a partially answered question. Progress and rewards survive.
      p.today=null;copy.profiles[id]=p;
    });
    return copy;
  }
  var api={miss:miss,study:study,TASK_SECONDS:TASK_SECONDS,ARCADE_BOARDS:ARCADE_BOARDS,arcadeTopFive:arcadeTopFive,chickenTopFive:Chicken.topFive,frogTopFive:Frog.topFive,STICKERS:STICKERS,AVATAR_OPTIONS:AVATAR_OPTIONS,avatar:avatar,date:date,addDays:addDays,profile:profile,root:root,normalizeText:normalizeText,matches:matches,align:align,needed:needed,grade:grade,shuffled:shuffled,choices:choices,directionRecords:directionRecords,difficultyScore:difficultyScore,activeTopics:activeTopics,directionFor:directionFor,pool:pool,troubled:troubled,start:start,totalCorrect:totalCorrect,learnSeconds:learnSeconds,earnedGames:earnedGames,secondsToNextGame:secondsToNextGame,result:result,complete:complete,roundSummary:roundSummary,topicProgress:topicProgress,addTestResult:addTestResult,validateRoot:validateRoot};
  if(node)module.exports=api;else global.MusikTrainer=api;
})(typeof window!=='undefined'?window:this);
