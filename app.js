/* Musik: app shell and learning flow. Shell, profile, games,
   sync and update code come from the Vocabulator. */
(function(){
  'use strict';
  var C=MusikTrainer,CT=CONTENT,V=MusikViews,h=V.h,A=MusikArt,NT=MusikNotes;
  var ROOT_KEY='musiklearn_v1';
  var GAME_DURATION_MS=3*60*1000;
  var GAME_MAX_ATTEMPTS=3;
  var root,state,loadFailed=false,staleData=false;
  // How long the last correction was on screen; it counts as learning time of the next answer.
  // The daily prize of the snack bar would be play time without learning, so there is none here.
  if(window.Kiosk)window.Kiosk.LEVELS.hard.prize=0;
  var current=null,questionStartTime=0,activeTest=null,currentTopic=null;
  // After an answer (and briefly after moving on) taps are ignored, so a double tap does nothing by accident.
  var TAP_LOCK_MS=500,MOVE_LOCK_MS=400,lockedUntil=0,unlockTimer=null;
  var rewardGameChoiceOrigin=null,lastModalFocus=null,arcade=null;
  var arcadeHost={
    policy:{
      timeExtension:true,maxScore:10000000,
      mergeJar:{radiusBase:14.5,radiusGrowth:6.4,lineY:198},
      durationMs:function(){return GAME_DURATION_MS;},
      maxAttempts:function(){return GAME_MAX_ATTEMPTS;}
    },
    credits:{spend:function(){
      // push() only books (and charges) profiles that are paired with the Pi.
      if(!(syncClient&&syncClient.push(root.activeProfileId,{type:'spend'})))state.reward.availablePlays--;
    },win:function(day,amount){
      // Paired profiles: the Pi adds the prize, once per day for all devices together.
      if(!(syncClient&&syncClient.push(root.activeProfileId,{type:'win',day:day})))state.reward.availablePlays+=amount;
    }},
    look:{avatar:function(){return avatarSvg(state.config.avatar);},nightHalloween:false,seasonBoards:true,festiveSnakeFood:false,dinoSky:'#dff6ff',runnerBuildings:['#d18a7e','#80b3bb','#f5bd97','#a8d1ca'],snakeBombRim:'#34383b'},
    strings:{towerBanner:'Bravo!',help:{}},
    profile:{id:function(){return root.activeProfileId;},reward:function(){return state.reward;},save:function(){saveState();},
      themeColor:function(){return ACCENT_THEMES[state.config.accentTheme].primary;}},
    ui:{el:el,text:text,showScreen:showScreen,home:renderHome,chooseGame:openRewardGameChoice,openModal:openModal,closeModal:closeModal,
      confetti:launchConfetti,clearConfetti:clearConfetti,soundPinball:playPinballSound,soundCorrect:playCorrectSound,soundWrong:playWrongSound,soundFanfare:playFanfareSound,iconHref:'icons.svg?v=ml-7'}
  };
  var GAME_SCREENS=['screen-game','screen-flappy','screen-tower','screen-gravity','screen-brick','screen-snake','screen-snow','screen-runner','screen-doodle','screen-tiles','screen-maze','screen-asteroid','screen-golf','screen-grab','screen-pinball','screen-merge','screen-harbor','screen-frog','screen-chicken','screen-kiosk'];

  function el(id){return document.getElementById(id);}
  function makeIcon(name){
    var ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
    svg.setAttribute('class','icon');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    use.setAttribute('href','icons.svg?v=ml-7#'+name);svg.appendChild(use);return svg;
  }
  function iconLabel(node,value,name){node.textContent='';node.appendChild(makeIcon(name));node.appendChild(document.createTextNode(' '+value));}
  function text(id,value){if(id==='startBtn')el('startBtnLabel').textContent=value;else el(id).textContent=value;}
  function todayStr(){return C.date();}
  var syncClient=null,syncTimer=null,syncActionBusy=false;
  function saveState(){
    if(staleData)return;
    if(syncClient){syncClient.observe();scheduleSync();}
    storeState();
  }
  function updateGamesNav(){var plays=state&&state.reward?state.reward.availablePlays:0;el('navGamesLabel').textContent=plays>0?'Spiele ('+plays+')':'Spiele';}
  function storeState(){
    updateGamesNav();
    if(loadFailed||staleData)return;
    try{localStorage.setItem(ROOT_KEY,JSON.stringify(root));el('storageNotice').hidden=true;}
    catch(e){text('storageNotice','Dein Browser konnte die Daten nicht speichern. Exportiere eine Sicherung im Adminbereich, bevor du die App schließt.');el('storageNotice').hidden=false;}
  }
  function load(){
    try{var saved=localStorage.getItem(ROOT_KEY);if(saved){root=C.validateRoot(JSON.parse(saved));return;}}
    catch(e){loadFailed=true;text('storageNotice','Gespeicherte Daten konnten nicht geladen werden. Sie wurden nicht überschrieben. Lade eine Sicherung im Adminbereich.');el('storageNotice').hidden=false;}
    root=C.root();
  }
  load();state=root.profiles[root.activeProfileId];
  document.querySelectorAll('[data-art]').forEach(function(node){node.appendChild(A.icon(node.getAttribute('data-art')));});
  var gearBtn=el('gearBtn'),abortSessionBtn=el('abortSessionBtn'),profileBtn=el('profileBtn');
  var profileOverlay=el('profileOverlay'),profileClose=el('profileClose'),profileList=el('profileList');
  var pinOverlay=el('pinOverlay'),pinClose=el('pinClose'),pinInput=el('pinInput'),pinError=el('pinError'),pinSubmit=el('pinSubmit');
  var adminOverlay=el('adminOverlay'),closeAdmin=el('closeAdmin'),adminProfileList=el('adminProfileList');
  var screenHome=el('screen-home'),screenQuestion=el('screen-question'),screenDone=el('screen-done'),screenStickers=el('screen-stickers'),screenGameChoice=el('screen-game-choice');

  var ACCENT_THEMES = {
    purple:{ primary:'#6c5ce7', secondary:'#a29bfe', accent:'#fdcb6e',
      soft:'#f4f3ff', border:'#e4e2fb', surface:'#fbfaff', shadow:'rgba(108,92,231,0.4)' },
    blue:{ primary:'#2563eb', secondary:'#60a5fa', accent:'#fbbf24',
      soft:'#eff6ff', border:'#bfdbfe', surface:'#f8fbff', shadow:'rgba(37,99,235,0.4)' },
    green:{ primary:'#047857', secondary:'#34d399', accent:'#fbbf24',
      soft:'#ecfdf5', border:'#a7f3d0', surface:'#f5fffa', shadow:'rgba(4,120,87,0.4)' },
    orange:{ primary:'#c2410c', secondary:'#fb923c', accent:'#fde047',
      soft:'#fff7ed', border:'#fed7aa', surface:'#fffaf5', shadow:'rgba(194,65,12,0.4)' },
    pink:{ primary:'#be185d', secondary:'#f472b6', accent:'#facc15',
      soft:'#fdf2f8', border:'#fbcfe8', surface:'#fff8fc', shadow:'rgba(190,24,93,0.4)' }
  };

  function applyAccentTheme(themeName){
    var theme = ACCENT_THEMES[themeName] || ACCENT_THEMES.purple;
    var style = document.documentElement.style;
    style.setProperty('--bg-1', theme.primary);
    style.setProperty('--bg-2', theme.secondary);
    style.setProperty('--accent', theme.accent);
    style.setProperty('--theme-soft', theme.soft);
    style.setProperty('--theme-border', theme.border);
    style.setProperty('--theme-surface', theme.surface);
    style.setProperty('--primary-shadow', theme.shadow);
    var themeMeta = document.querySelector('meta[name=theme-color]');
    if (themeMeta) themeMeta.setAttribute('content', '#f2f2f7');
  }

  var CONFETTI_COLORS = ['#6c5ce7','#fdcb6e','#00b894','#e17055','#0984e3','#e84393'];
  var confettiLayer=null;
  function clearConfetti(){
    if (confettiLayer) confettiLayer.remove();
    confettiLayer = null;
  }
  function launchConfetti(container){
    clearConfetti();
    var layer = document.createElement('div');
    confettiLayer = layer;
    layer.className = 'confetti-layer';
    for (var i = 0; i < 60; i++){
      var p = document.createElement('div');
      p.className = 'confetti-piece';
      p.style.left = (Math.random() * 100) + 'vw';
      p.style.background = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
      p.style.transform = 'rotateZ(' + Math.floor(Math.random() * 360) + 'deg)';
      p.style.width = (6 + Math.random() * 8) + 'px';
      p.style.height = (10 + Math.random() * 8) + 'px';
      p.style.animationDuration = (2.2 + Math.random() * 1.6) + 's';
      p.style.animationDelay = (Math.random() * 0.7) + 's';
      if (Math.random() < 0.4) p.style.borderRadius = '50%';
      layer.appendChild(p);
    }
    (container||document.body).appendChild(layer);
    setTimeout(function(){ if (confettiLayer === layer) clearConfetti(); }, 5000);
  }

  // ---------- Sound ----------
  var audioCtx = null;
  function getAudioCtx(){
    if (state.config.sound === false) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    // iOS suspends the context until a user gesture; all play calls happen
    // inside click handlers, so resuming here is enough.
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }
  function tone(ctx, freq, startAt, duration, type, gainVal){
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(gainVal || 0.18, startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.05);
  }
  // name: [wave, volume, frequencies played in sequence, seconds per note]
  var PINBALL_SOUNDS={flip:['triangle',.08,[150],.05],bumper:['square',.05,[330],.07],coin:['sine',.12,[1180],.08],
    ride:['triangle',.12,[392,523,659],.09],shark:['sawtooth',.06,[110,98,110,98],.13],jackpot:['square',.07,[523,659,784,1047],.11],save:['sine',.14,[440,660],.12]};
  function playPinballSound(name){
    var ctx = getAudioCtx(); if (!ctx) return;
    var s = PINBALL_SOUNDS[name], t = ctx.currentTime;
    s[2].forEach(function(freq, i){ tone(ctx, freq, t + i*s[3], s[3]+.03, s[0], s[1]); });
  }
  function playCorrectSound(){
    var ctx = getAudioCtx(); if (!ctx) return;
    var t = ctx.currentTime;
    tone(ctx, 660, t, 0.12);
    tone(ctx, 880, t + 0.12, 0.18);
  }
  function playWrongSound(){
    var ctx = getAudioCtx(); if (!ctx) return;
    var t = ctx.currentTime;
    tone(ctx, 220, t, 0.25, 'triangle', 0.12);
    tone(ctx, 180, t + 0.1, 0.3, 'triangle', 0.12);
  }
  function playFanfareSound(){
    var ctx = getAudioCtx(); if (!ctx) return;
    var t = ctx.currentTime;
    [523, 659, 784, 1047].forEach(function(f, i){
      tone(ctx, f, t + i * 0.13, 0.22, 'sine', 0.16);
    });
  }


  // ---------- Screens ----------
  function showScreen(screen){
    if(activeTest&&screen!==screenQuestion)activeTest=null;
    if(!appRefreshBusy)el('appUpdateStatus').hidden=true;
    MusikSound.stop();
    if(arcade)arcade.beforeScreen(screen);
    if(screen!==screenDone)clearConfetti();
    document.querySelectorAll('.screen').forEach(function(s){s.classList.toggle('active',s===screen);});
    var game=GAME_SCREENS.indexOf(screen.id)!==-1,question=screen===screenQuestion;
    gearBtn.style.display=game||question?'none':'';
    profileBtn.style.display=game||question?'none':'';
    abortSessionBtn.style.display=!game&&screen!==screenHome?'':'none';
    var backLabel=question?'Runde abbrechen und zurück zur Startseite':'Zurück';
    abortSessionBtn.setAttribute('aria-label',backLabel);abortSessionBtn.setAttribute('title',backLabel);
    el('refreshAppBtn').hidden=screen!==screenHome;
    document.body.classList.toggle('focused-view',game||question);
    el('appBar').hidden=game;
    updateGamesNav();
    var selected=screen===screenGameChoice?'navGames':screen===el('screen-statistics')||screen===el('screen-achievements')||screen===screenStickers?'navStatistics':'navLearn';
    ['navLearn','navGames','navStatistics'].forEach(function(id){el(id).setAttribute('aria-current',id===selected?'page':'false');});
    if(screen===screenGameChoice)renderGameAvailability();
    if(game&&arcade)arcade.enterFullscreen(screen);
    screen.scrollTop=0;window.scrollTo(0,0);
  }
  // Puts a picture in front of a text.
  function titled(node,topic,value){node.textContent='';node.appendChild(A.icon(topic.icon,'art-inline'));node.appendChild(document.createTextNode(' '+value));}
  function stars(count){var box=h('span',{class:'stars','aria-label':count+' von 3 Sternen'});for(var i=0;i<count;i++)box.appendChild(A.icon('stern'));return box;}
  function topicById(id){return CT.TOPICS.filter(function(t){return t.id===id;})[0];}
  function progressBar(percent,label){var p=h('progress',{max:'100',value:String(percent),'aria-label':label});return p;}
  function streakNow(){var day=todayStr();return state.lastCompletedDate===day||state.lastCompletedDate===C.addDays(day,-1)?state.streak:0;}
  var MODE_LABEL={mc:'Auswählen',write:'Schreiben',mixed:'Gemischt'};
  function session(){return state.today&&!state.today.finished&&state.today.date===todayStr()?state.today:null;}

  function renderHome(){
    if(syncClient)syncClient.refresh(root.activeProfileId);
    applyAccentTheme(state.config.accentTheme);
    var day=todayStr(),history=state.history[day]||{correct:0,wrong:0};
    renderPlayerBadge();text('homeGreeting',state.config.childName?'Servus '+state.config.childName+'!':'Musik');
    text('streakVal',streakNow());text('todayVal',history.correct+history.wrong);
    text('startBtn',session()?'Runde fortsetzen':state.lastCompletedDate===day?'Noch eine Runde':'Runde starten');
    ['mc','write','mixed'].forEach(function(mode){el('mode-'+mode).setAttribute('aria-pressed',String(state.config.direction===mode));});
    var active=C.activeTopics(state);
    text('scopeSummary',active.length===CT.TOPICS.length?'Alle '+CT.TOPICS.length+' Themen':active.length===1?topicById(active[0]).title:active.length+' Themen ausgewählt');
    el('startBtn').disabled=!C.pool(state).length;
    var grid=el('topicGrid');grid.textContent='';
    CT.TOPICS.forEach(function(topic){
      var progress=C.topicProgress(state,topic.id);
      var button=h('button',{type:'button',class:'topic-tile','data-topic':topic.id},[
        h('span',{class:'topic-icon'},[A.icon(topic.icon)]),h('strong',{text:topic.title}),h('small',{text:topic.short}),
        progressBar(progress.percent,topic.title+': '+progress.percent+' Prozent gekonnt'),h('small',{class:'topic-percent'},progress.percent===100?[A.icon('stern','art-inline'),' geschafft']:[progress.percent+' % gekonnt'])]);
      button.style.setProperty('--topic',topic.color);
      button.addEventListener('click',function(){openTopic(topic.id);});
      grid.appendChild(button);
    });
    el('mistakesBtn').disabled=!C.troubled(state).length;
    el('rewardBtn').style.display=state.reward.availablePlays>0?'':'none';
    var minutes=Math.ceil(C.secondsToNextGame(state)/60),plays=state.reward.availablePlays;
    text('rewardNote',plays>0?plays+(plays===1?' Belohnungsspiel wartet auf dich!':' Belohnungsspiele warten auf dich!'):'Noch '+minutes+(minutes===1?' Minute':' Minuten')+' lernen bis zum nächsten Spiel');
    showScreen(screenHome);
  }
  ['mc','write','mixed'].forEach(function(mode){el('mode-'+mode).addEventListener('click',function(){
    if(state.config.direction===mode)return;
    state.config.direction=mode;state.today=null;saveState();renderHome();
  });});

  // ---------- Topic page and lessons ----------
  function openTopic(id){
    currentTopic=id;var topic=topicById(id),progress=C.topicProgress(state,id);
    titled(el('topicTitle'),topic,topic.title);
    text('topicProgressText',progress.percent+' % gekonnt · '+progress.seen+' von '+progress.total+' Fragen schon geübt');
    el('topicProgressBar').value=progress.percent;
    showScreen(el('screen-topic'));
  }
  function openLesson(){
    var topic=topicById(currentTopic);
    titled(el('lessonTitle'),topic,topic.title);
    V.renderLesson(currentTopic,el('lessonBody'));
    showScreen(el('screen-lesson'));
  }
  el('learnModeBtn').addEventListener('click',openLesson);
  el('mcModeBtn').addEventListener('click',function(){startRound({topic:currentTopic,mode:'mc'});});
  el('writeModeBtn').addEventListener('click',function(){startRound({topic:currentTopic,mode:'write'});});
  el('lessonBackBtn').addEventListener('click',function(){openTopic(currentTopic);});
  el('lessonQuizBtn').addEventListener('click',function(){startRound({topic:currentTopic,mode:'mc'});});
  el('topicBackBtn').addEventListener('click',renderHome);

  // ---------- Topic selection ----------
  el('studyScopeBtn').addEventListener('click',function(){
    var list=el('scopeChoices'),active=C.activeTopics(state);list.textContent='';
    CT.TOPICS.forEach(function(topic){
      var input=h('input',{type:'checkbox',value:topic.id});input.checked=active.indexOf(topic.id)!==-1;
      list.appendChild(h('label',{class:'check-label'},[input,' ',A.icon(topic.icon,'art-inline'),' '+topic.title]));
    });
    text('scopePreview','');showScreen(el('screen-study-scope'));
  });
  el('scopeAllBtn').addEventListener('click',function(){el('scopeChoices').querySelectorAll('input').forEach(function(i){i.checked=true;});});
  el('scopeNoneBtn').addEventListener('click',function(){el('scopeChoices').querySelectorAll('input').forEach(function(i){i.checked=false;});});
  el('applyScopeBtn').addEventListener('click',function(){
    var chosen=Array.from(el('scopeChoices').querySelectorAll('input:checked')).map(function(i){return i.value;});
    if(!chosen.length){text('scopePreview','Bitte mindestens ein Thema auswählen.');return;}
    state.config.topics=chosen.length===CT.TOPICS.length?[]:chosen;state.today=null;saveState();renderHome();
  });
  el('scopeBackBtn').addEventListener('click',renderHome);

  // ---------- Rounds ----------
  function startRound(options){
    if(!C.start(state,options,todayStr()))return;
    saveState();renderQuestion();
  }
  el('startBtn').addEventListener('click',function(){if(session())renderQuestion();else startRound({});});
  el('mistakesBtn').addEventListener('click',function(){startRound({mistakes:true,mode:'mixed'});});

  function currentCard(){
    if(activeTest){var id=activeTest.ids[activeTest.index];return {q:CT.byId[id],direction:'write',index:activeTest.index,total:activeTest.ids.length};}
    var round=state.today,key=round.queue[round.index];
    return {q:CT.byId[key],direction:round.directions[key],index:round.index,total:round.queue.length};
  }
  function drawPicture(spec,options){
    var holder=el('questionPicture');holder.textContent='';holder.hidden=!spec;
    screenQuestion.classList.toggle('has-picture',!!spec);
    if(spec)holder.appendChild(V.renderPicture(spec,options||{}));
  }
  function lockTaps(ms){
    lockedUntil=Date.now()+ms;clearTimeout(unlockTimer);screenQuestion.classList.add('locked');
    unlockTimer=setTimeout(function(){screenQuestion.classList.remove('locked');},ms);
  }
  function renderQuestion(){
    var card=currentCard();
    if(!card.q){finishRound();return;}
    current={q:card.q,direction:card.direction,values:[],picked:[],done:false};
    var q=current.q,topic=topicById(q.topic),dots=el('progressDots');dots.textContent='';
    for(var i=0;i<card.total;i++)dots.appendChild(h('span',{class:'dot'+(i<card.index?' done':i===card.index?' current':'')}));
    screenQuestion.style.setProperty('--topic',topic.color);
    titled(el('questionSource'),topic,(activeTest?'Probe · ':'')+topic.title+' · '+(q.kind==='tap'?'Antippen':MODE_LABEL[current.direction]));
    text('questionText',q.prompt);
    el('feedbackText').textContent='';el('feedbackText').className='feedback';
    el('answerCorrection').textContent='';el('answerCorrection').hidden=true;
    el('nextQuestionBtn').hidden=true;el('tapHint').hidden=true;screenQuestion.classList.remove('answered');el('skipBtn').hidden=!activeTest;
    drawPicture(q.pic,q.kind==='tap'?{tap:function(id){answerTap(id);}}:{});
    MusikSound.stop();
    var area=el('answerArea');area.textContent='';
    showScreen(screenQuestion);
    screenQuestion.querySelectorAll('.q-layout,.q-side').forEach(function(node){node.scrollTop=0;});
    questionStartTime=Date.now();
    if(q.kind==='tap'){area.appendChild(h('p',{class:'hint',text:'Tippe direkt ins Bild.'}));return;}
    if(q.kind==='play')buildPlay(area);else if(q.kind==='fill')buildFill(area);else if(current.direction==='write')buildWrite(area);else buildChoice(area);
  }
  var VALUE_NAMES={w:'ganze',h:'halbe',q:'Viertel',e:'Achtel'};
  // Play the notes on the keyboard, one key after the other.
  function buildPlay(area){
    var q=current.q,count=h('p',{class:'hint',role:'status'});
    var undo=h('button',{type:'button',class:'secondary-btn',text:'Letzten Ton löschen'}),check=h('button',{type:'button',class:'primary-btn',id:'checkAnswerBtn',text:'Prüfen'});
    function refresh(){
      var done=current.picked.length,all=q.notes.length;
      count.textContent=Array(done+1).join('● ')+Array(all-done+1).join('○ ')+'· '+done+' von '+all+(all===1?' Ton':' Tönen');
      undo.disabled=!done;check.disabled=done!==all;
    }
    var keys=V.keyboard({press:function(step){
      if(current.done||Date.now()<lockedUntil)return;
      // With a single note the last key counts, so a slip can be corrected by tapping again.
      if(q.notes.length===1)current.picked=[step];else if(current.picked.length<q.notes.length)current.picked.push(step);
      refresh();
    }});
    undo.addEventListener('click',function(){current.picked.pop();refresh();});
    check.addEventListener('click',function(){if(current.picked.length===q.notes.length)answer(current.picked.slice());});
    [count,keys,undo,check].forEach(function(node){area.appendChild(node);});refresh();
  }
  // "Wir füllen Takte": tap notes into the bar until it is full.
  function buildFill(area){
    var q=current.q,bar=h('div',{class:'fill-bar'}),keys=h('div',{class:'note-keys'});
    var undo=h('button',{type:'button',class:'secondary-btn',text:'Letzte Note entfernen'}),check=h('button',{type:'button',class:'primary-btn',id:'checkAnswerBtn',text:'Prüfen'});
    function refresh(){
      bar.textContent='';bar.appendChild(V.renderPicture({type:'bar',items:q.given.concat(current.picked),total:q.total,given:q.given.length}));
      var free=q.total-NT.beats(q.given.concat(current.picked));
      // A note that no longer fits into the grid cannot be chosen.
      keys.querySelectorAll('button').forEach(function(b){b.disabled=NT.BEATS[b.getAttribute('data-note')]>free;});
      undo.disabled=check.disabled=!current.picked.length;
    }
    q.tokens.forEach(function(token){
      var b=h('button',{type:'button',class:'note-key','data-note':token},[A.icon('note:'+token),h('span',{text:VALUE_NAMES[token]})]);
      b.addEventListener('click',function(){current.picked.push(token);refresh();});keys.appendChild(b);
    });
    undo.addEventListener('click',function(){current.picked.pop();refresh();});
    check.addEventListener('click',function(){if(current.picked.length)answer(current.picked.slice());});
    [bar,keys,undo,check].forEach(function(node){area.appendChild(node);});refresh();
  }
  function checkButton(label){return h('button',{type:'submit',class:'primary-btn',id:'checkAnswerBtn'},[label]);}
  function buildWrite(area){
    var q=current.q,count=C.needed(q),form=h('form',{id:'answerForm',autocomplete:'off',class:count>3?'many':''}),inputs=[];
    for(var i=0;i<count;i++){
      var id='answerInput'+i,label=q.kind==='order'?(i+1)+'.'+(i===0?' ('+q.first+')':i===count-1?' ('+q.last+')':''):count>1?(i+1)+'. Antwort':'Deine Antwort';
      var input=h('input',{id:id,type:'text',class:'answer-input',lang:'de',autocomplete:'off',autocorrect:'off',autocapitalize:'off',spellcheck:'false',maxlength:'80',enterkeyhint:i<count-1?'next':'done'});
      inputs.push(input);form.appendChild(h('div',{class:'answer-field'},[h('label',{class:'answer-label',for:id,text:label}),input]));
    }
    inputs.forEach(function(input,i){input.addEventListener('keydown',function(e){if(e.key==='Enter'&&i<inputs.length-1){e.preventDefault();inputs[i+1].focus();}});});
    form.appendChild(checkButton(activeTest?'Antwort abgeben':'Prüfen'));
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var values=inputs.map(function(input){return input.value;});
      if(!values.some(function(v){return v.trim();})){inputs[0].focus();return;}
      answer(values);
    });
    area.appendChild(form);
    inputs[0].focus({preventScroll:true});
  }
  function buildChoice(area){
    var q=current.q,options=C.choices(q),box=h('div',{class:'choice-grid'});
    if(q.kind==='text'){
      options.forEach(function(option){var b=h('button',{type:'button',class:'choice',text:option,'data-value':option});b.addEventListener('click',function(){current.picked=[option];answer([option]);});box.appendChild(b);});
      area.appendChild(box);return;
    }
    var count=C.needed(q),chosen=h('ol',{class:'order-list'}),check=h('button',{type:'button',class:'primary-btn',id:'checkAnswerBtn',text:activeTest?'Antwort abgeben':'Prüfen'});
    area.appendChild(h('p',{class:'hint',text:q.kind==='order'?q.hint:'Wähle '+count+' aus.'}));
    function refresh(){
      box.querySelectorAll('button').forEach(function(b){
        var at=current.picked.indexOf(b.getAttribute('data-value'));
        b.classList.toggle('picked',at!==-1);b.setAttribute('aria-pressed',String(at!==-1));
        if(q.kind==='order')b.setAttribute('data-number',at===-1?'':String(at+1));
      });
      check.disabled=current.picked.length!==count;
    }
    options.forEach(function(option){
      var b=h('button',{type:'button',class:'choice',text:option,'data-value':option});
      b.addEventListener('click',function(){
        var at=current.picked.indexOf(option);
        if(at!==-1)current.picked.splice(at,1);else if(current.picked.length<count)current.picked.push(option);
        refresh();
      });
      box.appendChild(b);
    });
    check.addEventListener('click',function(){if(current.picked.length===count)answer(current.picked.slice());});
    area.appendChild(box);area.appendChild(check);refresh();
  }
  function answerTap(id){
    if(current.done)return;
    var right=id===current.q.target;
    finishAnswer(right,{correct:right,rows:[],open:[]},id);
  }
  function answer(values){
    if(current.done)return;
    var graded=C.grade(current.q,values,state.config.caseSensitive);
    finishAnswer(graded.correct,graded,null,values);
  }
  function finishAnswer(correct,graded,tapped,values){
    current.done=true;lockTaps(TAP_LOCK_MS);
    var q=current.q,elapsed=Date.now()-questionStartTime,day=todayStr(),round=state.today;
    if(activeTest){
      activeTest.outcomes.push({id:q.id,correct:correct,values:values||[]});
      if(correct)recordAnswer(q.id,true,elapsed,day,'write',{skipRound:true});
      // A wrong answer in the test does not set the question back, but it is counted. Skipping earns no time.
      else recordMiss(graded?C.learnSeconds(false,elapsed):0,day);
      saveState();nextTest();return;
    }
    recordAnswer(q.id,correct,elapsed,day,current.direction);
    saveState();
    var feedback=el('feedbackText');
    feedback.textContent=correct?['Richtig!','Super!','Genau!','Spitze!'][Math.floor(Math.random()*4)]:'Noch nicht ganz.';
    feedback.className='feedback '+(correct?'good':'bad');
    var box=el('answerCorrection');box.textContent='';
    // Mark chosen buttons green or red and show what was right.
    var solutions=q.kind==='list'?q.answers.map(function(g){return g[0];}):[q.answer];
    el('answerArea').querySelectorAll('.choice').forEach(function(b){
      var value=b.getAttribute('data-value'),picked=current.picked.indexOf(value)!==-1,right=q.kind==='order'?q.answers[current.picked.indexOf(value)]&&q.answers[current.picked.indexOf(value)][0]===value:solutions.indexOf(value)!==-1;
      b.classList.remove('picked');if(right)b.classList.add('right');else if(picked)b.classList.add('wrong');b.disabled=true;
    });
    el('answerArea').querySelectorAll('.note-keys button,.fill-bar~button,.keyboard button,.keyboard~button').forEach(function(b){b.disabled=true;});
    el('answerArea').querySelectorAll('input').forEach(function(input,i){input.readOnly=true;var row=graded.rows[i];if(row)input.classList.add(row.correct?'right':'wrong');});
    var check=el('checkAnswerBtn');if(check)check.hidden=true;
    if(!correct){
      if(q.kind==='play')box.appendChild(h('p',{class:'solution',text:q.notes.length===1?'Richtig ist: '+q.answer:'Schau und hör dir die richtigen Töne noch einmal an.'}));
      else if(q.exact)box.appendChild(h('p',{class:'solution',text:'Richtig ist: '+q.answer}));
      else if(q.kind==='fill'){
        var sum=NT.beats(q.given.concat(values));
        box.appendChild(h('p',{class:'solution',text:'Dein Takt hat '+String(sum).replace('.5',',5')+' Schläge, er braucht '+q.total+'.'}));
      }else if(current.direction==='write')graded.rows.forEach(function(row){
        if(row.correct)return;
        if(row.diff)box.appendChild(V.renderSpelling(row));
        else if(row.duplicate)box.appendChild(h('p',{text:'„'+row.value+'“ hast du doppelt geschrieben.'}));
        else if(row.value.trim())box.appendChild(h('p',{text:'„'+row.value+(q.kind==='list'?'“ gehört nicht dazu.':'“ ist leider nicht richtig.')}));
      });
      if(q.kind==='order')box.appendChild(h('p',{class:'solution',text:'Richtig: '+q.answers.map(function(g){return g[0];}).join(' → ')}));
      else if(q.kind==='list'){if(graded.open.length)box.appendChild(h('p',{class:'solution',text:(q.need?'Zum Beispiel noch: ':'Es fehlt noch: ')+graded.open.join(', ')}));}
      else if(q.kind!=='fill'&&q.kind!=='play'&&!graded.rows.some(function(r){return r.diff;}))box.appendChild(h('p',{class:'solution',text:'Richtig ist: '+q.answer}));
    }
    if(q.merk)box.appendChild(V.mnemonic(q.merk,q.icon));
    box.hidden=!box.childNodes.length;
    MusikSound.stop();
    if(q.kind==='tap')drawPicture(q.pic,{good:q.target,bad:tapped&&!correct?tapped:null});
    else if(q.reveal)drawPicture(q.reveal);
    var next=el('nextQuestionBtn');next.hidden=false;el('tapHint').hidden=false;screenQuestion.classList.add('answered');next.focus({preventScroll:true});
    if(!correct&&!box.hidden&&box.scrollIntoView)box.scrollIntoView({block:'nearest'});
    // Last, so that sound and picture arrive together.
    if(correct)playCorrectSound();else playWrongSound();
  }
  function nextQuestion(){
    if(Date.now()<lockedUntil||!current||!current.done)return;
    var round=state.today;if(!round){renderHome();return;}
    current=null;round.index++;saveState();
    if(round.index>=round.queue.length)finishRound();else renderQuestion();
    lockTaps(MOVE_LOCK_MS);
  }
  el('nextQuestionBtn').addEventListener('click',nextQuestion);
  // Swallow taps during the lock before any button sees them.
  el('app').addEventListener('click',function(e){if(Date.now()<lockedUntil){e.preventDefault();e.stopPropagation();}},true);
  // Once answered, a tap anywhere goes on. Listening on #app (not body) also works in iOS Safari.
  el('app').addEventListener('click',function(e){
    if(activeTest||!screenQuestion.classList.contains('active')||e.target.closest&&e.target.closest('button:not(:disabled),a'))return;
    nextQuestion();
  });
  function finishRound(){
    var round=state.today;if(!round){renderHome();return;}
    var sticker=C.complete(state,todayStr());
    if(syncClient&&sticker)syncClient.push(root.activeProfileId,{type:'complete',day:todayStr(),sticker:state.stickers[state.stickers.length-1].emoji});
    saveState();
    var total=round.correct+round.wrong;
    text('doneSubtitle',round.wrong?'Gut gearbeitet! Fehler sind zum Lernen da.':'Alles richtig – fantastisch!');
    text('doneStreakVal',state.streak);text('doneCorrectVal',round.correct+'/'+total);
    text('doneReward',sticker?'Dein neuer Tagessticker: '+state.stickers[state.stickers.length-1].emoji:'Heute hast du deinen Tagessticker schon gesammelt.');
    el('doneRewardGameBtn').style.display=state.reward.availablePlays>0?'':'none';
    var summary=C.roundSummary(round),list=el('roundPracticeList');list.textContent='';
    el('roundReview').hidden=!summary.practice.length;
    text('roundPracticeTitle','Das schaust du dir noch einmal an · '+summary.practice.length);
    summary.practice.forEach(function(card){
      var q=CT.byId[card.id];
      list.appendChild(h('li',{},[h('span',{text:q.prompt}),h('small',{text:solutionText(q)})]));
    });
    el('donePracticeBtn').hidden=!summary.practice.length;
    showScreen(screenDone);launchConfetti();playFanfareSound();
  }
  function solutionText(q){return q.kind==='list'||q.kind==='order'?q.answers.map(function(g){return g[0];}).join(q.kind==='order'?' → ':', '):q.answer;}
  el('donePracticeBtn').addEventListener('click',function(){
    var round=state.today;if(!round)return;
    var cards=C.roundSummary(round).practice,directions={};cards.forEach(function(c){directions[c.id]=c.direction;});
    startRound({ids:cards.map(function(c){return c.id;}),directions:directions,topic:round.topic,mode:round.direction});
  });
  el('doneBonusBtn').addEventListener('click',function(){var round=state.today;startRound(round?{topic:round.topic,mode:round.direction}:{});});
  el('doneHomeBtn').addEventListener('click',renderHome);

  // ---------- Probe (test without help) ----------
  function testPool(){return C.pool(state,null,'write');}
  function openTestSetup(){
    var list=el('testHistory');list.textContent='';
    (state.testResults||[]).forEach(function(t){list.appendChild(h('p',{text:t.day.split('-').reverse().join('.')+': '+t.correct+' von '+t.total+' richtig'}));});
    if(!list.childNodes.length)list.appendChild(h('p',{class:'hint',text:'Noch keine Probe geschrieben.'}));
    text('testPreview',testPool().length+' Fragen aus deinen ausgewählten Themen stehen bereit.');
    showScreen(el('screen-test-setup'));
  }
  el('testModeBtn').addEventListener('click',openTestSetup);
  el('testSetupBackBtn').addEventListener('click',renderHome);
  el('beginTestBtn').addEventListener('click',function(){
    var ids=C.shuffled(testPool()).slice(0,Number(el('testCount').value)).map(function(q){return q.id;});
    if(!ids.length)return;
    state.today=null;saveState();activeTest={ids:ids,index:0,outcomes:[]};renderQuestion();
  });
  function nextTest(){
    activeTest.index++;
    if(activeTest.index<activeTest.ids.length){renderQuestion();return;}
    var outcomes=activeTest.outcomes,right=outcomes.filter(function(o){return o.correct;}).length;
    activeTest=null;
    C.addTestResult(state,{day:todayStr(),correct:right,total:outcomes.length});saveState();
    text('testScore',right+' von '+outcomes.length+' richtig');
    var share=right/outcomes.length,note=el('testScoreNote');note.textContent='';
    if(share>=.5)note.appendChild(stars(share===1?3:share>=.75?2:1));
    note.appendChild(document.createTextNode(share===1?' Perfekt!':share>=.75?' Sehr gut, fast alles!':share>=.5?' Gut angefangen – übe die Fehler.':'Schau dir die Themen noch einmal an – das wird!'));
    var list=el('testErrors');list.textContent='';
    var wrong=outcomes.filter(function(o){return !o.correct;});
    wrong.forEach(function(o){
      var q=CT.byId[o.id],item=h('div',{class:'tip-card'},[h('strong',{text:q.prompt})]);
      var graded=C.grade(q,o.values,state.config.caseSensitive);
      graded.rows.forEach(function(row){if(row.diff)item.appendChild(V.renderSpelling(row));});
      item.appendChild(h('p',{text:'Richtig: '+solutionText(q)}));
      list.appendChild(item);
    });
    el('testPracticeBtn').hidden=!wrong.length;
    el('testPracticeBtn').onclick=function(){startRound({ids:wrong.map(function(o){return o.id;}),mode:'write'});};
    showScreen(el('screen-test-result'));launchConfetti();playFanfareSound();
  }
  el('skipBtn').addEventListener('click',function(){if(activeTest&&!current.done)finishAnswer(false,null,null,[]);});
  el('testAgainBtn').addEventListener('click',openTestSetup);
  el('testResultHomeBtn').addEventListener('click',renderHome);

  abortSessionBtn.addEventListener('click',function(){
    if(screenQuestion.classList.contains('active')){activeTest=null;state.today=null;saveState();}
    if(screenStickers.classList.contains('active')||el('screen-achievements').classList.contains('active'))renderStatistics();
    else if(screenGameChoice.classList.contains('active'))el('gameChoiceBackBtn').click();
    else if(el('screen-lesson').classList.contains('active'))openTopic(currentTopic);
    else renderHome();
  });

  // ---------- Statistics ----------
  function renderTopicStatistics(container){
    container.textContent='';
    CT.TOPICS.forEach(function(topic){
      var p=C.topicProgress(state,topic.id);
      container.appendChild(h('div',{class:'topic-stat'},[h('span',{},[A.icon(topic.icon,'art-inline'),' '+topic.title]),progressBar(p.percent,topic.title),h('small',{text:p.percent+' % · '+p.seen+'/'+p.total+' geübt'})]));
    });
  }
  function renderStatistics(){
    var day=todayStr(),today=state.history[day]||{correct:0,wrong:0},week=0,total=0;
    Object.keys(state.history).forEach(function(date){var item=state.history[date],count=item.correct+item.wrong;total+=count;if(date>=C.addDays(day,-6)&&date<=day)week+=count;});
    text('statTime',duration(today.seconds||0));text('statRight',today.correct);text('statWrong',today.wrong);text('statWeek',week);text('statTotal',total);text('statGames',state.reward.gamesPlayed||0);
    var since=state.reward.gamesTrackedSince||day;text('statGamesSince','Erfasst seit '+since.slice(8,10)+'.'+since.slice(5,7)+'.'+since.slice(0,4));
    renderTopicStatistics(el('topicStatistics'));showScreen(el('screen-statistics'));
  }
  function renderBadges(container){
    container.textContent='';
    [3,7,14,30,60,100].forEach(function(n){var badge=h('span',{class:'badge'+(state.badges.indexOf(n)!==-1?'':' locked')});iconLabel(badge,n+' Tage',state.badges.indexOf(n)!==-1?'award':'lock');container.appendChild(badge);});
  }
  function renderAchievements(){text('achievementSummary',streakNow()+' Tage Lernserie · '+state.badges.length+' Abzeichen');renderBadges(el('achievementBadges'));showScreen(el('screen-achievements'));}
  function renderStickers(){
    text('stickerCountLine',state.stickers.length+' Sticker gesammelt!');var grid=el('stickerGrid');grid.textContent='';renderBadges(el('badgeRow'));
    state.stickers.forEach(function(s){var d=h('div',{class:'sticker',title:s.date,text:s.emoji});grid.appendChild(d);});
    showScreen(screenStickers);
  }
  function renderGameAvailability(){
    var plays=state.reward.availablePlays;text('gameAvailability',plays?plays+(plays===1?' Spiel freigeschaltet':' Spiele freigeschaltet'):'Verdiene dein nächstes Spiel mit einer Lernrunde.');
    ['Dino','Flappy','Tower','Gravity','Brick','Snake','Snow','Runner','Doodle','Tiles','Maze','Asteroid','Golf','Grab','Pinball','Merge','Harbor','Frog','Chicken','Kiosk'].forEach(function(name){el('choose'+name+'Btn').disabled=plays<1;});
  }
  el('navLearn').addEventListener('click',renderHome);
  el('navGames').addEventListener('click',function(){rewardGameChoiceOrigin=screenHome;showScreen(screenGameChoice);});
  el('navStatistics').addEventListener('click',renderStatistics);
  el('achievementsBtn').addEventListener('click',renderAchievements);el('achievementsBackBtn').addEventListener('click',renderStatistics);
  el('stickersBtn').addEventListener('click',renderStickers);el('stickersBackBtn').addEventListener('click',renderStatistics);

  // Match the header back action; never intercept a game's swipe controls.
  var edgeBackTouch=null;
  function canSwipeBack(){return !(arcade&&arcade.isFullscreen())&&abortSessionBtn.style.display!=='none'&&!document.querySelector('.modal-overlay.active');}
  document.addEventListener('touchstart',function(e){
    edgeBackTouch=null;
    if(!canSwipeBack()||e.touches.length!==1)return;
    var touch=e.touches[0],target=e.target;
    if(touch.clientX>32||target&&target.closest&&target.closest('input,textarea,select,[contenteditable="true"]'))return;
    edgeBackTouch={id:touch.identifier,x:touch.clientX,y:touch.clientY,time:performance.now(),screen:document.querySelector('.screen.active')};
  },{passive:true});
  ['gesturestart','gesturechange','gestureend'].forEach(function(event){document.addEventListener(event,function(e){if(e.cancelable)e.preventDefault();},{passive:false});});
  document.addEventListener('touchmove',function(e){
    if(e.touches.length>1){edgeBackTouch=null;if(e.cancelable)e.preventDefault();return;}
    if(!edgeBackTouch)return;
    if(e.touches.length!==1){edgeBackTouch=null;return;}
    var touch=e.touches[0],dx=touch.clientX-edgeBackTouch.x,dy=Math.abs(touch.clientY-edgeBackTouch.y);
    if(touch.identifier!==edgeBackTouch.id||dx<-8||dy>20&&dy>Math.abs(dx)*.7){edgeBackTouch=null;return;}
    if(dx>16&&dx>dy*2&&e.cancelable)e.preventDefault();
  },{passive:false});
  document.addEventListener('touchend',function(e){
    var start=edgeBackTouch;edgeBackTouch=null;
    if(!start||!canSwipeBack()||e.touches.length||start.screen!==document.querySelector('.screen.active'))return;
    var touch=Array.from(e.changedTouches).find(function(t){return t.identifier===start.id;});if(!touch)return;
    var dx=touch.clientX-start.x,dy=Math.abs(touch.clientY-start.y);
    if(dx<72||dy>dx*.45||performance.now()-start.time>900)return;
    if(e.cancelable)e.preventDefault();
    abortSessionBtn.click();
  },{passive:false});
  document.addEventListener('touchcancel',function(){edgeBackTouch=null;},{passive:true});

  function openModal(node){lastModalFocus=document.activeElement;node.classList.add('active');updateViewport();var focus=node.querySelector('input:not([hidden]),button');if(focus)focus.focus();}
  function closeModal(node){if(node===el('gameTimeOverlay')&&arcade&&arcade.hasTimeChoice()){arcade.endTimeChoice();return;}if(node===el('playerOverlay')&&!state.config.childName.trim())return;node.classList.remove('active');if(lastModalFocus && lastModalFocus.focus)lastModalFocus.focus();updateViewport();}
  document.addEventListener('keydown',function(e){
    var modal=document.querySelector('.modal-overlay.active');if(!modal)return;
    if(e.key==='Escape'){e.preventDefault();closeModal(modal);return;}
    if(e.key==='Tab'){var nodes=Array.from(modal.querySelectorAll('button,input,select,[tabindex="0"]')).filter(function(n){return !n.disabled && n.getClientRects().length>0;});if(!nodes.length)return;var first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}}
  });
  [pinOverlay,adminOverlay,profileOverlay,el('playerOverlay')].forEach(function(node){node.addEventListener('click',function(e){if(e.target===node)closeModal(node);});});
  gearBtn.addEventListener('click',function(){pinInput.value='';pinError.textContent='';openModal(pinOverlay);pinInput.focus();});
  pinClose.addEventListener('click',function(){closeModal(pinOverlay);});
  function submitPin(){if(pinInput.value===root.pin){closeModal(pinOverlay);openAdmin();}else{pinError.textContent='Falsche PIN. Versuche es noch einmal.';pinInput.value='';pinInput.focus();}}
  pinSubmit.addEventListener('click',submitPin);pinInput.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();submitPin();}});
  function selectProfile(id){state=root.profiles[id];root.activeProfileId=id;activeTest=null;state.today=null;saveState();renderHome();}
  function avatarSvg(input){
    var a=C.avatar(input),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 240 320');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    function shape(tag,attrs){var n=document.createElementNS(ns,tag);Object.keys(attrs).forEach(function(k){n.setAttribute(k,String(attrs[k]));});svg.appendChild(n);return n;}
    function path(d,fill,stroke,width){return shape('path',{d:d,fill:fill||'none',stroke:stroke||'none','stroke-width':width||3,'stroke-linecap':'round','stroke-linejoin':'round'});}
    function ellipse(cx,cy,rx,ry,fill){return shape('ellipse',{cx:cx,cy:cy,rx:rx,ry:ry,fill:fill});}
    function rect(x,y,w,h,fill,r){return shape('rect',{x:x,y:y,width:w,height:h,rx:r||0,fill:fill});}
    var suit={dinosaur:'#66a96f',astronaut:'#e9edf5',superhero:'#4186d4',halloween:'#70409d',pumpkin:'#ed963c',christmas:'#d64c62',easter:'#eae3f4'}[a.outfit];
    var dirndl=a.outfit==='dirndl',tracht=a.outfit==='tracht';
    var top=suit||(dirndl?'#ffffff':tracht?'#eef4fb':a.topColor),pants=suit||(dirndl?'#2f6db0':tracht?'#85552f':a.bottomColor);
    function shade(color,factor){return '#'+[1,3,5].map(function(i){return Math.max(0,Math.min(255,Math.round(parseInt(color.slice(i,i+2),16)*factor))).toString(16).padStart(2,'0');}).join('');}
    var topSeam=shade(top,.76),pantSeam=shade(pants,.72);
    ellipse(120,303,66,9,'#d9dce9');
    if(a.outfit==='superhero')path('M83 143 53 277Q120 250 187 277L157 143Z','#ed6b70');
    if(a.outfit==='dinosaur'){path('M155 208Q218 237 190 271L151 255Z','#66a96f');for(var i=0;i<4;i++)path('M'+(174+i*6)+' '+(225+i*9)+'l19 2-13 13Z','#b4d482');}
    var longHair=['long','waves','longCurls','shoulderCurls'].indexOf(a.hair)!==-1;
    if(a.hair==='shoulderCurls')path('M68 99Q59 49 120 47Q181 49 172 99C170 119 178 133 173 147Q170 159 157 155L83 155Q70 159 67 147C62 133 70 119 68 99Z',a.hairColor);
    else if(longHair){var hairEnd=a.hair==='long'?212:183;path('M65 96Q58 45 120 47Q182 45 175 96L183 '+hairEnd+'Q163 '+(hairEnd+20)+' 147 '+(hairEnd-1)+'L93 '+(hairEnd-1)+'Q76 '+(hairEnd+20)+' 57 '+hairEnd+'Z',a.hairColor);}
    if(a.hair==='waves')for(var side=0;side<2;side++)for(var i=0;i<4;i++)ellipse(side?173:67,102+i*24,15,23,a.hairColor);
    if(a.hair==='longCurls')for(var side=0;side<2;side++)for(var i=0;i<6;i++)ellipse((side?173:67)+(i%2?4:-3),88+i*19,16,17,a.hairColor);
    if(a.hair==='ponytail')path('M158 70Q199 59 195 109Q180 140 191 180Q156 170 162 119Z',a.hairColor);
    if(a.hair==='braids')for(var side=0;side<2;side++){for(var i=0;i<6;i++)ellipse((side?173:67)+(i%2?3:-3),116+i*13,11-i*.6,11,a.hairColor);rect(side?168:62,188,12,6,'#e98eaf',3);}
    if(a.hair==='bun'){ellipse(120,42,26,23,a.hairColor);path('M100 49Q120 38 140 49','none','#e5a0be',4);}
    if(a.outfit==='easter'){ellipse(98,42,15,35,suit);ellipse(142,42,15,35,suit);ellipse(98,42,7,25,'#e9aec8');ellipse(142,42,7,25,'#e9aec8');}
    var everyday=a.outfit==='everyday',short=everyday&&['shorts','sportshorts','culottes'].indexOf(a.bottom)!==-1,skirt=everyday&&['skirt','pleated','longskirt'].indexOf(a.bottom)!==-1;
    rect(88,220,28,68,a.skin,12);rect(124,220,28,68,a.skin,12);
    if(dirndl){
      path('M86 205H154L178 264Q120 280 62 264Z',pants);
      path('M92 214 76 264M106 218 100 270M134 218 140 270M148 214 164 264','none',shade(pants,.78),2);
    }else if(tracht){
      rect(86,213,68,30,pants,7);
      path('M86 234H118L117 262H82ZM122 234H154L158 262H123Z',pants);
      path('M84 255H116M124 255H156','none','#d9b56b',2);
    }else if(skirt){
      var hem=a.bottom==='longskirt'?280:258;
      path('M88 207H152L'+(a.bottom==='longskirt'?174:166)+' '+hem+'H'+(a.bottom==='longskirt'?66:74)+'Z',pants);
      if(a.bottom==='pleated')for(var i=0;i<5;i++)path('M'+(94+i*13)+' 222L'+(85+i*18)+' 256','none',pantSeam,2);
      if(a.bottom==='longskirt')path('M96 229 83 274M144 229 157 274','none',pantSeam,2);
    }else{
      var wide=everyday&&['wide','culottes'].indexOf(a.bottom)!==-1,slim=everyday&&a.bottom==='leggings';
      rect(86,215,68,25,pants,6);
      if(wide){path('M86 231H116L117 '+(short?262:284)+'H77ZM124 231H154L163 '+(short?262:284)+'H123Z',pants);}
      else {rect(slim?90:86,231,slim?25:31,short?24:53,pants,slim?9:6);rect(slim?125:123,231,slim?25:31,short?24:53,pants,slim?9:6);}
      if(everyday&&a.bottom==='cargo'){rect(83,245,26,20,pantSeam,3);rect(131,245,26,20,pantSeam,3);path('M87 251H105M135 251H153','none',pants,2);}
      if(everyday&&a.bottom==='sportshorts')path('M91 236v16M149 236v16','none','#fff6e9',4);
      if(everyday&&a.bottom==='jeans')path('M92 228q0 12 14 12M148 228q0 12-14 12M120 225v12','none',pantSeam,2);
    }
    if(a.bottom==='rainbow'&&everyday)for(var i=0;i<5;i++){rect(86,238+i*9,31,5,['#ee9a76','#e9ca6f','#7bbd98','#7caad9','#c889be'][i]);rect(123,238+i*9,31,5,['#ee9a76','#e9ca6f','#7bbd98','#7caad9','#c889be'][i]);}
    if(tracht){
      // Knee socks and Haferlschuhe: sturdy brown leather, turned-up toe, laced on the outer side.
      rect(89,265,26,18,'#8c9a80',4);rect(125,265,26,18,'#8c9a80',4);
      path('M96 266v15M102 266v15M108 266v15M132 266v15M138 266v15M144 266v15M89 267H115M125 267H151','none','#66755b',1.5);
      path('M86 280Q101 274 114 280Q120 286 119 294L116 298H84Q77 297 78 290Q79 283 86 280ZM154 280Q139 274 126 280Q120 286 121 294L124 298H156Q163 297 162 290Q161 283 154 280Z','#5a3420');
      path('M79 298H117M123 298H161','none','#2b170d',5);
      path('M81 293H116M124 293H159','none','#e2c48f',1.2);
      path('M84 283 97 281 100 290 87 292ZM156 283 143 281 140 290 153 292Z','#76492d');
      path('M86 283 99 287M85 288 98 283M154 283 141 287M155 288 142 283','none','#f1dcae',1.6);
    }else if(dirndl){
      rect(89,263,26,20,'#ffffff',4);rect(125,263,26,20,'#ffffff',4);
      path('M89 267H115M125 267H151','none','#cfd6e4',2);
      rect(81,280,37,19,'#2f2b33',9);rect(122,280,37,19,'#2f2b33',9);
      path('M87 285Q100 279 112 285M128 285Q140 279 153 285','none','#2f2b33',4);
      ellipse(110,285,2.5,2.5,'#d8dbe2');ellipse(130,285,2.5,2.5,'#d8dbe2');
    }else{
      var shoe={white:'#fafafa',red:'#d65864',yellow:'#e9ba46',purple:'#8364b7'}[a.shoes];
      rect(80,278,38,21,shoe,9);rect(122,278,38,21,shoe,9);path('M84 293H114M126 293H156','none','#b2afc5',3);
      if(a.shoes==='yellow'){rect(88,267,27,23,shoe,5);rect(125,267,27,23,shoe,5);}
    }
    // Arms and sleeves share one centreline; garment width covers shoulder skin.
    var longSleeves=!!suit||tracht||['longsleeve','sweater','hoodie','cardigan'].indexOf(a.top)!==-1,tank=everyday&&a.top==='tank';
    path('M87 159Q74 163 69 183L64 216 63 230M153 159Q166 163 171 183L176 216 177 230','none',a.skin,17);
    if(!tank){var sleeves=path(longSleeves?'M87 159Q74 163 69 183L64 216M153 159Q166 163 171 183L176 216':'M87 159Q74 163 69 183M153 159Q166 163 171 183','none',top,25);sleeves.setAttribute('data-avatar-part',longSleeves?'long-sleeves':'short-sleeves');}
    if(everyday&&a.top==='hoodie')path('M94 153Q120 170 146 153L140 140Q120 128 100 140Z',topSeam);
    path(tank?'M98 147H108Q120 160 132 147H142L151 216Q120 229 89 216Z':'M85 153Q120 133 155 153L163 211Q120 235 77 211Z',top);
    if(longSleeves)path('M56 214l16 3M168 217l16-3','none',topSeam,5);
    if(tracht){
      // Checked shirt, neckerchief, braces with breast band and edelweiss, flap of the leather trousers.
      path('M92 155V214M104 147V222M116 164V224M128 160V223M140 149V218M152 156V213M85 162H155M83 176H157M81 190H159M79 204H161','none','#5b93d1',1.6);
      path('M104 143 120 168 136 143Q120 152 104 143Z','#c6323c');
      path('M96 147 100 216M144 147 140 216','none','#6d4324',9);
      rect(95,175,50,17,'#6d4324',5);path('M99 179H141M99 188H141','none','#9dbb7c',1.5);
      for(var i=0;i<6;i++){var turn=i*Math.PI/3;ellipse(120+5*Math.cos(turn),183.5+5*Math.sin(turn),3,3,'#fbfbf4');}ellipse(120,183.5,2.6,2.6,'#e8b93c');
      path('M79 213Q120 225 161 213','none','#6d4324',7);
      path('M100 220Q120 225 140 220L137 240Q120 247 103 240Z','#754a29');
      path('M105 225Q120 229 135 225M106 236Q120 241 134 236','none','#9dbb7c',1.8);
      ellipse(104,222,2.6,2.6,'#e9dcc0');ellipse(136,222,2.6,2.6,'#e9dcc0');
    }
    if(dirndl){
      // Blouse with puffed sleeves, laced bodice and apron with the bow at the side.
      ellipse(79,166,17,15,'#ffffff');ellipse(161,166,17,15,'#ffffff');
      path('M68 177Q79 183 89 176M151 176Q161 183 172 177','none','#cfd6e4',3);
      path('M104 143Q108 166 120 166Q132 166 136 143Z',a.skin);
      path('M89 150 101 147Q104 180 120 180Q136 180 139 147L151 150 162 210Q120 229 78 210Z',pants);
      path('M101 147Q104 180 120 180Q136 180 139 147','none','#e9c778',2);
      path('M112 186 128 196M128 186 112 196M112 198 128 208M128 198 112 208','none','#e8ebf2',2);
      path('M97 213Q120 221 143 213L157 262Q120 272 83 262Z','#f3a6bd');
      path('M108 222 100 264M132 222 140 264','none','#d9789a',1.5);
      path('M78 209Q120 229 162 209','none','#c9557b',8);
      path('M147 217Q165 206 163 222Q160 228 147 219Q158 232 162 244M147 219Q146 233 150 246','none','#c9557b',4);
    }
    if(everyday&&a.top==='sweater'){path('M81 214Q120 229 159 214','none',topSeam,6);for(var i=0;i<9;i++)path('M'+(88+i*8)+' 215v6','none',top,1.5);}
    if(everyday&&a.top==='hoodie'){path('M106 153v23M134 153v23','none','#fff4df',2);path('M99 197 94 211Q120 220 146 211L141 197Z','none',topSeam,2);}
    if(everyday&&a.top==='polo'){path('M98 146 120 155 110 169ZM142 146 120 155 130 169Z',topSeam);path('M120 156v22','none',topSeam,2);ellipse(120,163,1.6,1.6,'#fff4df');ellipse(120,173,1.6,1.6,'#fff4df');}
    if(everyday&&a.top==='cardigan'){path('M107 145 120 170 133 145 134 218Q120 223 106 218Z','#fff3df');path('M104 146 116 173 115 219M136 146 124 173 125 219','none',topSeam,3);for(var i=0;i<3;i++)ellipse(128,181+i*13,2,2,topSeam);}
    if(everyday&&a.top==='stripes')for(var i=0;i<5;i++)path('M83 '+(165+i*10)+'H157','none',topSeam,4);
    if(everyday&&a.top==='rainbow')for(var i=0;i<5;i++)path('M92 '+(196+i*4)+'Q120 '+(160+i*4)+' 148 '+(196+i*4),'none',['#ed7d81','#e9b962','#88b88c','#73aad2','#a57db9'][i],4);
    if(everyday&&a.bottom==='overalls'){rect(99,178,42,47,pants,7);path('M95 148 105 190M145 148 135 190','none',pants,10);ellipse(105,188,3,3,'#e9c778');ellipse(135,188,3,3,'#e9c778');path('M109 201v12h22v-12Z','none',pantSeam,2);}
    if(a.outfit==='pumpkin'){path('M100 172l-7 12h14ZM140 172l-7 12h14ZM98 197Q120 213 142 197Z','#67453a');}
    if(a.outfit==='superhero')path('M120 163l21 13-21 27-21-27Z','#ffe082');
    if(a.outfit==='astronaut'){rect(102,169,36,31,'#7894b3',5);ellipse(112,180,3,3,'#82d3ca');ellipse(127,180,3,3,'#ed9a8c');}
    if(a.outfit==='christmas'){path('M80 209H160','none','#39445a',9);rect(114,203,14,13,'#f4cf77',2);}
    rect(108,129,24,25,a.skin,8);
    if(a.outfit==='astronaut')ellipse(120,99,64,63,'#e5edf7');
    ellipse(120,100,51,48,a.hair==='bald'?a.skin:a.hairColor);ellipse(70,106,8,12,a.skin);ellipse(170,106,8,12,a.skin);ellipse(120,106,47,46,a.skin);
    if(a.hair==='short'||a.hair==='ponytail'||a.hair==='bun')path('M72 102Q63 48 120 50Q179 48 168 103L152 77Q123 95 85 77Z',a.hairColor);
    if(a.hair==='bob'||longHair||a.hair==='braids'){
      path('M70 106Q59 48 120 48Q181 48 170 106L157 92Q134 88 120 66Q106 88 83 92Z',a.hairColor);
      if(a.hair==='bob'){path('M72 91Q62 116 69 139L87 137 82 92ZM168 91Q178 116 171 139L153 137 158 92Z',a.hairColor);}
      if(a.hair==='long'){
        // Back hair is behind the torso; two tapered locks lie over the shirt to the navel.
        path('M72 91Q65 138 78 169Q82 187 91 202Q102 207 105 195Q87 164 84 92ZM168 91Q175 138 162 169Q158 187 149 202Q138 207 135 195Q153 164 156 92Z',a.hairColor);
        path('M77 116Q77 163 96 196M163 116Q163 163 144 196','none','rgba(255,255,255,.14)',2);
      }
      if(a.hair==='waves')for(var side=0;side<2;side++)path(side?'M163 95Q179 117 166 134Q157 151 172 178':'M77 95Q61 117 74 134Q83 151 68 178','none',a.hairColor,14);
    }
    if(a.hair==='longCurls')for(var side=0;side<2;side++)for(var i=0;i<4;i++){ellipse(side?164:76,100+i*22,10,14,a.hairColor);path('M'+(side?165:75)+' '+(94+i*22)+'q-7 4 0 9','none','rgba(255,255,255,.16)',2);}
    if(a.hair==='shoulderCurls'){
      // Continuous, inward-falling waves rather than separate round curls or tufts.
      path('M76 91C70 108 82 121 77 136Q75 146 85 154Q94 158 98 149C84 143 90 132 87 123C80 112 85 99 85 92ZM164 91C170 108 158 121 163 136Q165 146 155 154Q146 158 142 149C156 143 150 132 153 123C160 112 155 99 155 92Z',a.hairColor);
      path('M78 103C78 118 86 121 83 134Q82 144 90 149M162 103C162 118 154 121 157 134Q158 144 150 149','none','rgba(255,255,255,.13)',1.5);
    }
    if(a.hair==='spiky')path('M72 91 70 58 86 64 92 42 108 58 125 36 136 59 157 49 160 69 174 66 167 99 146 78 116 86 85 78Z',a.hairColor);
    if(a.hair==='curls')for(var i=0;i<8;i++){var t=Math.PI+i*Math.PI/7;ellipse(120+45*Math.cos(t),89+30*Math.sin(t),14,14,a.hairColor);}
    path('M90 98q9-5 18 0M132 98q9-5 18 0','none',a.hairColor,3);
    ellipse(99,109,8,9,'#fff9f1');ellipse(141,109,8,9,'#fff9f1');ellipse(100,109,5,6,a.eyes);ellipse(140,109,5,6,a.eyes);ellipse(101,109,2,3,'#252437');ellipse(139,109,2,3,'#252437');ellipse(102,107,1.4,1.4,'white');ellipse(140,107,1.4,1.4,'white');
    if(a.gender==='female')path('M91 107l-4-3M149 107l4-3','none','#51445b',2);
    path('M120 112l-3 10h6','none','#a97d66',2);path('M108 132q12 10 24 0','none','#955768',3);
    if(a.glasses==='yes'){shape('rect',{x:84,y:101,width:29,height:22,rx:8,fill:'none',stroke:'#423f61','stroke-width':3});shape('rect',{x:127,y:101,width:29,height:22,rx:8,fill:'none',stroke:'#423f61','stroke-width':3});path('M113 109Q120 105 127 109M74 107H84M156 107H166','none','#423f61',3);}
    if(a.outfit==='halloween')path('M58 77Q120 60 182 77L158 88H81ZM87 73 119 10 151 73Z','#654183');
    if(a.outfit==='christmas'){path('M73 73Q93 15 156 53L174 73Z','#d64c62');path('M76 75H164','none','#fff5e5',13);ellipse(160,50,12,12,'#fff5e5');}
    a.accessory.forEach(function(v){
      if(v==='star')path('M120 175l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z','#f6d074');
      if(v==='bow')path('M143 69l-17-10v23l17-10 17 10V59Z','#ed80ac');
      if(v==='crown')path('M87 61 81 35 105 47 120 27 135 47 159 35 153 61Z','#edc260');
      if(v==='headphones'){path('M67 105V88a53 53 0 0 1 106 0v17','none','#585c83',7);rect(62,96,13,28,'#8b91c8',5);rect(165,96,13,28,'#8b91c8',5);}
      if(v==='wand'){path('M180 225l20-64','none','#825e9e',5);path('M203 144l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z','#f4cf76');}
      if(v==='herz'){
        // Gingerbread heart from the fair, hung around the neck on a ribbon.
        path('M101 141Q103 165 110 184M139 141Q137 165 130 184','none','#2f6db0',4);
        path('M120 229C101 217 86 204 86 192C86 176 109 172 120 186C131 172 154 176 154 192C154 204 139 217 120 229Z','#9a5a2a','#6b3a16',2);
        path('M120 223C104 212 91 202 91 192C91 181 109 178 120 192C131 178 149 181 149 192C149 202 136 212 120 223Z','none','#ffffff',2.6).setAttribute('stroke-dasharray','0.1 5');
        var lettering=shape('text',{x:120,y:204,'text-anchor':'middle','font-size':17,'font-weight':800,'font-family':'Snell Roundhand, Marker Felt, cursive',fill:'#fff',stroke:'#d9426a','stroke-width':3,'paint-order':'stroke'});
        lettering.textContent='Bärli';
        ellipse(101,190,2.4,2.4,'#f7a8c0');ellipse(139,190,2.4,2.4,'#f7a8c0');ellipse(120,214,2.4,2.4,'#8fd0f7');
      }
      if(v==='bag'){path('M89 151 159 225','none','#cf9d64',6);rect(131,208,39,36,'#dca573',9);path('M138 220H161','none','#946744',3);}
    });return svg;
  }
  function renderPlayerBadge(){
    profileBtn.textContent='';profileBtn.appendChild(makeIcon('user'));profileBtn.setAttribute('aria-label','Profil von '+(state.config.childName||'dir'));
    var button=el('homeAvatarBtn');button.textContent='';button.appendChild(avatarSvg(state.config.avatar));button.setAttribute('aria-label',(state.config.childName||'Mein Avatar')+' – Name und Avatar gestalten');
  }
  var avatarDraft=null,avatarInputs={};
  function openPlayerEditor(){
    avatarDraft=C.avatar(state.config.avatar);el('playerName').value=state.config.childName;el('playerError').textContent='';el('avatarFields').textContent='';avatarInputs={};
    var labels={gender:'Geschlecht',skin:'Hautfarbe',eyes:'Augenfarbe',hairColor:'Haarfarbe',hair:'Frisur',glasses:'Brille',top:'Oberteil',bottom:'Unterteil',shoes:'Schuhe',outfit:'Kostüme und saisonale Outfits',accessory:'Accessoires'};
    function preview(){el('avatarClothesHint').hidden=avatarDraft.outfit==='everyday';el('avatarPreview').textContent='';el('avatarPreview').appendChild(avatarSvg(avatarDraft));}
    Object.keys(C.AVATAR_OPTIONS).forEach(function(key){
      var field=document.createElement(key==='accessory'?'fieldset':'div');field.className='field';var label=document.createElement(key==='accessory'?'legend':'label');label.textContent=labels[key];label.setAttribute('for','avatar-'+key);field.appendChild(label);
      if(key==='eyes'){var eyePicker=document.createElement('input');eyePicker.type='color';eyePicker.id='avatar-eyes';eyePicker.className='avatar-eye-picker';eyePicker.value=avatarDraft.eyes;eyePicker.setAttribute('aria-label',labels.eyes);avatarInputs.eyes=eyePicker;function updateEyes(){if(/^#[0-9a-f]{6}$/i.test(eyePicker.value)){avatarDraft.eyes=eyePicker.value.toLowerCase();preview();}}eyePicker.addEventListener('input',updateEyes);eyePicker.addEventListener('change',updateEyes);field.appendChild(eyePicker);}
      else if(key==='accessory'){C.AVATAR_OPTIONS[key].forEach(function(o){var l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=avatarDraft.accessory.indexOf(o[0])!==-1;c.addEventListener('change',function(){avatarDraft.accessory=avatarDraft.accessory.filter(function(v){return v!==o[0];});if(c.checked)avatarDraft.accessory.push(o[0]);preview();});l.appendChild(c);l.appendChild(document.createTextNode(' '+o[1]));field.appendChild(l);});}
      else {var select=document.createElement('select');select.id='avatar-'+key;C.AVATAR_OPTIONS[key].forEach(function(o){var option=document.createElement('option');option.value=o[0];option.textContent=o[1];select.appendChild(option);});select.value=avatarDraft[key];avatarInputs[key]=select;select.addEventListener('change',function(){avatarDraft[key]=select.value;preview();});
        if(key==='top'||key==='bottom'){
          var row=document.createElement('div');row.className='garment-row';row.appendChild(select);
          var colorLabel=document.createElement('label'),picker=document.createElement('input');colorLabel.className='garment-color';colorLabel.textContent='Farbe';picker.type='color';picker.id='avatar-'+key+'Color';picker.value=avatarDraft[key+'Color'];picker.setAttribute('aria-label','Farbe für '+labels[key]);
          function updateColor(){if(/^#[0-9a-f]{6}$/i.test(picker.value)){avatarDraft[key+'Color']=picker.value;preview();}}
          picker.addEventListener('input',updateColor);picker.addEventListener('change',updateColor);avatarInputs[key+'Color']=picker;colorLabel.appendChild(picker);row.appendChild(colorLabel);field.appendChild(row);
        }else field.appendChild(select);}
      el('avatarFields').appendChild(field);
    });
    el('avatarSettings').scrollTop=0;var first=!state.config.childName.trim();el('playerClose').hidden=first;el('cancelPlayerBtn').hidden=first;text('playerTitle',first?'Willkommen! Wer bist du?':'Dein Name und Avatar');preview();openModal(el('playerOverlay'));
    // Do not open the keyboard immediately: show the full avatar first.
    el('savePlayerBtn').focus();
  }
  el('homeAvatarBtn').addEventListener('click',openPlayerEditor);
  el('editPlayerBtn').addEventListener('click',function(){closeModal(profileOverlay);openPlayerEditor();});
  el('playerClose').addEventListener('click',function(){closeModal(el('playerOverlay'));});el('cancelPlayerBtn').addEventListener('click',function(){closeModal(el('playerOverlay'));});
  el('playerForm').addEventListener('submit',function(e){e.preventDefault();var name=el('playerName').value.trim().slice(0,80);if(!name){text('playerError','Bitte gib deinen Namen ein.');el('playerName').focus();return;}state.config.childName=name;state.config.avatar=C.avatar(avatarDraft);saveState();closeModal(el('playerOverlay'));renderHome();});


  function renderProfiles(){
    adminProfileList.textContent='';Object.keys(root.profiles).forEach(function(id){
      var p=root.profiles[id],row=h('div',{class:'profile-add'});
      var b=h('button',{class:'secondary-btn',text:(p.config.childName||'Ohne Namen')+(id===root.activeProfileId?' ✓':'')});b.addEventListener('click',function(){selectProfile(id);openAdmin();});row.appendChild(b);
      if(Object.keys(root.profiles).length>1){var del=h('button',{class:'danger-btn',text:'Löschen'});del.addEventListener('click',function(){
        if(syncClient&&syncClient.connected(id)){alert('Trenne dieses Profil zuerst unter Geräte synchronisieren.');return;}
        if(!confirm('Profil und Lernfortschritt wirklich löschen?'))return;
        delete root.profiles[id];if(root.activeProfileId===id)selectProfile(Object.keys(root.profiles)[0]);saveState();openAdmin();});row.appendChild(del);}
      adminProfileList.appendChild(row);
    });
  }
  profileBtn.addEventListener('click',function(){profileList.textContent='';Object.keys(root.profiles).forEach(function(id){var b=h('button',{class:id===root.activeProfileId?'primary-btn':'secondary-btn',text:root.profiles[id].config.childName||'Ohne Namen'});b.addEventListener('click',function(){selectProfile(id);closeModal(profileOverlay);});profileList.appendChild(b);});openModal(profileOverlay);});
  profileClose.addEventListener('click',function(){closeModal(profileOverlay);});
  el('addProfileBtn').addEventListener('click',function(){var input=el('newProfileName'),name=input.value.trim();if(!name)return;var id='p'+Date.now();while(root.profiles[id])id+='x';root.profiles[id]=C.profile();root.profiles[id].config.childName=name;selectProfile(id);input.value='';openAdmin();});

  var tabs=Array.from(adminOverlay.querySelectorAll('[role=tab]'));
  function showTab(id,focus){tabs.forEach(function(t){var active=t.getAttribute('aria-controls')===id;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;t.classList.toggle('active',active);if(active && focus)t.focus();});adminOverlay.querySelectorAll('[role=tabpanel]').forEach(function(p){p.hidden=p.id!==id;p.classList.toggle('active',p.id===id);});}
  tabs.forEach(function(t,index){t.addEventListener('click',function(){showTab(t.getAttribute('aria-controls'));});t.addEventListener('keydown',function(e){var next=index;if(e.key==='ArrowRight')next=(index+1)%tabs.length;else if(e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;e.preventDefault();showTab(tabs[next].getAttribute('aria-controls'),true);});});

  function detailFor(q){
    function detail(r){return r?'Lernstufe '+r.box+' · '+r.correctCount+' richtig · '+r.wrongCount+' falsch':'noch nicht geübt';}
    text('wordDetail',q.prompt+'\nLösung: '+solutionText(q)+'\nAuswählen: '+detail(state.mcRecords[q.id])+'\nSchreiben: '+detail(state.records[q.id]));
  }
  function renderDashboard(){
    var seen=CT.QUESTIONS.filter(function(q){return state.records[q.id]||state.mcRecords[q.id];});
    text('learningSummary',seen.length+' von '+CT.QUESTIONS.length+' Fragen geübt');
    var correct=0,wrong=0;for(var i=0;i<7;i++){var item=state.history[C.addDays(todayStr(),-i)];if(item){correct+=item.correct;wrong+=item.wrong;}}
    text('historySummary','Letzte 7 Tage: '+(correct+wrong?Math.round(correct/(correct+wrong)*100)+' % richtig':'noch keine Antworten')+' · '+(correct+wrong)+' Antworten');
    var list=el('troubleList');list.textContent='';
    function errors(q){return ((state.records[q.id]||{}).wrongCount||0)+((state.mcRecords[q.id]||{}).wrongCount||0);}
    seen.filter(errors).sort(function(a,b){return errors(b)-errors(a);}).slice(0,10).forEach(function(q){var b=h('button',{class:'secondary-btn',text:q.prompt+' · '+errors(q)+' Fehler'});b.addEventListener('click',function(){detailFor(q);});list.appendChild(b);});
    if(!list.children.length)list.textContent='Noch keine Fehler.';
    renderTopicStatistics(el('topicProgressAdmin'));
    text('backupReminder',root.lastBackupDate?'Letzte Sicherung: '+root.lastBackupDate:'Noch keine Sicherung exportiert.');
  }
  function openAdmin(){
    renderProfiles();renderDashboard();var cfg=state.config,active=C.activeTopics(state);
    el('accentTheme').value=cfg.accentTheme;el('tasksPerDay').value=cfg.tasksPerDay;el('newFactsPerRound').value=cfg.newFactsPerRound;el('rewardEvery').value=cfg.rewardEvery;el('soundToggle').checked=cfg.sound;el('caseSensitive').checked=cfg.caseSensitive;
    var choices=el('topicChoices');choices.textContent='';CT.TOPICS.forEach(function(topic){var input=h('input',{type:'checkbox',value:topic.id});input.checked=active.indexOf(topic.id)!==-1;choices.appendChild(h('label',{},[input,' '+topic.title]));});
    el('newPin').value='';text('settingsMessage','');text('wordDetail','Tippe auf eine Frage, um den Lernstand zu sehen.');
    if(!adminOverlay.classList.contains('active')){showTab('adminPanelOverview');openModal(adminOverlay);}
  }
  closeAdmin.addEventListener('click',function(){closeModal(adminOverlay);renderHome();});
  function settingNumber(id,label,min,max){var n=Number(el(id).value);if(!Number.isInteger(n)||n<min||n>max)throw new Error('Bitte für „'+label+'“ eine Zahl von '+min+' bis '+max+' eingeben.');return n;}
  el('saveAdmin').addEventListener('click',function(){
    try{
      var selected=Array.from(el('topicChoices').querySelectorAll('input:checked')).map(function(i){return i.value;});if(!selected.length)throw new Error('Bitte mindestens ein Thema auswählen.');
      var cfg=Object.assign({},state.config,{accentTheme:el('accentTheme').value,tasksPerDay:settingNumber('tasksPerDay','Fragen pro Runde',1,30),newFactsPerRound:settingNumber('newFactsPerRound','Neue Fragen pro Runde',1,15),rewardEvery:settingNumber('rewardEvery','Lernminuten pro Spiel',1,100),topics:selected.length===CT.TOPICS.length?[]:selected,caseSensitive:el('caseSensitive').checked,sound:el('soundToggle').checked});
      if(cfg.rewardEvery!==state.config.rewardEvery)state.reward.totalEarned=Math.floor((state.reward.learnedSeconds||0)/(cfg.rewardEvery*60));
      state.config=cfg;state.today=null;saveState();closeModal(adminOverlay);renderHome();
    }catch(e){text('settingsMessage',e.message);}
  });
  el('savePinBtn').addEventListener('click',function(){var input=el('newPin');if(!/^\d{4}$/.test(input.value)){alert('Bitte genau vier Ziffern eingeben.');return;}root.pin=input.value;saveState();input.value='';alert('PIN gespeichert.');});
  function download(name,value){var blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);}
  el('exportBtn').addEventListener('click',function(){root.lastBackupDate=todayStr();saveState();download('musiclearn-backup-'+todayStr()+'.json',root);renderDashboard();});
  el('importBtn').addEventListener('click',function(){el('importFile').click();});
  el('importFile').addEventListener('change',function(){
    var input=el('importFile'),file=input.files[0];if(!file)return;
    if(syncClient&&Object.keys(root.profiles).some(function(id){return syncClient.connected(id);})){alert('Trenne vor einem vollständigen Sicherungsimport zuerst die verbundenen Profile.');input.value='';return;}
    if(file.size>20*1024*1024){alert('Datei ist zu groß (maximal 20 MB).');input.value='';return;}
    file.text().then(function(value){return C.validateRoot(JSON.parse(value));}).then(function(parsed){
      if(!confirm('Sicherung einspielen? Sie ersetzt alle Profile auf diesem Gerät.'))return;
      root=parsed;loadFailed=false;state=root.profiles[root.activeProfileId];saveState();closeModal(adminOverlay);renderHome();
    }).catch(function(e){alert('Import abgebrochen: '+e.message);}).finally(function(){input.value='';});
  });
  el('resetProgress').addEventListener('click',function(){
    if(syncClient&&syncClient.connected(root.activeProfileId)){alert('Trenne dieses Profil vor dem Zurücksetzen unter Geräte synchronisieren.');return;}
    if(!confirm('Lernfortschritt, Sticker und Spiele dieses Profils wirklich zurücksetzen? Exportiere vorher bei Bedarf eine Sicherung.'))return;
    var cfg=state.config;state=C.profile();state.config=cfg;root.profiles[root.activeProfileId]=state;saveState();renderHome();openAdmin();
  });

  function openRewardGameChoice(){
    if (!state.reward || state.reward.availablePlays < 1) return;
    rewardGameChoiceOrigin = screenDone.classList.contains('active') ? screenDone : screenHome;
    showScreen(screenGameChoice);
  }
  el('rewardBtn').addEventListener('click', openRewardGameChoice);
  el('doneRewardGameBtn').addEventListener('click', openRewardGameChoice);
  el('gameChoiceBackBtn').addEventListener('click', function(){
    if (rewardGameChoiceOrigin === screenDone){
      applyAccentTheme(state.config.accentTheme);
      if (document.activeElement && typeof document.activeElement.blur === 'function'){
        document.activeElement.blur();
      }
      showScreen(screenDone);
    } else {
      renderHome();
    }
    rewardGameChoiceOrigin = null;
  });


  var appRefreshBusy=false;
  function updateStatus(message){text('appUpdateStatus',message);el('appUpdateStatus').hidden=false;}
  function updateDeadline(promise,ms){
    var timer;return Promise.race([promise,new Promise(function(_,reject){timer=setTimeout(function(){reject(new Error('Zeitüberschreitung beim Aktualisieren. Bitte erneut versuchen.'));},ms);})]).finally(function(){clearTimeout(timer);});
  }
  function waitForAppWorker(registration){
    var worker=registration.installing||registration.waiting;
    if(!worker)return Promise.resolve(registration.active);
    return updateDeadline(new Promise(function(resolve,reject){
      function changed(){
        if(worker.state==='activated'){worker.removeEventListener('statechange',changed);resolve(worker);}
        else if(worker.state==='redundant'){worker.removeEventListener('statechange',changed);reject(new Error('Das App-Update konnte nicht installiert werden.'));}
      }
      worker.addEventListener('statechange',changed);if(worker.state==='installed')worker.postMessage({type:'SKIP_WAITING'});changed();
    }),20000);
  }
  function refreshWorkerAssets(worker){
    return updateDeadline(new Promise(function(resolve,reject){
      var channel=new MessageChannel();channel.port1.onmessage=function(event){channel.port1.close();if(event.data&&event.data.ok)resolve();else reject(new Error('Die App-Dateien konnten nicht vollständig geladen werden. Bitte Verbindung prüfen und erneut versuchen.'));};
      worker.postMessage({type:'REFRESH_APP'},[channel.port2]);
    }),25000);
  }
  async function refreshApp(){
    if(appRefreshBusy)return;
    appRefreshBusy=true;el('refreshAppBtn').disabled=true;el('refreshAppBtn').setAttribute('aria-busy','true');
    updateStatus('App wird aktualisiert …');
    try{
      if(location.protocol!=='http:'&&location.protocol!=='https:')throw new Error('Öffne die App über ihre Webadresse, um sie zu aktualisieren.');
      var page=new URL(location.href),markup=await updateDeadline(fetch(page.href,{cache:'reload'}).then(function(response){if(!response.ok)throw new Error('Der App-Server ist gerade nicht erreichbar. Bitte später erneut versuchen.');return response.text();}),15000);
      if(!/<html[\s>]/i.test(markup)||!markup.includes('id="appVersion"'))throw new Error('Der Server liefert noch keine passende App-Version. Bitte die Bereitstellung prüfen.');
      if('serviceWorker' in navigator){
        var registration=await navigator.serviceWorker.register('sw.js',{updateViaCache:'none'});
        await updateDeadline(registration.update(),15000);var worker=await waitForAppWorker(registration);
        if(!worker)throw new Error('Die Offline-App ist noch nicht bereit. Bitte erneut versuchen.');
        await refreshWorkerAssets(worker);
      }else{
        // LAN HTTP has no service worker: refresh the browser's HTTP cache directly.
        var parsed=new DOMParser().parseFromString(markup,'text/html'),resources=Array.from(parsed.querySelectorAll('script[src],link[rel="stylesheet"],link[rel="manifest"],link[rel="icon"],link[rel="apple-touch-icon"]')).map(function(node){return new URL(node.getAttribute('src')||node.getAttribute('href'),page);}).filter(function(url){return url.origin===page.origin;});
        await updateDeadline(Promise.all(resources.map(async function(url){var asset=await fetch(url.href,{cache:'reload'});if(!asset.ok)throw new Error('Die App-Dateien konnten nicht vollständig geladen werden.');await asset.arrayBuffer();})),20000);
      }
      updateStatus('Aktualisiert. App wird neu geladen …');
      page.searchParams.set('_app_refresh',String(Date.now()));location.replace(page.href);
    }catch(error){updateStatus(error.message&&/^(?:Der |Die |Das |Öffne |Zeitüberschreitung)/.test(error.message)?error.message:'Aktualisieren nicht möglich. Bitte Internet- oder Heimnetzverbindung prüfen und erneut versuchen.');}
    finally{appRefreshBusy=false;el('refreshAppBtn').disabled=false;el('refreshAppBtn').setAttribute('aria-busy','false');}
  }
  el('refreshAppBtn').addEventListener('click',refreshApp);

  // The games live in arcade/runtime.js; this app only passes its host object.
  arcade=ArcadeRuntime.create(arcadeHost);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)syncAll();});

  // Keep fields and buttons above the on-screen keyboard of tablets and phones.
  function updateViewport(){
    var viewport=window.visualViewport,active=document.activeElement,editing=!!active&&/^(INPUT|TEXTAREA)$/.test(active.tagName);
    var standalone=navigator.standalone===true||!!(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches);
    var modal=document.querySelector('.modal-overlay.active'),style=document.documentElement.style;
    var usable=viewport&&viewport.height>0&&(!viewport.scale||viewport.scale===1);
    document.body.classList.toggle('standalone-app',standalone);
    document.body.classList.toggle('short-view',!!usable&&!modal&&viewport.height<500);
    style.setProperty('--modal-height',modal&&usable?Math.round(viewport.height)+'px':standalone?'100vh':'100dvh');
    style.setProperty('--modal-top',modal&&usable?Math.round(viewport.offsetTop||0)+'px':'0px');
    style.setProperty('--app-height',usable&&editing&&!modal?Math.round(viewport.height)+'px':standalone?'100vh':'100dvh');
    if(usable&&editing)requestAnimationFrame(function(){if(document.activeElement===active&&active.scrollIntoView)active.scrollIntoView({block:'center'});if(!modal&&window.scrollY)window.scrollTo(0,0);});
  }
  function settleViewport(){updateViewport();setTimeout(updateViewport,300);setTimeout(updateViewport,800);if(arcade)arcade.resize();}
  window.addEventListener('resize',function(){updateViewport();arcade.resize();});
  window.addEventListener('orientationchange',settleViewport);
  window.addEventListener('pageshow',settleViewport);
  document.addEventListener('focusin',function(){setTimeout(updateViewport,250);});
  document.addEventListener('focusout',function(){requestAnimationFrame(updateViewport);});
  if(window.visualViewport)window.visualViewport.addEventListener('resize',updateViewport);
  if(window.ResizeObserver){new window.ResizeObserver(arcade.resizeSnow).observe(el('snowWrap'));new window.ResizeObserver(arcade.resizeExtra).observe(el('tilesWrap'));}

  function recordAnswer(id,correct,elapsed,day,direction,options){
    elapsed=Math.max(0,Math.min(86400000,Math.round(elapsed)));
    var learn=C.learnSeconds(correct,elapsed);
    var gained=C.result(state,id,correct,elapsed,day,direction,Object.assign({learn:learn},options));
    if(syncClient&&syncClient.push(root.activeProfileId,{type:'answer',card:id,correct:!!correct,elapsed:elapsed,learn:learn,day:day,direction:direction}))return 0;
    return gained;
  }
  function recordMiss(learn,day){
    C.miss(state,day,learn);
    if(syncClient)syncClient.push(root.activeProfileId,{type:'miss',learn:learn,day:day});
  }
  function duration(seconds){var m=Math.floor(seconds/60);return (m?m+' Min. ':'')+seconds%60+' Sek.';}
  function scheduleSync(){
    if(!syncClient||syncTimer)return;
    syncTimer=setTimeout(function(){syncTimer=null;syncAll();},500);
  }
  function syncAll(){
    if(!syncClient||staleData)return;
    Object.keys(root.profiles).forEach(function(id){if(syncClient.connected(id))syncClient.flush(id).catch(function(){});});
  }
  function syncLabel(status){return status.error||status.busy?' '+(status.error||'Wird synchronisiert …'):status.pending?status.pending+' Änderungen warten auf den Pi':status.connected?'Mit Pi synchronisiert'+(status.pool?' · '+status.pool+' Spiele im Pool':''):'Noch nicht verbunden';}
  function renderSync(){
    var s=syncClient?syncClient.status(root.activeProfileId):{connected:false,error:'Synchronisierung ist in dieser Umgebung nicht verfügbar.'};
    el('syncSetup').hidden=s.connected;el('syncConnected').hidden=!s.connected;text('syncStatus',syncLabel(s));
    text('homeSyncBtn',syncLabel(s));el('homeSyncBtn').hidden=!s.connected;
    ['syncCreateBtn','syncJoinBtn','syncNowBtn','syncPairBtn','syncReserveBtn','syncDisconnectBtn'].forEach(function(id){el(id).disabled=!syncClient||!!s.busy||syncActionBusy;});
    if(!s.connected)return;
    text('syncWallet',s.wallet+' '+(s.wallet===1?'Spiel':'Spiele')+' auf diesem Gerät reserviert · '+s.pool+' '+(s.pool===1?'Spiel':'Spiele')+' im gemeinsamen Pool.');
    text('syncReserveBtn',s.reserve?'Spiele auf diesem Gerät freigeben':'Ein Spiel hier bereitstellen');
    el('syncDevices').textContent='';s.devices.forEach(function(device){
      var row=document.createElement('div'),label=document.createElement('span');row.className='sync-device';label.textContent=device.name+(device.id===s.deviceId?' (dieses Gerät)':'')+' · '+device.balance+' reserviert';row.appendChild(label);
      if(device.id!==s.deviceId){var button=document.createElement('button');button.type='button';button.className='secondary-btn';button.textContent='Trennen';button.addEventListener('click',function(){if(confirm('Verbindung zu '+device.name+' widerrufen? Ein dort reserviertes Spiel wird nicht erneut vergeben, da es bereits offline verbraucht sein könnte.'))syncAction(function(){return syncClient.revoke(root.activeProfileId,device.id);});});row.appendChild(button);}el('syncDevices').appendChild(row);
    });
  }
  async function syncAction(action){
    if(syncActionBusy)return;syncActionBusy=true;renderSync();text('syncStatus','Wird verbunden …');var failure=null;
    try{await action();}catch(error){failure=error.message;}
    finally{syncActionBusy=false;renderSync();if(failure)text('syncStatus',failure);}
  }
  function openSync(){closeModal(profileOverlay);if(!el('syncDeviceName').value)el('syncDeviceName').value=/iPhone/i.test(navigator.userAgent||'')?'Mein iPhone':/iPad/i.test(navigator.userAgent||'')||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'Mein iPad':'Mein Browser';el('syncPairCode').hidden=true;renderSync();showScreen(el('screen-sync'));}
  el('openSyncBtn').addEventListener('click',openSync);el('homeSyncBtn').addEventListener('click',openSync);el('syncBackBtn').addEventListener('click',renderHome);
  el('syncCreateBtn').addEventListener('click',function(){if(!syncClient)return;var id=root.activeProfileId;syncAction(function(){return syncClient.connect(id,null,el('syncDeviceName').value.trim()||'Mein Gerät');});});
  el('syncJoinBtn').addEventListener('click',function(){if(!syncClient||!el('syncPairInput').value.trim())return;if(!confirm('Das aktuelle Profil auf diesem Gerät durch den verbundenen Lernstand ersetzen? Eine lokale Sicherung wird vorher angelegt.'))return;var id=root.activeProfileId;syncAction(function(){return syncClient.connect(id,el('syncPairInput').value.trim(),el('syncDeviceName').value.trim()||'Mein Gerät');});});
  el('syncNowBtn').addEventListener('click',function(){syncAction(function(){return syncClient.flush(root.activeProfileId);});});
  el('syncPairBtn').addEventListener('click',function(){syncAction(async function(){var result=await syncClient.pair(root.activeProfileId);text('syncPairCode',result.code+' · 10 Minuten gültig');el('syncPairCode').hidden=false;});});
  el('syncReserveBtn').addEventListener('click',function(){syncAction(function(){return syncClient.reserve(root.activeProfileId,!syncClient.status(root.activeProfileId).reserve);});});
  el('syncDisconnectBtn').addEventListener('click',function(){if(!confirm('Dieses Gerät trennen? Dein Lernstand bleibt lokal. Unverbrauchte Spiele werden an den Pi zurückgegeben.'))return;syncAction(function(){return syncClient.disconnect(root.activeProfileId);});});
  if(window.SachSync&&window.fetch&&window.crypto&&window.crypto.getRandomValues){
    syncClient=window.SachSync.create({C:C,storage:localStorage,crypto:window.crypto,fetch:window.fetch.bind(window),AbortController:window.AbortController,setTimeout:function(fn,ms){return setTimeout(fn,ms);},clearTimeout:function(timer){clearTimeout(timer);},root:function(){return root;},save:storeState,
      deferProfile:function(){return arcade.isPlaying();},
      changed:function(id){if(id!==root.activeProfileId)return;renderSync();if(screenHome.classList.contains('active'))renderHome();else if(el('screen-statistics').classList.contains('active'))renderStatistics();}
    });
    window.addEventListener('online',syncAll);
    function pollSync(){if(!document.hidden)syncAll();setTimeout(pollSync,20000);}setTimeout(pollSync,1000);
  }
  renderSync();
  renderHome();
  settleViewport();
  // Never overwrite what another tab saved: reload as soon as this one is used again.
  function reloadIfStale(){if(staleData&&!document.hidden)location.reload();}
  window.addEventListener('storage',function(e){if(e.key===ROOT_KEY&&e.newValue!==null)staleData=true;});
  window.addEventListener('focus',reloadIfStale);
  document.addEventListener('visibilitychange',reloadIfStale);
  document.addEventListener('pointerdown',reloadIfStale,true);
  // Demo games are free, so they only start on the developer's own computer, never on the Pi.
  var demoMatch=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&location.search.match(/[?&]demo=(flappy|tower|gravity|brick|snake|snow|runner|doodle|tiles|maze|asteroid|golf|grab|pinball|merge|harbor|frog|chicken|kiosk)(?:&|$)/);
  if(demoMatch)arcade.startDemo(demoMatch[1]);
  if(!demoMatch&&!loadFailed&&!state.config.childName.trim())openPlayerEditor();
  if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(function(){});
  if(new URLSearchParams(location.search).has('_app_refresh')&&window.history){var cleanUrl=new URL(location.href);cleanUrl.searchParams.delete('_app_refresh');window.history.replaceState(null,'',cleanUrl.href);}
})();
