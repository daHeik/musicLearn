/* Arcade runtime: the games and their lifecycle (credits, time, attempts, records,
   pause, canvas, input, seasons). Edit in arcade-core, then run sync.py.
   The app passes one host object; the runtime never touches storage or the network.
     profile  id(), reward(), save(), themeColor()
     credits  spend()                 take one credit away
              win(day,amount)         add a prize; the app and its server allow one per day
     policy   timeExtension, maxScore, durationMs(kind), maxAttempts(kind), mergeJar (optional)
     look     colours and art that differ between apps
     strings  towerBanner, help{kind:text}
     ui       el, text, iconHref, showScreen, home, chooseGame, openModal, closeModal,
              confetti, clearConfetti, soundPinball, soundCorrect, soundWrong, soundFanfare */
(function(global){
  'use strict';
  function create(arcadeHost){
  var GAME_DURATION_MS=3*60*1000,GAME_MAX_ATTEMPTS=3;
  var ui=arcadeHost.ui,el=ui.el,text=ui.text,showScreen=ui.showScreen,renderHome=ui.home,openRewardGameChoice=ui.chooseGame;
  var openModal=ui.openModal,closeModal=ui.closeModal,launchConfetti=ui.confetti,clearConfetti=ui.clearConfetti;
  var playPinballSound=ui.soundPinball,playCorrectSound=ui.soundCorrect,playWrongSound=ui.soundWrong,playFanfareSound=ui.soundFanfare;
  var saveState=arcadeHost.profile.save;
  var XM=VocabArcade.xmas; // Christmas paint kit from arcade-extra.js
  // Profile switch, import and sync replay replace the reward object: always ask the app.
  var state={get reward(){return arcadeHost.profile.reward();}};
  var gameTime=el('gameTime');
  var gameAttempts=el('gameAttempts');
  var gameScore=el('gameScore');
  var gameLevel=el('gameLevel');
  var gameStars=el('gameStars');
  var gameCombo=el('gameCombo');
  var gameWrap=el('gameWrap');
  var gameOverlay=el('gameOverlay');
  var gameOverlayTitle=el('gameOverlayTitle');
  var gameOverlayText=el('gameOverlayText');
  var gameAgainBtn=el('gameAgainBtn');
  var gameHomeBtn=el('gameHomeBtn');
  var flappyTime=el('flappyTime');
  var flappyAttempts=el('flappyAttempts');
  var flappyScore=el('flappyScore');
  var flappyBest=el('flappyBest');
  var flappyWrap=el('flappyWrap');
  var flappyOverlay=el('flappyOverlay');
  var flappyOverlayTitle=el('flappyOverlayTitle');
  var flappyOverlayText=el('flappyOverlayText');
  var flappyAgainBtn=el('flappyAgainBtn');
  var flappyHomeBtn=el('flappyHomeBtn');
  var towerTime=el('towerTime');
  var towerAttempts=el('towerAttempts');
  var towerScore=el('towerScore');
  var towerBest=el('towerBest');
  var towerWrap=el('towerWrap');
  var towerOverlay=el('towerOverlay');
  var towerOverlayTitle=el('towerOverlayTitle');
  var towerOverlayText=el('towerOverlayText');
  var towerAgainBtn=el('towerAgainBtn');
  var towerHomeBtn=el('towerHomeBtn');
  var screenGame=el('screen-game');
  var screenFlappy=el('screen-flappy');
  var screenTower=el('screen-tower');
  var gameCanvas=el('gameCanvas');
  var gameCtx=gameCanvas.getContext('2d');
  var flappyCanvas=el('flappyCanvas');
  var flappyCtx=flappyCanvas.getContext('2d');
  var towerCanvas=el('towerCanvas');
  var towerCtx=towerCanvas.getContext('2d');
  function gameDurationMs(g){return arcadeHost.policy.durationMs(g&&g.kind)+(g&&g.bonusMs||0);}
  function gameBudgetElapsedMs(g){return gameElapsedMs(g)-(g&&g.timeBudgetStartMs||0);}
  var gameTimeChoice=null;
  function gameElapsedMs(g){return g&&g.playTimeMs||0;}
  function gameTimeStamp(g){return (g&&g.startedAt||0)+gameElapsedMs(g);}
  function finishGameTime(g){
    if(!g||!g.active||g.waitingForTimeChoice)return;
    var wasRunning=g.running;
    if(g===rewardGame)finishRewardGame('Drei Minuten geschafft!','Super gespielt!');
    else if(g===flappyGame)finishFlappyGame('Drei Minuten geschafft!','Super geflattert!');
    else if(g===towerGame)finishTowerGame('Drei Minuten geschafft!','Super gebaut!');
    else if(g===gravityGame)finishGravityGame('Drei Minuten geschafft!');
    else finishArcadeGame(g.kind,gameDurationMs(g)===300000?'Fünf Minuten geschafft!':g.bonusMs?'Zeit geschafft!':'Drei Minuten geschafft!');
    offerGameTimeChoice(g,wasRunning);
  }
  function activeGameStep(g,dt){
    if(!g||!g.running||g.pausedAt!=null)return 0;
    var duration=gameDurationMs(g);
    var used=Math.min(Math.max(0,dt),(duration-gameBudgetElapsedMs(g))/1000);
    g.playTimeMs=gameElapsedMs(g)+used*1000;
    if(gameBudgetElapsedMs(g)>=duration-.00001){g.playTimeMs=(g.timeBudgetStartMs||0)+duration;finishGameTime(g);return 0;}
    return used;
  }
  function simulateGameFrame(g,now,update){
    if(gameBudgetElapsedMs(g)>=gameDurationMs(g)){finishGameTime(g);return 0;}
    var dt=Math.min(.25,Math.max(0,(now-g.lastFrame)/1000));g.lastFrame=now;
    // Consume ordinary slow frames in small physics steps; never charge time
    // while waiting, paused or hidden. Long stalls have a bounded catch-up.
    for(var left=dt;left>1e-8&&g.active&&g.running;left-=1/60)update(Math.min(left,1/60));
    return dt;
  }

  // ---------- Dino reward game ----------
  var rewardGame = null;
  var rewardGameFrame = null;

  function consumeRewardPlay(game){
    if (game.rewardConsumed) return true;
    if (!state.reward || state.reward.availablePlays < 1) return false;
    arcadeHost.credits.spend();
    state.reward.gamesPlayed=(state.reward.gamesPlayed||0)+1;
    var kind=game===rewardGame?'dino':timedGameKind(game),news=ArcadeRecords.NEWS[kind];
    if(news)state.reward[ArcadeRecords.seenKey(kind)]=news.rev;
    game.rewardConsumed = true;
    saveState();
    return true;
  }
  // "NEU" and "UPDATE" on the game list, until this child has played the game.
  function renderGameBadges(){
    Object.keys(ArcadeRecords.NEWS).forEach(function(kind){
      var button=el('choose'+kind.charAt(0).toUpperCase()+kind.slice(1)+'Btn'),label=ArcadeRecords.badge(state.reward,kind),node=button.querySelector('.game-badge');
      if(!label){if(node)node.remove();return;}
      if(!node){node=document.createElement('span');button.appendChild(node);}
      node.className='game-badge'+(label==='NEU'?' is-new':'');node.textContent=label;
    });
  }
  function nightHalloween(){return arcadeHost.look.nightHalloween&&currentGameSeason()==='halloween';}
  // With a time extension the shared time-up path offers it; otherwise the game ends here.
  function timeLimit(g,ended){if(arcadeHost.policy.timeExtension)finishGameTime(g);else ended();}
  function maxAttempts(kind){return arcadeHost.policy.maxAttempts(kind);}

  function updatePlayAgainButton(button, isDemo){
    var remaining = state.reward ? state.reward.availablePlays : 0;
    button.textContent = 'Nochmal spielen (' + remaining + ' übrig)';
    button.style.display = !isDemo && remaining > 0 ? 'block' : 'none';
  }

  function formatGameTime(ms){
    var seconds = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, '0');
  }

  function rewardGameDifficulty(elapsedMs){
    var level = Math.min(6, Math.floor(elapsedMs / 20000) + 1);
    var index = level - 1;
    return {
      level:level,
      speed:[250, 300, 350, 400, 450, 500][index],
      spawnBase:[1.08, 1.00, 0.94, 0.88, 0.82, 0.76][index],
      spawnJitter:[0.82, 0.78, 0.74, 0.70, 0.66, 0.62][index],
      closePairChance:[0.12, 0.18, 0.25, 0.32, 0.39, 0.46][index],
      closeGapBase:[0.92, 0.88, 0.84, 0.80, 0.76, 0.72][index],
      closeGapJitter:0.10,
      doubleChance:[0, 0.05, 0.14, 0.24, 0.34, 0.44][index],
      flyingChance:[0, 0, 0.10, 0.16, 0.22, 0.28][index],
      collectibleChance:[0.12, 0.14, 0.16, 0.18, 0.20, 0.22][index],
      minHeight:[28, 30, 32, 35, 38, 40][index],
      maxHeight:[47, 50, 54, 58, 62, 65][index]
    };
  }

  function rewardGameScore(){
    if (!rewardGame) return 0;
    var elapsed = rewardGame.startedAt ? gameElapsedMs(rewardGame) : 0;
    var survivalPoints = Math.floor(elapsed / 1000);
    return survivalPoints + rewardGame.bonusScore;
  }

  function setHudText(node,value){value=String(value);if(node.textContent!==value)node.textContent=value;}

  function updateGameHud(){
    if (!rewardGame) return;
    var elapsed = rewardGame.startedAt ? gameElapsedMs(rewardGame) : 0;
    var remaining = GAME_DURATION_MS - gameBudgetElapsedMs(rewardGame);
    var difficulty = rewardGameDifficulty(elapsed);
    setHudText(gameTime, formatGameTime(remaining));
    setHudText(gameAttempts, "Versuch: " + Math.min(rewardGame.attempts + 1, rewardGame.maxAttempts) +
      "/" + rewardGame.maxAttempts);
    setHudText(gameScore, "Punkte: " + rewardGameScore() + " · Rekord: " + state.reward.bestDinoScore);
    setHudText(gameLevel, "Stufe: " + difficulty.level + "/6");
    var superRemaining = Math.max(0, rewardGame.superUntil - gameTimeStamp(rewardGame));
    setHudText(gameStars, superRemaining
      ? "Sterne: " + rewardGame.stars + " · Super: " + Math.ceil(superRemaining / 1000) + " s"
      : "Sterne: " + rewardGame.stars + " · Super " + rewardGame.powerStars + "/3");
    setHudText(gameCombo, "Combo ×" + rewardGame.multiplier + " (" + rewardGame.combo + ")");
  }

  function resetGameAttempt(){
    if (!rewardGame) return;
    rewardGame.dino = { x:58, y:188, w:34, h:38, vy:0, grounded:true };
    rewardGame.obstacles = [];
    rewardGame.collectibles = [];
    rewardGame.spawnIn = 1.15;
    rewardGame.compactNext = false;
    rewardGame.combo = 0;
    rewardGame.multiplier = 1;
    rewardGame.superUntil = 0;
  }

  function startRewardGame(){
    if (!state.reward || state.reward.availablePlays < 1) return;
    gameAgainBtn.style.display = 'none';

    rewardGame = {
      active:true,
      running:false,
      awaitingStart:true,
      rewardConsumed:false,
      startedAt:null,
      lastFrame:performance.now(),
      attempts:0,
      maxAttempts:GAME_MAX_ATTEMPTS,
      passed:0,
      bonusScore:0,
      combo:0,
      bestCombo:0,
      multiplier:1,
      stars:0,
      powerStars:0,
      superUntil:0,
      eggCollected:false,
      eggSpawned:false,
      timeExpired:false,
      obstacles:[],
      collectibles:[],
      clouds:[{ x:65, y:48 }, { x:225, y:76 }, { x:355, y:105 }],
      spawnIn:1.15,
      dino:null
    };
    resetGameAttempt();
    gameOverlayTitle.textContent = 'Bereit?';
    gameOverlayText.textContent = 'Tippe zum Springen.'+keyboardHint('Am Rechner: Leertaste.')+landscapeHint();
    gameOverlay.hidden = false;legacyLeaders('dino',rewardGame,true);
    showScreen(screenGame);
    updateGameHud();
    drawRewardGame();
    rewardGameFrame = requestAnimationFrame(runRewardGame);
  }

  function beginRewardGame(){
    if (!rewardGame || !rewardGame.active || !rewardGame.awaitingStart) return false;
    if (!consumeRewardPlay(rewardGame)) return false;
    rewardGame.startedAt = Date.now();
    rewardGame.awaitingStart = false;
    rewardGame.running = true;
    rewardGame.lastFrame = performance.now();
    gameOverlay.hidden = true;
    return true;
  }

  function jumpRewardDino(){if(rewardGame&&rewardGame.pausedAt!=null)return;
    if (!rewardGame || !rewardGame.active) return;
    if (rewardGame.awaitingStart && !beginRewardGame()) return;
    if (!rewardGame.running) return;
    var dino = rewardGame.dino;
    if (dino.grounded){
      dino.vy = -475;
      dino.grounded = false;
    }
  }

  function gameRectanglesOverlap(a, b){
    var margin = 4;
    return a.x + margin < b.x + b.w &&
      a.x + a.w - margin > b.x &&
      a.y + margin < b.y + b.h &&
      a.y + a.h - margin > b.y;
  }

  function crashRewardDino(){
    if (!rewardGame || !rewardGame.running) return;
    rewardGame.running = false;
    rewardGame.attempts++;
    rewardGame.combo = 0;
    rewardGame.multiplier = 1;
    rewardGame.superUntil = 0;
    updateGameHud();
    playWrongSound();

    if (rewardGame.attempts >= rewardGame.maxAttempts){
      finishRewardGame(rewardGame.maxAttempts === GAME_MAX_ATTEMPTS ? "Drei Versuche gespielt!" : "Bonus-Versuch gespielt!",
        "Stark gelaufen — deine nächste Belohnung wartet beim nächsten Lernziel.");
      return;
    }
    if (rewardGame.timeExpired || gameBudgetElapsedMs(rewardGame) >= GAME_DURATION_MS){
      rewardGame.timeExpired = true;
      timeLimit(rewardGame,function(){finishRewardGame("Zeit geschafft!","Dein letzter laufender Versuch ist jetzt beendet—super gespielt!");});
      return;
    }

    gameOverlayTitle.textContent = "Autsch! Noch " + (rewardGame.maxAttempts - rewardGame.attempts) +
      (rewardGame.maxAttempts - rewardGame.attempts === 1 ? " Versuch" : " Versuche");
    gameOverlayText.textContent = "Gleich geht es weiter …";
    gameOverlay.hidden = false;legacyLeaders('dino',rewardGame,false);
    var currentGame = rewardGame;
    setTimeout(function(){
      if (rewardGame !== currentGame || !rewardGame.active) return;
      if (gameBudgetElapsedMs(rewardGame) >= GAME_DURATION_MS){
        rewardGame.timeExpired = true;
        timeLimit(rewardGame,function(){finishRewardGame("Zeit geschafft!","Nach drei Minuten startet kein weiterer Versuch—super gespielt!");});
        return;
      }
      var dino=rewardGame.dino;dino.y=188;dino.vy=0;dino.grounded=true;
      rewardGame.obstacles=rewardGame.obstacles.filter(function(o){return o.x>dino.x+dino.w+45||o.x+o.w<dino.x;});
      rewardGame.running = true;
      rewardGame.lastFrame = performance.now();
      gameOverlay.hidden = true;
    }, 900);
  }

  function finishRewardGame(title, message){
    if (!rewardGame || !rewardGame.active) return;
    rewardGame.active = false;
    if (rewardGameFrame) cancelAnimationFrame(rewardGameFrame);
    rewardGameFrame = null;
    var finalScore = rewardGameScore();
    var isRecord = finalScore > state.reward.bestDinoScore;
    if (isRecord){
      state.reward.bestDinoScore = finalScore;
      saveState();
    }
    legacyResult('dino',rewardGame,finalScore);
    updateGameHud();
    gameOverlayTitle.textContent = title;
    gameOverlayText.textContent = message + " · " + rewardGame.stars + " Sterne · beste Combo " +
      rewardGame.bestCombo + " · " + finalScore + " Punkte" +
      (isRecord ? " · Neuer Rekord!" : " · Rekord: " + state.reward.bestDinoScore);
    gameOverlay.hidden = false;
    updatePlayAgainButton(gameAgainBtn, false);
    playFanfareSound();
  }

  function stopRewardGame(){
    if (rewardGame){
      var score = rewardGameScore();
      if (score > state.reward.bestDinoScore){
        state.reward.bestDinoScore = score;
        saveState();
      }
      if (rewardGame.resultPending) arcadeSaveResult('dino',rewardGame,score);
      rewardGame.active = false;
    }
    if (rewardGameFrame) cancelAnimationFrame(rewardGameFrame);
    rewardGameFrame = null;
    rewardGame = null;
    gameOverlay.hidden = true;
  }

  function countPassedObstacle(obstacle, destroyed){
    if (obstacle.counted) return;
    obstacle.counted = true;
    rewardGame.passed++;
    rewardGame.combo++;
    rewardGame.bestCombo = Math.max(rewardGame.bestCombo, rewardGame.combo);
    rewardGame.multiplier = Math.min(5, 1 + Math.floor(rewardGame.combo / 3));
    rewardGame.bonusScore += (destroyed ? 15 : 10) * rewardGame.multiplier;
  }

  function collectRewardItem(item){
    if (item.collected) return;
    item.collected = true;
    if (item.type === 'egg'){
      rewardGame.eggCollected = true;
      rewardGame.maxAttempts = Math.min(GAME_MAX_ATTEMPTS + 1, rewardGame.maxAttempts + 1);
      rewardGame.bonusScore += 100;
      playFanfareSound();
      return;
    }
    rewardGame.stars++;
    rewardGame.powerStars++;
    rewardGame.bonusScore += 25 * rewardGame.multiplier;
    playCorrectSound();
    if (rewardGame.powerStars >= 3){
      rewardGame.powerStars = 0;
      rewardGame.superUntil = gameTimeStamp(rewardGame) + 5000;
      playFanfareSound();
    }
  }

  function updateRewardGame(dt){
    var game = rewardGame;
    if (!game.running) return;
    dt=activeGameStep(game,dt);if(!dt)return;
    var dino = game.dino;
    var groundY = 226;

    dino.vy += 1250 * dt;
    dino.y += dino.vy * dt;
    if (dino.y + dino.h >= groundY){
      dino.y = groundY - dino.h;
      dino.vy = 0;
      dino.grounded = true;
    }

    var difficulty = rewardGameDifficulty(gameElapsedMs(game));
    var speed = difficulty.speed;
    game.clouds.forEach(function(cloud){
      cloud.x -= speed * 0.5 * dt;
      if (cloud.x + 50 < 0) cloud.x = 494;
    });
    game.spawnIn -= dt;
    if (game.spawnIn <= 0){
      // Close pairs are generated deliberately. Their second cactus stays
      // short and single so the small gap is demanding but still jumpable.
      var compactObstacle = !!game.compactNext;
      game.compactNext = false;
      var isFlying = !compactObstacle && Math.random() < difficulty.flyingChance;
      var obstacle;
      if (isFlying){
        obstacle = { x:500, y:150, w:38, h:24, type:'flying', double:false, counted:false };
      } else {
        var minHeight = compactObstacle ? 26 : difficulty.minHeight;
        var maxHeight = compactObstacle ? Math.min(38, difficulty.maxHeight) : difficulty.maxHeight;
        var height = minHeight + Math.random() * (maxHeight - minHeight);
        var isDouble = !compactObstacle && Math.random() < difficulty.doubleChance;
        var width = isDouble ? 40 + Math.random() * 8 : 20 + Math.random() * 8;
        obstacle = {
          x:500, y:groundY - height, w:width, h:height,
          type:'cactus', double:isDouble, counted:false
        };
        if (!compactObstacle && Math.random() < difficulty.collectibleChance){
          var itemType = !game.eggSpawned && Math.random() < 0.03 ? 'egg' : 'star';
          if (itemType === 'egg') game.eggSpawned = true;
          game.collectibles.push({
            x:obstacle.x + obstacle.w / 2,
            y:Math.max(105, obstacle.y - 24),
            r:itemType === 'egg' ? 11 : 9,
            type:itemType,
            collected:false
          });
        }
      }
      game.obstacles.push(obstacle);
      var startClosePair = !compactObstacle && !isFlying && !obstacle.double &&
        Math.random() < difficulty.closePairChance;
      if (startClosePair){
        game.spawnIn = difficulty.closeGapBase + Math.random() * difficulty.closeGapJitter;
        game.compactNext = true;
      } else {
        game.spawnIn = difficulty.spawnBase + Math.random() * difficulty.spawnJitter;
      }
    }

    game.obstacles.forEach(function(obstacle){
      if (!game.running) return;
      obstacle.x -= speed * dt;
      if (!obstacle.counted && obstacle.x + obstacle.w < dino.x){
        countPassedObstacle(obstacle, false);
      }
      if (gameRectanglesOverlap(dino, obstacle)){
        if (gameTimeStamp(game) < game.superUntil){
          countPassedObstacle(obstacle, true);
          obstacle.destroyed = true;
        } else {
          crashRewardDino();
        }
      }
    });
    game.obstacles = game.obstacles.filter(function(obstacle){
      return !obstacle.destroyed && obstacle.x + obstacle.w > -10;
    });

    if (!game.running) return;
    game.collectibles.forEach(function(item){
      item.x -= speed * dt;
      var hitbox = { x:item.x - item.r, y:item.y - item.r, w:item.r * 2, h:item.r * 2 };
      if (gameRectanglesOverlap(dino, hitbox)) collectRewardItem(item);
    });
    game.collectibles = game.collectibles.filter(function(item){
      return !item.collected && item.x + item.r > -10;
    });
  }

  function drawGameStar(ctx, x, y, radius){
    ctx.beginPath();
    for (var point = 0; point < 10; point++){
      var angle = -Math.PI / 2 + point * Math.PI / 5;
      var distance = point % 2 === 0 ? radius : radius * 0.45;
      var px = x + Math.cos(angle) * distance;
      var py = y + Math.sin(angle) * distance;
      if (point === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Christmas: "Polarnacht-Sprint". Aurora over snowy hills, lit firs instead of cacti,
  // snowy owls instead of birds, straw stars and a glass bauble. Same hitboxes.
  // ---------- Tall scenes (phones held upright) ----------
  // The six games with a fixed, wide world keep their rules in world coordinates. In the game view
  // the canvas takes the whole frame and the spare height becomes scenery: `top` units above the
  // world, `bottom` units below it. `left` hides a strip behind the figure, so everything gets larger.
  // Paint only: no hitboxes, timers or Math.random in here.
  function tallFrame(canvas){var b=canvas.renderBounds||canvas.getBoundingClientRect();return !!fullscreenScreen&&b.height>b.width*1.2;}
  function prepareScene(canvas,ctx,width,height,anchor,left){
    var bounds=canvas.renderBounds||canvas.getBoundingClientRect(),view=width-(left||0),extra=0;
    if(tallFrame(canvas))extra=Math.max(0,Math.round(Math.min(height*3.4,view*bounds.height/bounds.width)-height));
    var top=Math.round(extra*anchor);prepareGameCanvas(canvas,ctx,view,height+extra);ctx.translate(-(left||0),top);
    return {top:top,bottom:extra-top,left:left||0};
  }
  function sceneStars(ctx,w,y0,y1,time,count){
    if(y1-y0<8)return;var t=XM.time(time);
    for(var i=0;i<count;i++){ctx.globalAlpha=.3+.45*Math.abs(Math.sin(t*1.4+i*1.7));ctx.fillStyle=i%5?'#e6efff':'#ffe9b0';var size=i%8?1.5:2.6;ctx.fillRect((i*97+31)%w,y0+(i*61+11)%(y1-y0),size,size);}
    ctx.globalAlpha=1;
  }
  function sceneSnow(ctx,w,y0,y1,time,count,o){if(y1-y0<8)return;ctx.save();ctx.translate(0,y0);XM.snow(ctx,w,y1-y0,time,count,o);ctx.restore();}
  // The Halloween sky hangs from the upper edge of the picture; its pumpkins stay on the ground.
  function drawTallSeasonSky(ctx,w,h,time,top){
    if(currentGameSeason()!=='halloween'||!top){drawSeasonSky(ctx,w,h,time,false);return;}
    ctx.save();ctx.translate(0,-top);drawHalloweenSky(ctx,w,h+top,time,false);ctx.restore();
    ctx.save();ctx.globalAlpha=.85;drawPumpkin(ctx,w*.07,h*.77,Math.min(13,w*.025));drawPumpkin(ctx,w*.93,h*.8,Math.min(16,w*.03));ctx.restore();
  }
  // Near ground below the world: rolling bands that move faster the closer they are.
  var GROUND={
    christmas:{bands:['#dbe8f5','#c3d6ea','#a6c0dc','#86a5c8'],shade:'rgba(38,66,112,.42)'},
    halloween:{bands:['#4a4a3c','#3d3c36','#312f30','#26242a'],shade:'rgba(12,8,20,.45)'},
    normal:{bands:['#a9d67f','#93c76a','#7cb457','#659e48'],shade:'rgba(24,70,40,.28)'}
  };
  function drawNearGround(ctx,w,y0,bottom,run){
    if(bottom<4)return;
    var season=currentGameSeason(),kind=season==='christmas'?'christmas':nightHalloween()?'halloween':'normal',look=GROUND[kind],end=y0+bottom,depth=bottom/look.bands.length;
    look.bands.forEach(function(color,i){
      var y=y0+depth*i,speed=1.1+i*.3,amp=i?Math.min(9,depth*.16):0;
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,end);
      for(var x=0;x<=w;x+=16){var wx=x+run*speed;ctx.lineTo(x,y+Math.sin(wx/(62+i*17)+i*2)*amp+Math.sin(wx/31+i)*amp*.3);}
      ctx.lineTo(w,end);ctx.closePath();ctx.fill();
      var span=w+120;
      for(var k=0;k<5;k++){
        var px=((k*span/5+i*47+(k*37)%29-run*speed)%span+span)%span-60,py=y+depth*(.42+(k*29+i*13)%40/100),size=1+i*.28;
        if(py>end-4)continue;
        if(kind==='christmas'){
          if((k+i)%3===0){ctx.globalAlpha=.55;XM.flake(ctx,px,py,7*size,'#ffffff',1.5);ctx.globalAlpha=1;}
          else{ctx.fillStyle='rgba(255,255,255,.5)';ctx.beginPath();ctx.ellipse(px,py,22*size,4*size,0,Math.PI,0);ctx.fill();}
        }else if(kind==='halloween'){
          ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(px,py,12*size,5*size,0,0,Math.PI*2);ctx.fill();
          ctx.strokeStyle='#7a6a4b';ctx.lineWidth=1.6;ctx.beginPath();for(var g=-1;g<2;g++){ctx.moveTo(px+g*4*size,py);ctx.lineTo(px+g*7*size,py-11*size);}ctx.stroke();
        }else{
          ctx.strokeStyle='rgba(40,100,48,.55)';ctx.lineWidth=1.8;ctx.beginPath();for(var b=-1;b<2;b++){ctx.moveTo(px+b*3*size,py);ctx.quadraticCurveTo(px+b*4*size,py-6*size,px+b*7*size,py-9*size);}ctx.stroke();
          if((k+i)%2){var fx=px+15*size,fy=py-6*size,petal=['#ff9fb8','#ffe07a','#ffffff','#b8c6ff'][(k+i)%4];ctx.strokeStyle='rgba(40,100,48,.7)';ctx.beginPath();ctx.moveTo(fx,fy+8*size);ctx.lineTo(fx,fy);ctx.stroke();for(var q=0;q<5;q++)XM.dot(ctx,fx+Math.cos(q*1.257)*3*size,fy+Math.sin(q*1.257)*3*size,2.1*size,petal);XM.dot(ctx,fx,fy,1.8*size,'#f3a83b');}
        }
      }
    });
    var fade=ctx.createLinearGradient(0,y0,0,end);fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,look.shade);ctx.fillStyle=fade;ctx.fillRect(0,y0,w,bottom);
  }
  // Flattervogel ends at the upper edge of its world: a thick cloud bank shows where that is.
  function drawCloudCeiling(ctx,w,top,time){
    if(top<20)return;var season=currentGameSeason(),xmas=season==='christmas',dark=nightHalloween();
    var deep=xmas?'#8fa6d2':dark?'#3b3252':'#cfe6f2',light=xmas?'#e9f1ff':dark?'#574a72':'#ffffff',drift=time*10;
    [[deep,20,-34,.5,44],[light,25,-24,1,52]].forEach(function(row){
      ctx.fillStyle=row[0];ctx.fillRect(0,row[2]-8,w,14);
      var span=Math.ceil((w+row[4]*2)/row[4])*row[4];
      for(var x=0;x<span;x+=row[4]){var cx=((x-drift*row[3])%span+span)%span-row[4],n=x/row[4],rad=row[1]+(n%3)*3;ctx.beginPath();ctx.arc(cx,row[2],rad,0,Math.PI*2);ctx.fill();}
    });
    if(xmas)for(var i=0;i<24;i++){var ix=((i*22-drift)%528+528)%528-24,len=7+(i*5)%9;XM.poly(ctx,[[ix,-6],[ix+9,-6],[ix+4.5,-6+Math.min(len,8)]],i%2?'#d9f3ff':'#a9d8ee');}
  }
  function drawDinoXmasBackdrop(ctx,game,v){
    var t=gameElapsedMs(game)/1000,run=game&&game.startedAt?t*60:0;
    var sky=ctx.createLinearGradient(0,-v.top,0,230);sky.addColorStop(0,'#0c1838');sky.addColorStop(.6,'#24406e');sky.addColorStop(1,'#5f7fa8');
    ctx.fillStyle=sky;ctx.fillRect(0,-v.top,480,270+v.top);sceneStars(ctx,480,-v.top,0,t,v.top?46:0);
    for(var i=0;i<40;i++){var tw=.5+.5*Math.sin(XM.time(t)*2+i*1.3);ctx.globalAlpha=.35+.5*tw;ctx.fillStyle=i%5?'#e6efff':'#ffe9b0';ctx.fillRect((i*97+13)%480,(i*53+7)%120,i%7?1.4:2.2,i%7?1.4:2.2);}ctx.globalAlpha=1;
    XM.aurora(ctx,480,270,t,{top:4-v.top*.75,depth:120+v.top*.6,alpha:.3});
    ctx.save();ctx.translate(0,-v.top*.42);
    ctx.globalAlpha=.18;XM.dot(ctx,412,46,30,'#f6f0d8');ctx.globalAlpha=1;XM.dot(ctx,412,46,16,'#f6f0d8');XM.dot(ctx,407,42,3,'#e2dbc0');XM.dot(ctx,417,51,2.2,'#e2dbc0');ctx.restore();
    // Two hill bands drift at different speeds; an igloo glows on the far ridge.
    [[.12,'#8fa9c9',178,22],[.3,'#c3d5e9',198,16]].forEach(function(band){
      ctx.fillStyle=band[1];ctx.beginPath();ctx.moveTo(0,230);for(var x=0;x<=480;x+=12){var wx=x+run*band[0];ctx.lineTo(x,band[2]-Math.sin(wx/71)*band[3]-Math.sin(wx/29)*band[3]*.35);}ctx.lineTo(480,230);ctx.closePath();ctx.fill();
    });
    var iglooX=((300-run*.12)%600+600)%600-60;
    ctx.fillStyle='#eef5ff';ctx.beginPath();ctx.arc(iglooX,184,20,Math.PI,0);ctx.fill();ctx.strokeStyle='#b5c8de';ctx.lineWidth=1;
    for(var row=1;row<3;row++){ctx.beginPath();ctx.arc(iglooX,184,20,Math.PI,0);ctx.stroke();ctx.beginPath();ctx.moveTo(iglooX-20+row*2,184-row*7);ctx.lineTo(iglooX+20-row*2,184-row*7);ctx.stroke();}
    ctx.fillStyle='#3a4f78';ctx.beginPath();ctx.arc(iglooX+6,184,7,Math.PI,0);ctx.fill();ctx.fillStyle='#ffcf75';ctx.beginPath();ctx.arc(iglooX+6,184,4.5,Math.PI,0);ctx.fill();
    for(var f=0;f<7;f++){var fx=((f*83-run*.3)%560+560)%560-40;XM.fir(ctx,fx,214+f%2*6,26+f%3*8,{color:f%2?'#3d6f78':'#33606b',snowColor:'#e9f2fb'});}
    var snow=ctx.createLinearGradient(0,226,0,270);snow.addColorStop(0,'#f5faff');snow.addColorStop(1,'#cfdff0');ctx.fillStyle=snow;ctx.fillRect(0,226,480,44);
    ctx.fillStyle='#ffffff';ctx.fillRect(0,226,480,3);
    ctx.fillStyle='rgba(120,150,190,.35)';for(var k=0;k<16;k++){var kx=((k*61-run)%520+520)%520-20;ctx.beginPath();ctx.ellipse(kx,246+(k%3)*7,10+k%4*4,2,0,0,Math.PI*2);ctx.fill();}
    sceneSnow(ctx,480,-v.top,226,t,34+Math.round(v.top/9),{speed:18,size:.9,alpha:.9});
    drawNearGround(ctx,480,266,v.bottom+4,run);
  }
  function drawDinoXmasFir(ctx,x,y,w,h,time,seed){
    var cx=x+w/2,half=w/2+5;ctx.fillStyle='#5c3f2e';ctx.fillRect(cx-3,y+h-7,6,7);
    for(var tier=0;tier<3;tier++){
      var top=y+tier*(h-7)*.27,base=y+(h-7)*(.46+tier*.27),wide=half*(.58+tier*.21);
      XM.poly(ctx,[[cx,top],[cx-wide,base],[cx+wide,base]],tier%2?'#1f6a52':'#278065');
      ctx.fillStyle='#f4fbff';ctx.beginPath();ctx.moveTo(cx-wide,base);ctx.quadraticCurveTo(cx-wide*.4,base-5,cx,base-2);ctx.quadraticCurveTo(cx+wide*.4,base-5,cx+wide,base);ctx.lineTo(cx+wide*.55,base-4);ctx.lineTo(cx,top+4);ctx.lineTo(cx-wide*.55,base-4);ctx.closePath();ctx.globalAlpha=.85;ctx.fill();ctx.globalAlpha=1;
    }
    for(var b=0;b<5;b++){var ly=y+h*(.3+b*.13),lx=cx+Math.sin(b*2.2+seed)*half*(.25+b*.1),on=.55+.45*Math.sin(XM.time(time)*3+b+seed);ctx.globalAlpha=.35*on;XM.dot(ctx,lx,ly,4.5,XM.lights[(b+seed)%6]);ctx.globalAlpha=1;XM.dot(ctx,lx,ly,1.8,XM.lights[(b+seed)%6]);}
    XM.star(ctx,cx,y-2,5,'#ffd27a',.45);
  }
  function drawDinoXmasOwl(ctx,o,time){
    var flap=Math.sin(time*11)*6,cx=o.x+19,cy=o.y+13;
    ctx.fillStyle='#e9eef7';ctx.beginPath();ctx.ellipse(cx-10,cy-2-flap*.6,13,5,-.5-flap*.05,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.ellipse(cx,cy,15,10,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#9fb0c7';[[-6,2],[-1,5],[4,2],[-3,-2]].forEach(function(p){ctx.fillRect(cx+p[0],cy+p[1],2,1.5);});
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(cx+11,cy-4,8,0,Math.PI*2);ctx.fill();
    XM.poly(ctx,[[cx+5,cy-10],[cx+7,cy-15],[cx+9,cy-10]],'#ffffff');XM.poly(ctx,[[cx+13,cy-10],[cx+16,cy-15],[cx+17,cy-9]],'#ffffff');
    XM.dot(ctx,cx+9,cy-5,2.6,'#ffcc3d');XM.dot(ctx,cx+15,cy-5,2.6,'#ffcc3d');XM.dot(ctx,cx+9.5,cy-5,1.2,'#26344a');XM.dot(ctx,cx+15.5,cy-5,1.2,'#26344a');
    XM.poly(ctx,[[cx+11.5,cy-3],[cx+13.5,cy-3],[cx+12.5,cy]],'#6b5a45');
    ctx.fillStyle='#d23c4b';ctx.fillRect(cx+4,cy+2,12,3);ctx.fillRect(cx+4,cy+2,3,8);
  }
  function drawRewardGame(){
    var v=prepareScene(el('gameCanvas'),gameCtx,480,270,.56,tallFrame(el('gameCanvas'))?24:0);
    var ctx = gameCtx;
    var game = rewardGame;
    ctx.clearRect(0, -v.top, 480, 270+v.top+v.bottom);
    var xmas=currentGameSeason()==='christmas';
    if(xmas)drawDinoXmasBackdrop(ctx,game,v);else{

    var sky = ctx.createLinearGradient(0, -v.top, 0, 230);
    var halloween=nightHalloween();
    sky.addColorStop(0, halloween?'#16192f':arcadeHost.look.dinoSky);
    sky.addColorStop(1, halloween?'#795069':'#fff7d6');
    ctx.fillStyle = sky;
    ctx.fillRect(0, -v.top, 480, 270+v.top);
    if(halloween)sceneStars(ctx,480,-v.top,60,gameElapsedMs(game)/1000,v.top?40:0);

    if(!halloween){ctx.fillStyle = '#fdcb6e';
    ctx.beginPath();
    ctx.arc(415, 48-v.top*.5, 24+v.top*.03, 0, Math.PI * 2);
    ctx.fill();}


    ctx.fillStyle = halloween?'rgba(122,119,155,.45)':'rgba(255,255,255,.85)';
    game.clouds.forEach(function(cloud){
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, 14, 0, Math.PI * 2);
      ctx.arc(cloud.x + 17, cloud.y - 5, 18, 0, Math.PI * 2);
      ctx.arc(cloud.x + 36, cloud.y, 13, 0, Math.PI * 2);
      ctx.fill();
      if(v.top<60)return;
      // The same clouds again, higher and larger.
      ctx.save();ctx.translate((cloud.x*1.4+190)%620-90,cloud.y-v.top*(.3+cloud.y%30/60));ctx.scale(1.7,1.7);ctx.beginPath();ctx.arc(0,0,14,0,Math.PI*2);ctx.arc(17,-5,18,0,Math.PI*2);ctx.arc(36,0,13,0,Math.PI*2);ctx.fill();ctx.restore();
    });

    ctx.fillStyle = halloween?'#535442':'#c7e6a2';
    ctx.fillRect(0, 226, 480, 44);
    ctx.fillStyle = halloween?'#8c7958':'#81b64c';
    ctx.fillRect(0, 226, 480, 5);
    drawTallSeasonSky(ctx,480,270,gameElapsedMs(game)/1000,v.top);drawSeasonToken(ctx,452,249,12);
    drawNearGround(ctx,480,268,v.bottom+2,game&&game.startedAt?gameElapsedMs(game)*.06:0);
    }

    if (!game || !game.dino) return;
    game.obstacles.forEach(function(obstacle,index){
      if (xmas){
        if (obstacle.type === 'flying') drawDinoXmasOwl(ctx,obstacle,gameElapsedMs(game)/1000);
        else if (obstacle.double){drawDinoXmasFir(ctx,obstacle.x-2,obstacle.y+8,20,obstacle.h-8,gameElapsedMs(game)/1000,index);drawDinoXmasFir(ctx,obstacle.x+obstacle.w-20,obstacle.y,22,obstacle.h,gameElapsedMs(game)/1000,index+3);}
        else drawDinoXmasFir(ctx,obstacle.x,obstacle.y,obstacle.w,obstacle.h,gameElapsedMs(game)/1000,index);
        return;
      }
      if (obstacle.type === 'flying'){
        ctx.fillStyle = '#e17055';
        ctx.beginPath();
        ctx.ellipse(obstacle.x + 19, obstacle.y + 13, 15, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        var flap = Math.sin(gameElapsedMs(game) / 90) * 5;
        ctx.moveTo(obstacle.x + 16, obstacle.y + 12);
        ctx.lineTo(obstacle.x + 2, obstacle.y - 4 - flap);
        ctx.lineTo(obstacle.x + 25, obstacle.y + 9);
        ctx.fill();
        ctx.fillStyle = 'white';
        ctx.fillRect(obstacle.x + 28, obstacle.y + 8, 4, 4);
        ctx.fillStyle = '#2d2d3a';
        ctx.fillRect(obstacle.x + 30, obstacle.y + 9, 2, 2);
        return;
      }
      ctx.fillStyle = '#2e9b62';
      if (obstacle.double){
        var stemWidth = 18;
        ctx.fillRect(obstacle.x, obstacle.y + 8, stemWidth, obstacle.h - 8);
        ctx.fillRect(obstacle.x + obstacle.w - stemWidth, obstacle.y, stemWidth, obstacle.h);
        ctx.fillRect(obstacle.x - 5, obstacle.y + 20, 6, 7);
        ctx.fillRect(obstacle.x + obstacle.w - 1, obstacle.y + 14, 6, 7);
      } else {
        ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
        ctx.fillRect(obstacle.x - 6, obstacle.y + 10, 7, 7);
        ctx.fillRect(obstacle.x - 6, obstacle.y + 4, 4, 12);
        ctx.fillRect(obstacle.x + obstacle.w - 1, obstacle.y + 17, 7, 7);
        ctx.fillRect(obstacle.x + obstacle.w + 3, obstacle.y + 10, 4, 14);
      }
    });

    game.collectibles.forEach(function(item){
      if (xmas){
        if (item.type === 'egg') XM.bauble(ctx,item.x,item.y+1,11,'#d23c4b',{band:'#ffd27a'});
        else {
          // A straw star: woven light and dark rays with a little red thread.
          ctx.strokeStyle='#c98f3c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(item.x,item.y-item.r-7);ctx.lineTo(item.x,item.y-item.r-2);ctx.stroke();
          XM.star(ctx,item.x,item.y,item.r+4,'#e8b65a',.32,8);XM.star(ctx,item.x,item.y,item.r+1,'#ffe3a1',.3,4);XM.dot(ctx,item.x,item.y,2.2,'#d23c4b');
        }
        return;
      }
      if (item.type === 'egg'){
        ctx.fillStyle = '#ffeaa7';
        ctx.strokeStyle = '#e1a800';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(item.x, item.y, 9, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fd79a8';
        ctx.beginPath();
        ctx.arc(item.x - 2, item.y + 2, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#f6c90e';
        ctx.strokeStyle = '#d99a00';
        ctx.lineWidth = 1.5;
        drawGameStar(ctx, item.x, item.y, item.r + 2);
        ctx.stroke();
      }
    });

    var d = game.dino;
    var superActive = gameTimeStamp(game) < game.superUntil;
    if (superActive){
      ['#e84393','#fdcb6e','#00b894','#0984e3'].forEach(function(color, index){
        ctx.globalAlpha = 0.18 + index * 0.08;
        ctx.fillStyle = color;
        ctx.fillRect(d.x - 18 - index * 13, d.y + 12 + index * 2, 22, 16);
      });
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.fillStyle = superActive
      ? ['#e84393','#fdcb6e','#00b894','#0984e3'][Math.floor(gameElapsedMs(game) / 100) % 4]
      : arcadeHost.profile.themeColor();
    ctx.fillRect(4, 10, 24, 22);
    ctx.fillRect(18, 0, 25, 20);
    ctx.fillRect(0, 18, 10, 8);
    ctx.fillRect(5, 30, 7, 8);
    ctx.fillRect(23, 30, 7, 8);
    ctx.fillStyle = 'white';
    ctx.fillRect(34, 4, 5, 5);
    ctx.fillStyle = '#2d2d3a';
    ctx.fillRect(36, 5, 2, 2);
    if (xmas){
      // Reindeer antlers, a glowing red nose and a scarf that flutters while running.
      var flutter=game.running?Math.sin(gameElapsedMs(game)/70)*3:0;
      ctx.strokeStyle='#8a5a35';ctx.lineWidth=2.5;ctx.lineCap='round';ctx.beginPath();
      ctx.moveTo(24,1);ctx.lineTo(21,-9);ctx.lineTo(16,-13);ctx.moveTo(21,-9);ctx.lineTo(24,-15);
      ctx.moveTo(31,1);ctx.lineTo(33,-9);ctx.lineTo(29,-14);ctx.moveTo(33,-9);ctx.lineTo(38,-13);ctx.stroke();
      ctx.globalAlpha=.35;XM.dot(ctx,44,11,7,'#ff5d6c');ctx.globalAlpha=1;XM.dot(ctx,44,11,3.6,'#e8283d');XM.dot(ctx,43,10,1.1,'#ffd0d5');
      ctx.fillStyle='#d23c4b';ctx.fillRect(15,17,16,5);XM.poly(ctx,[[17,18],[4,15+flutter],[2,21+flutter],[16,22]],'#d23c4b');
      ctx.fillStyle='#fff6e3';ctx.fillRect(19,17,2,5);ctx.fillRect(25,17,2,5);ctx.fillRect(7,16+flutter*.6,2,5);
    }
    ctx.restore();
  }

  function runRewardGame(now){
    if (!rewardGame || !rewardGame.active) return;
    if(rewardGame.pausedAt!=null){rewardGame.lastFrame=now;rewardGameFrame=requestAnimationFrame(runRewardGame);return;}
    var elapsed = rewardGame.startedAt ? gameElapsedMs(rewardGame) : 0;
    if (gameBudgetElapsedMs(rewardGame) >= GAME_DURATION_MS){finishGameTime(rewardGame);return;}

    simulateGameFrame(rewardGame,now,updateRewardGame);
    drawRewardGame();
    updateGameHud();
    if (rewardGame && rewardGame.active) rewardGameFrame = requestAnimationFrame(runRewardGame);
  }

  gameWrap.addEventListener('pointerdown', function(e){
    e.preventDefault();
    jumpRewardDino();
  });
  ['contextmenu', 'selectstart', 'dragstart'].forEach(function(eventName){
    gameWrap.addEventListener(eventName, function(e){ e.preventDefault(); });
  });
  document.addEventListener('keydown', function(e){
    if(gameControlKey(e))return;
    var space = e.key === ' ';
    var action;
    if ((space || e.key === 'ArrowUp') && rewardGame && rewardGame.active) action = jumpRewardDino;
    else if ((space || e.key === 'ArrowUp') && flappyGame && flappyGame.active) action = flapRewardBird;
    else if ((space || e.key === 'ArrowDown') && towerGame && towerGame.active) action = placeTowerBlock;
    if (!action) return;
    e.preventDefault();
    if (!space || !e.repeat) action();
  });
  gameHomeBtn.addEventListener('click', function(){
    leaveGame('game',function(){
    exitGameFullscreen();
    stopRewardGame();
    renderHome();
    });
  });
  gameAgainBtn.addEventListener('click', function(){
    stopRewardGame();
    openRewardGameChoice();
  });

  // ---------- Flattervogel reward game ----------
  var flappyGame = null;
  var flappyGameFrame = null;

  function flappyDifficulty(elapsedMs){
    var progress = Math.min(1, elapsedMs / GAME_DURATION_MS);
    return { speed:140 + progress * 60, gap:132 - progress * 28 };
  }

  function flappyGameScore(){
    if (!flappyGame) return 0;
    var survival = flappyGame.startedAt
      ? Math.floor(gameElapsedMs(flappyGame) / 1000)
      : 0;
    return survival + flappyGame.passed * 25;
  }

  function updateFlappyHud(){
    if (!flappyGame) return;
    var elapsed = flappyGame.startedAt ? gameElapsedMs(flappyGame) : 0;
    var remaining = GAME_DURATION_MS - gameBudgetElapsedMs(flappyGame);
    setHudText(flappyTime, formatGameTime(remaining));
    setHudText(flappyAttempts, 'Versuch: ' + Math.min(flappyGame.attempts + 1, GAME_MAX_ATTEMPTS) +
      '/' + GAME_MAX_ATTEMPTS);
    setHudText(flappyScore, 'Punkte: ' + flappyGameScore());
    setHudText(flappyBest, 'Rekord: ' + state.reward.bestFlappyScore);
  }

  function resetFlappyAttempt(){
    if (!flappyGame) return;
    flappyGame.bird = { x:116, y:166, w:32, h:25, vy:0, angle:0 };
    flappyGame.pipes = [];
    flappyGame.spawnIn = 1.25;
    flappyGame.running = false;
    flappyGame.awaitingStart = true;
  }

  function startFlappyGame(demoMode){
    var isDemo = demoMode === true;
    if (!isDemo && (!state.reward || state.reward.availablePlays < 1)) return;
    flappyAgainBtn.style.display = 'none';
    flappyGame = {
      active:true,
      running:false,
      awaitingStart:true,
      isDemo:isDemo,
      rewardConsumed:false,
      startedAt:null,
      lastFrame:performance.now(),
      attempts:0,
      passed:0,
      pipes:[],
      spawnIn:1.25,
      bird:null,
      clouds:[{x:55,y:62,s:.8},{x:245,y:96,s:1.1},{x:410,y:45,s:.7}]
    };
    resetFlappyAttempt();
    flappyOverlayTitle.textContent = 'Bereit?';
    flappyOverlayText.textContent = 'Tippe zum Flattern.'+keyboardHint('Am Rechner: Leertaste.');
    flappyOverlay.hidden = false;legacyLeaders('flappy',flappyGame,true);
    showScreen(screenFlappy);
    updateFlappyHud();
    drawFlappyGame();
    flappyGameFrame = requestAnimationFrame(runFlappyGame);
  }

  function flapRewardBird(){if(flappyGame&&flappyGame.pausedAt!=null)return;
    if (!flappyGame || !flappyGame.active) return;
    if (flappyGame.awaitingStart){
      if (retryHeld(flappyGame)) return;
      if (flappyGame.startedAt && gameBudgetElapsedMs(flappyGame) >= GAME_DURATION_MS){
        timeLimit(flappyGame,function(){finishFlappyGame('Zeit geschafft!','Nach drei Minuten startet kein weiterer Versuch—super gespielt!');});
        return;
      }
      if (!flappyGame.startedAt){
        if (!flappyGame.isDemo && !consumeRewardPlay(flappyGame)) return;
        flappyGame.startedAt = Date.now();
      }
      flappyGame.awaitingStart = false;
      flappyGame.running = true;
      flappyGame.lastFrame = performance.now();
      flappyOverlay.hidden = true;
    }
    if (flappyGame.running) flappyGame.bird.vy = -345;
  }

  function flappyOverlap(a, b){
    var margin = 4;
    return a.x + margin < b.x + b.w && a.x + a.w - margin > b.x &&
      a.y + margin < b.y + b.h && a.y + a.h - margin > b.y;
  }

  function crashFlappyBird(){
    if (!flappyGame || !flappyGame.running) return;
    flappyGame.running = false;
    flappyGame.attempts++;
    playWrongSound();
    updateFlappyHud();
    if (flappyGame.attempts >= GAME_MAX_ATTEMPTS){
      finishFlappyGame('Drei Versuche gespielt!', 'Stark geflattert — deine nächste Belohnung wartet beim nächsten Lernziel.');
      return;
    }
    if (gameBudgetElapsedMs(flappyGame) >= GAME_DURATION_MS){
      timeLimit(flappyGame,function(){finishFlappyGame('Zeit geschafft!','Dein letzter laufender Versuch ist jetzt beendet—super gespielt!');});
      return;
    }
    var bird=flappyGame.bird,pipe=flappyGame.pipes.find(function(o){return o.x<bird.x+bird.w+20&&o.x+o.w>bird.x;});
    bird.y=pipe?pipe.gapTop+(pipe.gap-bird.h)/2:Math.max(30,Math.min(280,bird.y));bird.vy=0;
    holdRetry(flappyGame);flappyGame.awaitingStart=true;
    flappyOverlayTitle.textContent = 'Fast! Noch ' + (GAME_MAX_ATTEMPTS - flappyGame.attempts) +
      (GAME_MAX_ATTEMPTS - flappyGame.attempts === 1 ? ' Versuch' : ' Versuche');
    flappyOverlayText.textContent = 'Tippe zum Weiterflattern.';
    flappyOverlay.hidden = false;legacyLeaders('flappy',flappyGame,false);
  }

  function finishFlappyGame(title, message){
    if (!flappyGame || !flappyGame.active) return;
    flappyGame.active = false;
    flappyGame.running = false;
    var finalScore = flappyGameScore();
    var isRecord = finalScore > state.reward.bestFlappyScore;
    if (isRecord){
      state.reward.bestFlappyScore = finalScore;
      saveState();
    }
    legacyResult('flappy',flappyGame,finalScore);
    updateFlappyHud();
    flappyOverlayTitle.textContent = title;
    flappyOverlayText.textContent = message + ' ' + flappyGame.passed +
      (flappyGame.passed === 1 ? ' Röhre' : ' Röhren') + ' · ' + finalScore + ' Punkte' +
      (isRecord ? ' · Neuer Rekord!' : ' · Rekord: ' + state.reward.bestFlappyScore);
    flappyOverlay.hidden = false;
    updatePlayAgainButton(flappyAgainBtn, flappyGame.isDemo);
    playFanfareSound();
  }

  function stopFlappyGame(){
    if (flappyGame){
      var score = flappyGameScore();
      if (score > state.reward.bestFlappyScore){
        state.reward.bestFlappyScore = score;
        saveState();
      }
      if (flappyGame.resultPending) arcadeSaveResult('flappy',flappyGame,score);
      flappyGame.active = false;
    }
    if (flappyGameFrame) cancelAnimationFrame(flappyGameFrame);
    flappyGameFrame = null;
    flappyGame = null;
    flappyOverlay.hidden = true;
  }

  function updateFlappyGame(dt){
    var game = flappyGame;
    if (!game.running) return;
    dt=activeGameStep(game,dt);if(!dt)return;
    var bird = game.bird;
    var elapsed = gameElapsedMs(game);
    var difficulty = flappyDifficulty(elapsed);
    bird.vy += 980 * dt;
    bird.y += bird.vy * dt;
    bird.angle = Math.max(-.45, Math.min(1.05, bird.vy / 430));
    game.clouds.forEach(function(cloud){
      cloud.x -= 18 * cloud.s * dt;
      if (cloud.x < -60) cloud.x = 520;
    });
    game.spawnIn -= dt;
    if (game.spawnIn <= 0){
      var edge = 54;
      var gapTop = edge + Math.random() * (306 - edge * 2 - difficulty.gap);
      game.pipes.push({ x:500, w:58, gapTop:gapTop, gap:difficulty.gap, counted:false });
      game.spawnIn = 1.48 + Math.random() * .18;
    }
    game.pipes.forEach(function(pipe){
      if (!game.running) return;
      pipe.x -= difficulty.speed * dt;
      if (!pipe.counted && pipe.x + pipe.w < bird.x){
        pipe.counted = true;
        game.passed++;
      }
      var topPipe = { x:pipe.x, y:0, w:pipe.w, h:pipe.gapTop };
      var bottomPipe = { x:pipe.x, y:pipe.gapTop + pipe.gap, w:pipe.w,
        h:320 - pipe.gapTop - pipe.gap };
      if (flappyOverlap(bird, topPipe) || flappyOverlap(bird, bottomPipe)) crashFlappyBird();
    });
    game.pipes = game.pipes.filter(function(pipe){ return pipe.x + pipe.w > -8; });
    if (game.running && (bird.y < -8 || bird.y + bird.h > 320)) crashFlappyBird();
  }

  function drawFlappyCloud(cloud){
    flappyCtx.save();
    flappyCtx.translate(cloud.x, cloud.y);
    flappyCtx.scale(cloud.s, cloud.s);
    flappyCtx.beginPath();
    flappyCtx.arc(0, 5, 14, 0, Math.PI * 2);
    flappyCtx.arc(17, 0, 19, 0, Math.PI * 2);
    flappyCtx.arc(37, 6, 13, 0, Math.PI * 2);
    flappyCtx.fill();
    flappyCtx.restore();
  }

  function drawFlappyPipe(pipe){
    var bottomY = pipe.gapTop + pipe.gap;
    flappyCtx.fillStyle = '#38ad68';
    flappyCtx.strokeStyle = '#207c48';
    flappyCtx.lineWidth = 3;
    flappyCtx.fillRect(pipe.x + 7, 0, pipe.w - 14, pipe.gapTop - 16);
    flappyCtx.strokeRect(pipe.x + 7, -3, pipe.w - 14, pipe.gapTop - 13);
    flappyCtx.fillRect(pipe.x, pipe.gapTop - 18, pipe.w, 18);
    flappyCtx.strokeRect(pipe.x, pipe.gapTop - 18, pipe.w, 18);
    flappyCtx.fillRect(pipe.x + 7, bottomY + 16, pipe.w - 14, 320 - bottomY - 16);
    flappyCtx.strokeRect(pipe.x + 7, bottomY + 16, pipe.w - 14, 323 - bottomY - 16);
    flappyCtx.fillRect(pipe.x, bottomY, pipe.w, 18);
    flappyCtx.strokeRect(pipe.x, bottomY, pipe.w, 18);
  }

  function drawFlappyBird(bird){
    var wingY = Math.sin(gameElapsedMs(flappyGame) / 70) * 4;
    flappyCtx.save();
    flappyCtx.translate(bird.x + bird.w / 2, bird.y + bird.h / 2);
    flappyCtx.rotate(bird.angle);
    flappyCtx.fillStyle = '#ffd34e';
    flappyCtx.strokeStyle = '#d99b24';
    flappyCtx.lineWidth = 2;
    flappyCtx.beginPath();
    flappyCtx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2);
    flappyCtx.fill(); flappyCtx.stroke();
    flappyCtx.fillStyle = '#ff9f43';
    flappyCtx.beginPath();
    flappyCtx.moveTo(14, -1); flappyCtx.lineTo(26, 3); flappyCtx.lineTo(14, 7); flappyCtx.closePath(); flappyCtx.fill();
    flappyCtx.fillStyle = '#f5b82e';
    flappyCtx.beginPath(); flappyCtx.ellipse(-9, wingY, 11, 7, -.35, 0, Math.PI * 2); flappyCtx.fill();
    flappyCtx.fillStyle = 'white';
    flappyCtx.beginPath(); flappyCtx.arc(8, -5, 5, 0, Math.PI * 2); flappyCtx.fill();
    flappyCtx.fillStyle = '#26344a';
    flappyCtx.beginPath(); flappyCtx.arc(10, -5, 2, 0, Math.PI * 2); flappyCtx.fill();
    flappyCtx.restore();
  }

  // Christmas: "Dächerflug in der Heiligen Nacht". A robin over snowy roofs: brick chimneys
  // below, hanging ice pillars above. Pipe rectangles and the bird's box stay the same.
  function drawFlappyXmasPipe(pipe){
    var ctx=flappyCtx,bottomY=pipe.gapTop+pipe.gap,x=pipe.x,w=pipe.w;
    // Ice pillar from the top: translucent blue with streaks and icicles inside its lip.
    var ice=ctx.createLinearGradient(x,0,x+w,0);ice.addColorStop(0,'#9fd3ea');ice.addColorStop(.45,'#e2f6ff');ice.addColorStop(1,'#7fb7d6');
    ctx.fillStyle=ice;ctx.fillRect(x+7,0,w-14,pipe.gapTop-16);
    ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(x+14,0,4,pipe.gapTop-20);ctx.fillRect(x+w-20,0,2,pipe.gapTop-30);
    ctx.fillStyle='#bfe6f6';ctx.fillRect(x,pipe.gapTop-18,w,10);
    for(var k=0;k<6;k++){var ix=x+3+k*(w-6)/6,len=k%2?8:10;XM.poly(ctx,[[ix,pipe.gapTop-9],[ix+(w-6)/6,pipe.gapTop-9],[ix+(w-6)/12,pipe.gapTop-9+len]],k%2?'#d9f3ff':'#a9d8ee');}
    ctx.strokeStyle='#6aa4c4';ctx.lineWidth=2;ctx.strokeRect(x+7,-3,w-14,pipe.gapTop-13);
    // Brick chimney from the ground with a stone cap and snow on top.
    ctx.fillStyle='#9a3f33';ctx.fillRect(x+7,bottomY+16,w-14,320-bottomY-16);
    ctx.strokeStyle='#d9b9a4';ctx.lineWidth=1;
    for(var row=0,ry=bottomY+22;ry<320;row++,ry+=9){ctx.beginPath();ctx.moveTo(x+7,ry);ctx.lineTo(x+w-7,ry);for(var bx=x+7+(row%2?11:0);bx<x+w-7;bx+=22){ctx.moveTo(bx,ry);ctx.lineTo(bx,ry+9);}ctx.stroke();}
    ctx.fillStyle='rgba(0,0,0,.18)';ctx.fillRect(x+w-19,bottomY+16,12,320-bottomY-16);
    ctx.fillStyle='#8d8f9c';ctx.fillRect(x,bottomY+4,w,14);ctx.fillStyle='#b4b6c2';ctx.fillRect(x,bottomY+4,w,3);
    XM.snowCap(ctx,x-1,bottomY+5,w+2,5);
  }
  function drawFlappyXmasRobin(bird){
    var ctx=flappyCtx,wingY=Math.sin(gameElapsedMs(flappyGame)/70)*4;
    ctx.save();ctx.translate(bird.x+bird.w/2,bird.y+bird.h/2);ctx.rotate(bird.angle);
    XM.poly(ctx,[[-14,-2],[-24,-7],[-22,4]],'#6f4a32');
    ctx.fillStyle='#8a5a3c';ctx.beginPath();ctx.ellipse(0,0,17,13,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#e8633a';ctx.beginPath();ctx.ellipse(6,3,11,9,.2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff3e4';ctx.beginPath();ctx.ellipse(1,9,8,4,0,0,Math.PI*2);ctx.fill();
    XM.poly(ctx,[[14,-2],[24,1],[14,4]],'#3b2a20');
    ctx.fillStyle='#6f4a32';ctx.beginPath();ctx.ellipse(-8,wingY,11,7,-.35,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#4f3424';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-15,wingY);ctx.lineTo(-3,wingY+1);ctx.stroke();
    XM.dot(ctx,8,-5,3.4,'#ffffff');XM.dot(ctx,9,-5,1.9,'#1d2533');
    // Green bobble hat with a cream rim.
    XM.poly(ctx,[[-8,-10],[10,-10],[0,-22]],'#2f8a5f');ctx.fillStyle='#fff6e3';ctx.fillRect(-9,-12,20,4);XM.dot(ctx,-1,-23,3.2,'#fff6e3');
    ctx.restore();
  }
  function drawFlappyXmas(v){
    var ctx=flappyCtx,decorTime=flappyGame&&flappyGame.startedAt?gameElapsedMs(flappyGame)/1000:0,zone=Math.floor(decorTime/45)%3,t=XM.time(decorTime);
    var sky=ctx.createLinearGradient(0,-v.top,0,320);sky.addColorStop(0,['#1a2350','#24184a','#0d1633'][zone]);sky.addColorStop(1,['#5b6aa6','#7a5a8f','#34507e'][zone]);ctx.fillStyle=sky;ctx.fillRect(0,-v.top,480,360+v.top);
    if(v.top>40){XM.aurora(ctx,480,360,decorTime,{top:-v.top,depth:v.top,alpha:.28});sceneStars(ctx,480,-v.top,0,decorTime,44);}
    for(var i=0;i<46;i++){ctx.globalAlpha=.4+.4*Math.sin(t*2+i);ctx.fillStyle=i%6?'#e9efff':'#ffe2a0';ctx.fillRect((i*89+17)%480,(i*37+5)%190,i%9?1.3:2.4,i%9?1.3:2.4);}ctx.globalAlpha=1;
    ctx.globalAlpha=.07;XM.dot(ctx,390,62,40,'#fff4cf');ctx.globalAlpha=1;XM.dot(ctx,390,62,27,'#fbf1cf');XM.dot(ctx,381,55,4,'#e8dcb4');XM.dot(ctx,398,70,3,'#e8dcb4');XM.dot(ctx,394,52,2,'#e8dcb4');
    // Every 30 active seconds a reindeer sleigh crosses in front of the moon.
    var lap=decorTime%30;if(lap>4&&lap<14){var sx=520-(lap-4)*62,sy=70+Math.sin(lap*1.3)*8;ctx.fillStyle='#152043';
      for(var r=0;r<3;r++){var rx=sx-28-r*22,leg=Math.sin(t*9+r)*3;ctx.beginPath();ctx.ellipse(rx,sy,9,4,0,0,Math.PI*2);ctx.fill();ctx.fillRect(rx-9,sy+1,2,6+leg);ctx.fillRect(rx+6,sy+1,2,6-leg);ctx.beginPath();ctx.moveTo(rx-8,sy-2);ctx.lineTo(rx-12,sy-8);ctx.lineTo(rx-10,sy-9);ctx.lineTo(rx-7,sy-3);ctx.fill();ctx.strokeStyle='#152043';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(rx-12,sy-8);ctx.lineTo(rx-15,sy-13);ctx.moveTo(rx-11,sy-9);ctx.lineTo(rx-9,sy-14);ctx.stroke();}
      ctx.strokeStyle='#152043';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(sx-24,sy);ctx.lineTo(sx-6,sy+2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(sx-6,sy-4);ctx.lineTo(sx+20,sy-4);ctx.lineTo(sx+24,sy-12);ctx.lineTo(sx+20,sy+4);ctx.lineTo(sx-4,sy+4);ctx.closePath();ctx.fill();ctx.fillRect(sx-8,sy+7,32,2);
      if(Math.floor(t*4)%2===0){ctx.globalAlpha=.5;XM.dot(ctx,sx-49,sy-3,4,'#ff5d6c');ctx.globalAlpha=1;}XM.dot(ctx,sx-49,sy-3,1.6,'#ff5d6c');}
    ctx.fillStyle='rgba(176,190,230,.28)';flappyGame.clouds.forEach(drawFlappyCloud);
    // Two rows of snowy roofs with lit windows and curling chimney smoke.
    [[.22,'#2c3a66',232,'#3b4c80'],[.5,'#1f2b52',262,'#2b3a69']].forEach(function(row,ri){
      var span=96;for(var hx=-((decorTime*60*row[0])%span)-span;hx<480+span;hx+=span){
        var idx=Math.round((hx+decorTime*60*row[0])/span),hh=26+((idx*37)%3)*14+ri*6,top=row[2]-hh;ctx.fillStyle=row[1];ctx.fillRect(hx+6,top,span-18,320-top);
        XM.poly(ctx,[[hx,top+2],[hx+(span-6)/2,top-24],[hx+span-6,top+2]],row[3]);XM.poly(ctx,[[hx+4,top-1],[hx+(span-6)/2,top-22],[hx+span-10,top-1],[hx+(span-6)/2,top-15]],'#e8f1ff');
        for(var wy=0;wy<2;wy++)for(var wx=0;wx<3;wx++){var lit=(idx*7+wx*3+wy*5)%4!==0;ctx.fillStyle=lit?'#ffcf6e':'#172243';ctx.fillRect(hx+16+wx*22,top+8+wy*18,9,11);if(lit&&ri===1){ctx.fillStyle='#e8913f';ctx.fillRect(hx+20,top+8+wy*18,1,11);}}
        if(ri===1&&idx%2===0){ctx.fillStyle='rgba(225,232,250,.35)';for(var puff=0;puff<3;puff++)XM.dot(ctx,hx+span-26+Math.sin(t*1.5+puff+idx)*3,top-34-puff*9,4+puff*1.5,'rgba(225,232,250,.35)');ctx.fillStyle='#7b3a33';ctx.fillRect(hx+span-30,top-26,9,14);}
      }
    });
    XM.snow(ctx,480,320,decorTime,30,{speed:20,alpha:.8});
    sceneSnow(ctx,480,-v.top,-30,decorTime,Math.round(v.top/9),{speed:20,alpha:.8,seed:60});
    flappyGame.pipes.forEach(drawFlappyXmasPipe);drawCloudCeiling(ctx,480,v.top,decorTime);
    drawFlappyXmasRobin(flappyGame.bird);
    var ground=ctx.createLinearGradient(0,320,0,360);ground.addColorStop(0,'#f2f8ff');ground.addColorStop(1,'#c6d6ea');ctx.fillStyle=ground;ctx.fillRect(0,320,480,40);
    XM.string(ctx,XM.sag(0,326,480,326,0,24).map(function(p){return [((p[0]-decorTime*14)%500+500)%500-10,p[1]+Math.sin(p[0]*.05)*2];}).sort(function(a,b){return a[0]-b[0];}),decorTime,{r:2.4,wire:'#9fb2c9'});
    ctx.fillStyle='rgba(110,140,180,.3)';for(var f=0;f<9;f++){var fx=((f*57-decorTime*14)%520+520)%520-20;ctx.beginPath();ctx.ellipse(fx,346+(f%2)*6,6,2,0,0,Math.PI*2);ctx.fill();}
    drawNearGround(ctx,480,357,v.bottom+3,decorTime*30);
  }
  function drawFlappyGame(){
    var v=prepareScene(el('flappyCanvas'),flappyCtx,480,360,.58,tallFrame(el('flappyCanvas'))?72:0);
    if(flappyGame&&currentGameSeason()==='christmas'){drawFlappyXmas(v);return;}
    var ctx = flappyCtx;
    var sky = ctx.createLinearGradient(0, -v.top, 0, 320);
    var decorTime=flappyGame&&flappyGame.startedAt?(gameElapsedMs(flappyGame))/1000:0,zone=Math.floor(decorTime/45)%3;
    var halloween=nightHalloween();
    sky.addColorStop(0,(halloween?['#201b39','#362440','#101a32']:['#72d4eb','#edaa9c','#263857'])[zone]);sky.addColorStop(1,(halloween?['#76536e','#8a5664','#434c6d']:['#d9f6f1','#fff1c4','#829eac'])[zone]);
    ctx.fillStyle = sky; ctx.fillRect(0, -v.top, 480, 360+v.top);
    if(v.top&&(halloween||zone===2))sceneStars(ctx,480,-v.top,0,decorTime,40);
    if (!flappyGame) return;
    ctx.fillStyle = halloween?'rgba(144,132,163,.35)':'rgba(255,255,255,.78)';
    flappyGame.clouds.forEach(drawFlappyCloud);
    ctx.fillStyle=(halloween?['#514761','#624559','#303f59']:['#8abdc0','#bc9096','#536d88'])[zone];
    for(var i=0;i<7;i++){var hillX=((i*115-decorTime*10)%780+780)%780-150;ctx.beginPath();ctx.moveTo(hillX,320);ctx.lineTo(hillX+90,220+(i%3)*15);ctx.lineTo(hillX+190,320);ctx.fill();}
    if(!halloween){ctx.fillStyle=zone===2?'#f6efca':'#ffecc0';ctx.beginPath();ctx.arc(390,55-v.top*.6,(zone===2?18:26)+v.top*.04,0,Math.PI*2);ctx.fill();}
    if(zone===2)for(var i=0;i<20;i++){ctx.fillRect((i*73)%480,18+(i*41)%155,2,2);}
    else if(Math.floor(decorTime/12)%2===1){ctx.fillStyle='#dc89a8';ctx.beginPath();ctx.ellipse(400-(decorTime*7)%500,105,14,20,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#bca78d';ctx.beginPath();ctx.moveTo(400-(decorTime*7)%500,125);ctx.lineTo(400-(decorTime*7)%500,150);ctx.stroke();}
    drawTallSeasonSky(ctx,480,360,decorTime,v.top);
    flappyGame.pipes.forEach(drawFlappyPipe);drawCloudCeiling(ctx,480,v.top,decorTime);
    drawFlappyBird(flappyGame.bird);
    ctx.fillStyle = halloween?'#4a5148':'#9bd36a'; ctx.fillRect(0, 320, 480, 40);
    ctx.fillStyle = halloween?'#9b825b':'#68ad46'; ctx.fillRect(0, 320, 480, 6);drawSeasonToken(ctx,455,343,10);
    for(var i=0;i<12;i++){var flowerX=((i*47-decorTime*14)%500+500)%500;ctx.fillStyle=['#ef96af','#f3d079','#abbef9'][i%3];ctx.beginPath();ctx.arc(flowerX,338+(i%3)*6,3,0,Math.PI*2);ctx.fill();}
    drawNearGround(ctx,480,358,v.bottom+2,decorTime*30);
  }

  function runFlappyGame(now){
    if (!flappyGame || !flappyGame.active) return;
    if(flappyGame.pausedAt!=null){flappyGame.lastFrame=now;flappyGameFrame=requestAnimationFrame(runFlappyGame);return;}
    if(flappyGame.startedAt&&gameBudgetElapsedMs(flappyGame)>=GAME_DURATION_MS){finishGameTime(flappyGame);return;}
    simulateGameFrame(flappyGame,now,updateFlappyGame);
    drawFlappyGame();
    updateFlappyHud();
    if (flappyGame && flappyGame.active) flappyGameFrame = requestAnimationFrame(runFlappyGame);
  }

  flappyWrap.addEventListener('pointerdown', function(e){
    e.preventDefault();
    flapRewardBird();
  });
  ['contextmenu','selectstart','dragstart'].forEach(function(eventName){
    flappyWrap.addEventListener(eventName, function(e){ e.preventDefault(); });
  });
  flappyHomeBtn.addEventListener('click', function(){
    leaveGame('flappy',function(){
    exitGameFullscreen();
    stopFlappyGame();
    renderHome();
    });
  });
  flappyAgainBtn.addEventListener('click', function(){
    stopFlappyGame();
    openRewardGameChoice();
  });

  // ---------- Turmbauer reward game ----------
  var towerGame = null;
  var towerGameFrame = null;
  var TOWER_BLOCK_HEIGHT = 27;
  var TOWER_COLORS = ['#6c5ce7','#00b894','#fdcb6e','#e17055','#0984e3','#e84393'];

  function towerGameScore(){
    if (!towerGame) return 0;
    return towerGame.totalPlaced * 20 + towerGame.perfects * 10;
  }

  function updateTowerHud(){
    if (!towerGame) return;
    var elapsed = towerGame.startedAt ? gameElapsedMs(towerGame) : 0;
    var remaining = GAME_DURATION_MS - gameBudgetElapsedMs(towerGame);
    setHudText(towerTime, formatGameTime(remaining));
    setHudText(towerAttempts, 'Versuch: ' + Math.min(towerGame.attempts + 1, GAME_MAX_ATTEMPTS) +
      '/' + GAME_MAX_ATTEMPTS);
    setHudText(towerScore, 'Punkte: ' + towerGameScore() + ' · Höhe: ' + towerGame.height);
    setHudText(towerBest, 'Rekord: ' + state.reward.bestTowerScore);
  }

  function createTowerMovingBlock(){
    var top = towerGame.blocks[towerGame.blocks.length - 1];
    var direction = towerGame.height % 2 === 0 ? 1 : -1;
    var colorIndex = (towerGame.totalPlaced + 1) % TOWER_COLORS.length;
    var blockColor = colorIndex === 0
      ? arcadeHost.profile.themeColor()
      : TOWER_COLORS[colorIndex];
    towerGame.moving = {
      x:direction > 0 ? 8 : 472 - top.w,
      y:top.y - TOWER_BLOCK_HEIGHT,
      w:top.w,
      h:TOWER_BLOCK_HEIGHT,
      vx:direction * (145 + Math.min(170, towerGame.totalPlaced * 4.5)),
      color:blockColor
    };
  }

  function resetTowerAttempt(){
    if (!towerGame) return;
    towerGame.height = 0;
    towerGame.cameraY = 0;
    towerGame.altitudeNotice = null;
    towerGame.flash = 0;
    towerGame.blocks = [{
      x:140, y:438, w:200, h:TOWER_BLOCK_HEIGHT,
      color:arcadeHost.profile.themeColor()
    }];
    towerGame.moving = null;
    towerGame.running = false;
    towerGame.awaitingStart = true;
    createTowerMovingBlock();
  }

  function startTowerGame(demoMode){
    var isDemo = demoMode === true;
    if (!isDemo && (!state.reward || state.reward.availablePlays < 1)) return;
    towerAgainBtn.style.display = 'none';
    towerGame = {
      active:true,
      running:false,
      awaitingStart:true,
      isDemo:isDemo,
      rewardConsumed:false,
      startedAt:null,
      lastFrame:performance.now(),
      attempts:0,
      height:0,
      totalPlaced:0,
      perfects:0,
      flash:0,
      blocks:[],
      moving:null
    };
    resetTowerAttempt();
    towerOverlayTitle.textContent = 'Bereit?';
    towerOverlayText.textContent = 'Tippe zum Starten. Beim nächsten Mal setzt du den Stein.'+keyboardHint('Am Rechner: Leertaste.');
    towerOverlay.hidden = false;legacyLeaders('tower',towerGame,true);
    showScreen(screenTower);
    updateTowerHud();
    drawTowerGame();
    towerGameFrame = requestAnimationFrame(runTowerGame);
  }

  function beginTowerAttempt(){
    if (!towerGame || !towerGame.active || !towerGame.awaitingStart || retryHeld(towerGame)) return false;
    if (towerGame.startedAt && gameBudgetElapsedMs(towerGame) >= GAME_DURATION_MS){
      timeLimit(towerGame,function(){finishTowerGame('Zeit geschafft!','Nach drei Minuten startet kein weiterer Versuch—super gebaut!');});
      return false;
    }
    if (!towerGame.startedAt){
      if (!towerGame.isDemo && !consumeRewardPlay(towerGame)) return false;
      towerGame.startedAt = Date.now();
    }
    towerGame.awaitingStart = false;
    towerGame.running = true;
    towerGame.lastFrame = performance.now();
    towerOverlay.hidden = true;
    return true;
  }

  function placeTowerBlock(){if(towerGame&&towerGame.pausedAt!=null)return;
    if (!towerGame || !towerGame.active) return;
    if (towerGame.awaitingStart){
      beginTowerAttempt();
      return;
    }
    if (!towerGame.running) return;
    var moving = towerGame.moving;
    var top = towerGame.blocks[towerGame.blocks.length - 1];
    var left = Math.max(moving.x, top.x);
    var right = Math.min(moving.x + moving.w, top.x + top.w);
    var overlap = right - left;
    if (overlap <= 0){
      crashTowerBlock();
      return;
    }
    if (Math.abs(moving.x - top.x) <= 4){
      left = top.x;
      overlap = top.w;
      towerGame.perfects++;
      towerGame.flash = .22;
    }
    towerGame.blocks.push({
      x:left, y:moving.y, w:overlap, h:TOWER_BLOCK_HEIGHT, color:moving.color
    });
    towerGame.height++;
    towerGame.totalPlaced++;
    // Keep fixed world coordinates. The camera moves the entire scene, so
    // ground and scenery descend together rather than leaving grass attached.
    towerGame.cameraY = Math.max(0, 120 - moving.y);
    if (towerGame.height % 10 === 0){
      towerGame.altitudeNotice = { text:towerGame.height + '. Etage · ' +
        (towerGame.height < 20 ? 'Vogelflug!' : towerGame.height < 30 ? 'Flughöhe erreicht!' :
          towerGame.height % 20 === 10 ? 'Shuttle voraus!' : 'Hallo, Raumstation!'),
        until:gameElapsedMs(towerGame) + 3500 };
    }
    createTowerMovingBlock();
    updateTowerHud();
  }

  function crashTowerBlock(){
    if (!towerGame || !towerGame.running) return;
    towerGame.running = false;
    towerGame.attempts++;
    playWrongSound();
    updateTowerHud();
    if (towerGame.attempts >= GAME_MAX_ATTEMPTS){
      finishTowerGame('Drei Türme gebaut!', 'Deine nächste Belohnung wartet beim nächsten Lernziel.');
      return;
    }
    if (gameBudgetElapsedMs(towerGame) >= GAME_DURATION_MS){
      timeLimit(towerGame,function(){finishTowerGame('Zeit geschafft!','Dein letzter laufender Turm ist jetzt beendet—super gebaut!');});
      return;
    }
    createTowerMovingBlock();holdRetry(towerGame);towerGame.awaitingStart=true;
    towerOverlayTitle.textContent = 'Knapp! Noch ' + (GAME_MAX_ATTEMPTS - towerGame.attempts) +
      (GAME_MAX_ATTEMPTS - towerGame.attempts === 1 ? ' Versuch' : ' Versuche');
    towerOverlayText.textContent = 'Tippe, um deinen Turm weiterzubauen.';
    towerOverlay.hidden = false;legacyLeaders('tower',towerGame,false);
  }

  function finishTowerGame(title, message){
    if (!towerGame || !towerGame.active) return;
    towerGame.active = false;
    towerGame.running = false;
    var finalScore = towerGameScore();
    var isRecord = finalScore > state.reward.bestTowerScore;
    if (isRecord){
      state.reward.bestTowerScore = finalScore;
      saveState();
    }
    legacyResult('tower',towerGame,finalScore);
    updateTowerHud();
    towerOverlayTitle.textContent = title;
    towerOverlayText.textContent = message + ' ' + towerGame.totalPlaced +
      (towerGame.totalPlaced === 1 ? ' Etage' : ' Etagen') + ' · ' + towerGame.perfects +
      ' perfekt · ' + finalScore + ' Punkte' +
      (isRecord ? ' · Neuer Rekord!' : ' · Rekord: ' + state.reward.bestTowerScore);
    towerOverlay.hidden = false;
    updatePlayAgainButton(towerAgainBtn, towerGame.isDemo);
    playFanfareSound();
  }

  function stopTowerGame(){
    if (towerGame){
      var score = towerGameScore();
      if (score > state.reward.bestTowerScore){
        state.reward.bestTowerScore = score;
        saveState();
      }
      if (towerGame.resultPending) arcadeSaveResult('tower',towerGame,score);
      towerGame.active = false;
    }
    if (towerGameFrame) cancelAnimationFrame(towerGameFrame);
    towerGameFrame = null;
    towerGame = null;
    towerOverlay.hidden = true;
  }

  function updateTowerGame(dt){
    if (!towerGame.running) return;
    dt=activeGameStep(towerGame,dt);if(!dt)return;
    var moving = towerGame.moving;
    moving.x += moving.vx * dt;
    if (moving.x < 8){
      moving.x = 8;
      moving.vx = Math.abs(moving.vx);
    }
    if (moving.x + moving.w > 472){
      moving.x = 472 - moving.w;
      moving.vx = -Math.abs(moving.vx);
    }
    towerGame.flash = Math.max(0, towerGame.flash - dt);
  }

  // Christmas: "Lebkuchen-Turm". Each floor is a gingerbread slab with piped icing and
  // sugar pearls in the floor's usual colour, so the colour sequence stays readable.
  function drawTowerXmasBlock(block){
    var ctx=towerCtx,x=block.x,y=block.y,w=block.w,h=block.h-2;
    var dough=ctx.createLinearGradient(0,y,0,y+h);dough.addColorStop(0,'#c98549');dough.addColorStop(1,'#a2602f');
    ctx.fillStyle=dough;ctx.fillRect(x,y,w,h);ctx.fillStyle='#7d4623';ctx.fillRect(x,y+h-3,w,3);
    ctx.fillStyle='#fffaf0';ctx.fillRect(x,y,w,4);
    for(var d=x+4;d<x+w-3;d+=9)XM.dot(ctx,d,y+4,2.2,'#fffaf0');
    if(w>16)XM.icing(ctx,x+4,y+h*.62,w-8,2.2,'#fffaf0',1.6,Math.max(1,Math.round(w/14)));
    for(var p=x+10;p<x+w-6;p+=20){XM.dot(ctx,p,y+h*.36,3.2,block.color);XM.dot(ctx,p-1,y+h*.36-1,1,'rgba(255,255,255,.7)');}
  }
  function drawTowerXmasSky(object,time,space){
    var ctx=towerCtx;ctx.save();
    if(object.kind==='plane'){
      // Santa's sleigh tows the banner; three reindeer run on the air.
      ctx.globalAlpha=1-space;ctx.translate((time*26+object.level*61)%720-120,object.y);
      for(var r=0;r<3;r++){var rx=72+r*26,leg=Math.sin(time*9+r)*4;ctx.fillStyle='#9a6a45';ctx.beginPath();ctx.ellipse(rx,0,10,5,0,0,Math.PI*2);ctx.fill();ctx.fillRect(rx-8,2,2,8+leg);ctx.fillRect(rx+6,2,2,8-leg);
        ctx.beginPath();ctx.ellipse(rx+11,-6,4,3.5,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#5e3c25';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(rx+10,-9);ctx.lineTo(rx+8,-15);ctx.lineTo(rx+5,-17);ctx.moveTo(rx+12,-9);ctx.lineTo(rx+15,-15);ctx.stroke();
        XM.dot(ctx,rx+15,-5,r===2?2.4:1,r===2?'#ff3048':'#3b2a20');}
      ctx.strokeStyle='#c99b45';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(38,-2);ctx.lineTo(70,0);ctx.stroke();
      ctx.fillStyle='#c8323f';ctx.beginPath();ctx.moveTo(-30,-12);ctx.lineTo(28,-12);ctx.quadraticCurveTo(40,-12,40,-2);ctx.lineTo(36,8);ctx.lineTo(-26,8);ctx.quadraticCurveTo(-34,0,-30,-12);ctx.fill();
      ctx.strokeStyle='#ffd27a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-32,14);ctx.lineTo(38,14);ctx.quadraticCurveTo(48,14,46,6);ctx.stroke();ctx.fillStyle='#ffd27a';ctx.fillRect(-28,-12,64,3);
      XM.gift(ctx,-24,-26,14,14,'#2f8a5f','#ffd27a');XM.gift(ctx,-8,-22,11,10,'#6cc4ff','#ffffff');
      ctx.fillStyle='#c8323f';ctx.beginPath();ctx.arc(14,-18,7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffe0c2';ctx.beginPath();ctx.arc(19,-20,4,0,Math.PI*2);ctx.fill();XM.hat(ctx,15,-24,5);ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(20,-16,3.5,0,Math.PI);ctx.fill();
      ctx.strokeStyle='#c99b45';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-30,-2);ctx.lineTo(-66,1);ctx.stroke();
      ctx.fillStyle='#fff5d6';ctx.fillRect(-142,-12,76,25);ctx.strokeStyle='#c8323f';ctx.lineWidth=2;ctx.strokeRect(-142,-12,76,25);ctx.fillStyle='#8a2a33';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(arcadeHost.strings.towerBanner,-104,5);
    }else if(object.kind==='birds'){
      ctx.globalAlpha=1-space;var x=(time*28+object.level*47)%620-70;
      for(var flake=0;flake<4;flake++){var fx=x+flake*34,fy=object.y+Math.sin(time*1.6+flake)*9+flake%2*14;ctx.save();ctx.translate(fx,fy);ctx.rotate(XM.time(time)*.6+flake);XM.flake(ctx,0,0,9+flake%2*3,'#ffffff',2);ctx.restore();}
    }else if(object.kind==='station'){
      // A giant Christmas star with soft rays hangs in orbit.
      var left=Math.floor(object.level/10)%4>=2;ctx.translate((left?100:365)+Math.sin(time*.7+object.level)*12,object.y);
      ctx.rotate(Math.sin(time*.3)*.15);ctx.globalAlpha=.2;XM.star(ctx,0,0,58,'#ffe9a8',.2,8);ctx.globalAlpha=1;
      XM.star(ctx,0,0,34,'#f0b84d',.5);XM.star(ctx,0,-1,26,'#ffd27a',.5);XM.dot(ctx,0,0,6,'#fff6d8');
    }else{ctx.restore();drawTowerSkyObject(object,time,space);return;}
    ctx.restore();
  }
  function drawTowerXmasGround(scene,time,floor){
    var ctx=towerCtx,gy=scene.groundY;
    if(gy<floor+120){
      ctx.fillStyle='#d8e6f4';ctx.beginPath();ctx.moveTo(0,gy);ctx.quadraticCurveTo(90,gy-70,200,gy);ctx.quadraticCurveTo(350,gy-85,480,gy);ctx.fill();
      // A tiny village between the hills: snowy roofs, warm windows, one big tree.
      [[30,42,30],[78,34,24],[350,46,30],[402,38,26]].forEach(function(hs,i){var hx=hs[0],hw=hs[1],hh=hs[2];ctx.fillStyle=i%2?'#7c4b52':'#5b4a7a';ctx.fillRect(hx,gy-hh,hw,hh);XM.poly(ctx,[[hx-4,gy-hh+1],[hx+hw/2,gy-hh-16],[hx+hw+4,gy-hh+1]],'#f4f9ff');ctx.fillStyle='#ffcf6e';ctx.fillRect(hx+6,gy-hh+8,7,8);ctx.fillRect(hx+hw-13,gy-hh+8,7,8);});
      XM.fir(ctx,446,gy-2,62,{lights:true,star:true,time:time});XM.fir(ctx,128,gy-2,34,{});XM.fir(ctx,318,gy-2,28,{});
    }
    if(gy<floor){var snow=ctx.createLinearGradient(0,gy,0,gy+15);snow.addColorStop(0,'#ffffff');snow.addColorStop(1,'#d6e4f2');ctx.fillStyle=snow;ctx.fillRect(0,gy,480,floor-gy);}
  }
  function drawTowerBlock(block){
    if(currentGameSeason()==='christmas'){drawTowerXmasBlock(block);return;}
    var inset = Math.min(6, block.w / 3);
    towerCtx.fillStyle = block.color;
    towerCtx.fillRect(block.x, block.y, block.w, block.h - 2);
    towerCtx.fillStyle = 'rgba(255,255,255,.18)';
    towerCtx.fillRect(block.x + inset, block.y + 3, Math.max(0, block.w - inset * 2), 4);
  }

  // above/below: extra visible height around the 480 unit world on tall screens.
  function towerSceneSpec(height, cameraY, above, below){
    var objects = [];
    function add(kind, level){
      var y = 438 - level * TOWER_BLOCK_HEIGHT - 80 + cameraY;
      if (height >= level && y > -90 - (above||0) && y < 540 + (below||0)) objects.push({ kind:kind, level:level, y:y });
    }
    [10, 14, 18].forEach(function(level){ add('birds', level); });
    [20, 24, 28].forEach(function(level){ add('plane', level); });
    for (var level = Math.max(30, Math.floor((height - 25) / 10) * 10); level <= height; level += 10){
      add(level % 20 === 10 ? 'shuttle' : 'station', level);
    }
    return { space:Math.max(0, Math.min(1, (height - 20) / 10)), groundY:465 + cameraY, objects:objects };
  }

  function towerBlendColor(from, to, blend){
    return 'rgb(' + from.map(function(value, index){ return Math.round(value + (to[index] - value) * blend); }).join(',') + ')';
  }

  function drawTowerSkyObject(object, time, space){
    var ctx = towerCtx;
    ctx.save();
    if (object.kind === 'birds'){
      ctx.globalAlpha = 1 - space;
      var x = (time * 32 + object.level * 47) % 620 - 70;
      for (var bird = 0; bird < 3; bird++){
        var bx = x + bird * 28, by = object.y + Math.sin(time * 2 + bird) * 7 + bird % 2 * 12;
        var wing = Math.sin(time * 9 + bird) * 8;
        ctx.strokeStyle = '#384e69'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx - 11, by - wing); ctx.quadraticCurveTo(bx - 4, by - 7, bx, by);
        ctx.quadraticCurveTo(bx + 4, by - 7, bx + 11, by - wing); ctx.stroke();
        ctx.fillStyle = '#ffd36c'; ctx.beginPath(); ctx.moveTo(bx + 2, by); ctx.lineTo(bx + 7, by + 2); ctx.lineTo(bx + 2, by + 4); ctx.fill();
      }
    } else if (object.kind === 'plane'){
      ctx.globalAlpha = 1 - space;
      ctx.translate((time * 26 + object.level * 61) % 720 - 120, object.y);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#477397'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-38, -5); ctx.lineTo(-47, -24); ctx.lineTo(-35, -24); ctx.lineTo(-20, -8);
      ctx.lineTo(32, -8); ctx.quadraticCurveTo(55, -6, 60, 2); ctx.quadraticCurveTo(50, 10, -36, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ef8e78'; ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-25, 29); ctx.lineTo(-10, 29); ctx.lineTo(20, 4); ctx.fill();
      ctx.fillStyle = '#66b9dc'; for (var window = 0; window < 5; window++) ctx.fillRect(-18 + window * 11, -3, 6, 5);
      ctx.strokeStyle = '#7493ab'; ctx.beginPath(); ctx.moveTo(-43, 1); ctx.lineTo(-66, 1); ctx.stroke();
      ctx.fillStyle = '#fff5b9'; ctx.fillRect(-142, -12, 76, 25); ctx.fillStyle = '#705a43'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(arcadeHost.strings.towerBanner, -104, 5);
    } else {
      var left = Math.floor(object.level / 10) % 4 >= 2;
      ctx.translate((left ? 100 : 365) + Math.sin(time * .7 + object.level) * 18, object.y + Math.sin(time + object.level) * 6);
      if (object.kind === 'shuttle'){
        ctx.rotate(-.35);
        ctx.fillStyle = '#ffce68'; ctx.beginPath(); ctx.moveTo(-8, 27); ctx.lineTo(Math.sin(time * 12) * 5, 52); ctx.lineTo(8, 27); ctx.fill();
        ctx.fillStyle = '#edf6ff'; ctx.strokeStyle = '#869bb7'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -35); ctx.quadraticCurveTo(13, -19, 10, 9); ctx.lineTo(29, 29); ctx.lineTo(7, 23); ctx.lineTo(-7, 23); ctx.lineTo(-29, 29); ctx.lineTo(-10, 9); ctx.quadraticCurveTo(-13, -19, 0, -35); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#65bee4'; ctx.fillRect(-5, -14, 10, 7);
        ctx.strokeStyle = '#2c425d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-27, 28); ctx.lineTo(-8, 22); ctx.lineTo(8, 22); ctx.lineTo(27, 28); ctx.stroke();
      } else {
        ctx.rotate(Math.sin(time * .2) * .12);
        ctx.strokeStyle = '#b6c7df'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-57, 0); ctx.lineTo(57, 0); ctx.stroke();
        ctx.fillStyle = '#4579cb'; ctx.strokeStyle = '#9dc9ff'; ctx.lineWidth = 1;
        [-57, 29].forEach(function(x){ ctx.fillRect(x, -24, 28, 48); ctx.strokeRect(x, -24, 28, 48);
          for (var grid = 1; grid < 4; grid++){ ctx.beginPath(); ctx.moveTo(x, -24 + grid * 12); ctx.lineTo(x + 28, -24 + grid * 12); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(x + 14, -24); ctx.lineTo(x + 14, 24); ctx.stroke();
        });
        ctx.fillStyle = '#e6eaf4'; ctx.fillRect(-22, -9, 44, 18); ctx.fillRect(-9, -23, 18, 46);
        ctx.fillStyle = '#74d7dd'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d5e1f2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(8, -34); ctx.stroke();
        ctx.fillStyle = '#ffdb7d'; ctx.beginPath(); ctx.arc(9, -35, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawTowerGame(){
    var v=prepareScene(el('towerCanvas'),towerCtx,480,480,.62),floor=480+v.bottom;
    if (!towerGame) return;
    var g = towerGame, ctx = towerCtx, camera = g.cameraY || 0;
    var scene = towerSceneSpec(g.height, camera, v.top, v.bottom), time = gameElapsedMs(g) / 1000;
    var sky = ctx.createLinearGradient(0, -v.top, 0, floor);
    var halloween=nightHalloween(),xmas=currentGameSeason()==='christmas';
    sky.addColorStop(0, towerBlendColor(halloween?[27,24,49]:xmas?[52,72,128]:[223,246,255], [7,12,36], scene.space));
    sky.addColorStop(1, towerBlendColor(halloween?[119,70,88]:xmas?[244,196,170]:[255,242,211], [26,16,64], scene.space));
    ctx.fillStyle = sky; ctx.fillRect(0, -v.top, 480, floor+v.top);if(xmas){sceneStars(ctx,480,-v.top,0,time,v.top?30:0);for(var glint=0;glint<30;glint++){ctx.globalAlpha=(.25+.35*Math.sin(XM.time(time)*2+glint))*(1-scene.space*.5);ctx.fillStyle='#fff3d6';ctx.fillRect((glint*131+17)%480,((glint*71+camera*.3)%240+240)%240,1.6,1.6);}ctx.globalAlpha=1;sceneSnow(ctx,480,-v.top,floor,time,40+Math.round((v.top+v.bottom)/10),{speed:22,alpha:.75*(1-scene.space)+.1});}else drawTallSeasonSky(ctx,480,480,time,v.top);
    if (scene.space > 0){
      ctx.save(); ctx.globalAlpha = scene.space;
      var starSpan = floor + v.top;
      for (var star = 0; star < (starSpan > 600 ? 84 : 48); star++){
        ctx.fillStyle = star % 4 === 0 ? '#ffe5a0' : '#e9f3ff';
        var size = star % 7 === 0 ? 3 : 1.5;
        ctx.fillRect((star * 137 + 29) % 480, ((star * 83 + camera * .15) % starSpan + starSpan) % starSpan - v.top, size, size);
      }
      ctx.restore();
    }
    // Clouds and distant hills move down too; nothing stays glued to the floor.
    ctx.save(); ctx.globalAlpha = (1 - scene.space)*(xmas?.45:1); ctx.fillStyle = 'rgba(255,255,255,.7)';
    (v.top > 60 ? [0, 1, 2, 3, 4] : [0, 1, 2]).forEach(function(index){
      var x = (50 + index * 165) % 495 + Math.sin(time * .2 + index) * 12;
      var y = 65 + index % 2 * 35 + camera * .6 - (index > 2 ? 130 + index * 12 : 0);
      if (y > floor + 50) return;
      ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.arc(x + 23, y - 8, 26, 0, Math.PI * 2); ctx.arc(x + 49, y + 2, 18, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    if (xmas) drawTowerXmasGround(scene,time,floor);
    else if (scene.groundY < floor + 80){
      ctx.fillStyle = '#a6ca85'; ctx.beginPath(); ctx.moveTo(0, scene.groundY); ctx.quadraticCurveTo(90, scene.groundY - 65, 200, scene.groundY); ctx.quadraticCurveTo(350, scene.groundY - 80, 480, scene.groundY); ctx.fill();
    }
    if (!xmas && scene.groundY < floor){
      ctx.fillStyle = '#b8dc87'; ctx.fillRect(0, scene.groundY, 480, Math.max(15, floor - scene.groundY));
      ctx.fillStyle = '#7fba66'; ctx.fillRect(0, scene.groundY, 480, 4);
    }
    if (v.bottom && scene.groundY + 15 < floor) drawNearGround(ctx, 480, scene.groundY + 15, 465 + v.bottom, 0);
    scene.objects.forEach(function(object){ if(xmas)drawTowerXmasSky(object,time,scene.space);else drawTowerSkyObject(object, time, scene.space); });
    ctx.save(); ctx.translate(0, camera);
    g.blocks.forEach(function(block){
      if (block.y + camera + block.h >= -v.top && block.y + camera <= floor) drawTowerBlock(block);
    });
    if (g.moving) drawTowerBlock(g.moving);
    ctx.restore();
    if (g.altitudeNotice && gameElapsedMs(g) < g.altitudeNotice.until){
      ctx.fillStyle = scene.space > .5 ? '#fff0a9' : '#3c526b'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(g.altitudeNotice.text, 240, 28);
    }
    if (g.flash > 0){
      ctx.fillStyle = 'rgba(255,255,255,' + (g.flash * 2) + ')'; ctx.fillRect(0, -v.top, 480, floor + v.top);
    }
  }

  function runTowerGame(now){
    if (!towerGame || !towerGame.active) return;
    if(towerGame.pausedAt!=null){towerGame.lastFrame=now;towerGameFrame=requestAnimationFrame(runTowerGame);return;}
    if(towerGame.startedAt&&gameBudgetElapsedMs(towerGame)>=GAME_DURATION_MS){finishGameTime(towerGame);return;}
    simulateGameFrame(towerGame,now,updateTowerGame);
    drawTowerGame();
    updateTowerHud();
    if (towerGame && towerGame.active) towerGameFrame = requestAnimationFrame(runTowerGame);
  }

  towerWrap.addEventListener('pointerdown', function(e){
    e.preventDefault();
    placeTowerBlock();
  });
  ['contextmenu','selectstart','dragstart'].forEach(function(eventName){
    towerWrap.addEventListener(eventName, function(e){ e.preventDefault(); });
  });
  towerHomeBtn.addEventListener('click', function(){
    leaveGame('tower',function(){
    exitGameFullscreen();
    stopTowerGame();
    renderHome();
    });
  });
  towerAgainBtn.addEventListener('click', function(){
    stopTowerGame();
    openRewardGameChoice();
  });


  // Gravity Run: one-touch gravity, scrolling terrain and automatic recovery.
  var gravityGame=null, gravityFrame=null;
  var gravityCtx=el('gravityCanvas').getContext('2d');
  var GRAVITY_PORTRAIT_LEFT=190,GRAVITY_HOME_X=302, GRAVITY_ACCEL=530/(.5*.5); // 265 px crossing in 0.5 seconds.
  function resetGravityAttempt(){
    var g=gravityGame;
    g.elapsed=0;g.distance=0;g.spawnIn=1;g.wave=0;g.patternBag=[];g.patternHistory=[];g.patternPoolKey="";
    g.obstacles=[];g.gaps=[];g.platforms=[];g.items=[];g.superUntil=0;g.nextPowerAt=10;g.section="Auftakt";
    g.player={x:GRAVITY_HOME_X,y:293,w:36,h:39,vy:0,vx:0,gravity:1,grounded:true};
    g.running=false;g.awaitingStart=true;
  }
  function gravityScore(){return gravityGame?Math.floor(gravityGame.totalDistance/12)+gravityGame.bonusScore:0;}
  function updateGravityHud(){
    var g=gravityGame;if(!g)return;
    setHudText(el('gravityTime'), formatGameTime(Math.max(0,GAME_DURATION_MS-(g.startedAt?gameBudgetElapsedMs(g):0))));
    setHudText(el('gravityAttempts'), 'Versuch: '+Math.min(3,g.attempts+1)+'/3');
    setHudText(el('gravityScore'), 'Punkte: '+gravityScore());
    setHudText(el('gravityBest'), 'Rekord: '+state.reward.bestGravityScore);
    setHudText(el('gravityLevel'), g.section+' · '+gravityDifficulty(g.elapsed).level+'/6');
    setHudText(el('gravityCoins'), 'Münzen: '+g.coins+' · +'+g.bonusScore);
  }
  function startGravityGame(demo){
    if(demo!==true&&state.reward.availablePlays<1)return;
    stopGravityGame();
    gravityGame={active:true,isDemo:demo===true,rewardConsumed:false,startedAt:null,attempts:0,totalDistance:0,bonusScore:0,coins:0,lastFrame:performance.now()};
    resetGravityAttempt();el('gravityAgainBtn').style.display='none';
    el('gravityOverlayTitle').textContent='Bereit?';el('gravityOverlayText').textContent='Tippe zum Starten. Danach wechselt jedes Tippen die Schwerkraft.';el('gravityOverlay').hidden=false;legacyLeaders('gravity',gravityGame,true);
    showScreen(el('screen-gravity'));updateGravityHud();drawGravityGame();gravityFrame=requestAnimationFrame(runGravityGame);
  }
  function gravityTap(){if(gravityGame&&gravityGame.pausedAt!=null)return;
    var g=gravityGame;if(!g||!g.active)return;
    if(g.awaitingStart){
      if(retryHeld(g))return;
      if(g.startedAt&&gameBudgetElapsedMs(g)>=GAME_DURATION_MS){timeLimit(g,function(){finishGravityGame('Zeit geschafft!');});return;}
      if(!g.startedAt){if(!g.isDemo&&!consumeRewardPlay(g))return;g.startedAt=Date.now();}
      g.running=true;g.awaitingStart=false;g.lastFrame=performance.now();el('gravityOverlay').hidden=true;return;
    }
    if(g.running&&g.player.grounded){g.player.gravity*=-1;g.player.vy=0;g.player.grounded=false;}
  }
  function saveGravityRecord(){if(gravityGame&&gravityScore()>state.reward.bestGravityScore){state.reward.bestGravityScore=gravityScore();saveState();}}
  function finishGravityGame(title){
    var g=gravityGame;g.active=false;g.running=false;saveGravityRecord();legacyResult('gravity',g,gravityScore());updateGravityHud();
    el('gravityOverlayTitle').textContent=title;el('gravityOverlayText').textContent=gravityScore()+' Punkte · Deine nächste Belohnung wartet beim nächsten Lernziel.';el('gravityOverlay').hidden=false;updatePlayAgainButton(el('gravityAgainBtn'),g.isDemo);if(g.isDemo){el('gravityAgainBtn').style.display='block';el('gravityAgainBtn').textContent='Nochmal spielen';}
  }
  function loseGravityAttempt(){
    var g=gravityGame;if(!g.running)return;g.running=false;g.attempts++;playWrongSound();saveGravityRecord();
    if(g.attempts>=3){finishGravityGame('Drei Versuche gespielt!');return;}if(gameBudgetElapsedMs(g)>=GAME_DURATION_MS){timeLimit(g,function(){finishGravityGame('Zeit geschafft!');});return;}
    recoverGravity();holdRetry(g);el('gravityOverlayTitle').textContent='Noch '+(3-g.attempts)+' Versuche';el('gravityOverlayText').textContent='Tippe, um an dieser Stelle weiterzulaufen!';el('gravityOverlay').hidden=false;legacyLeaders('gravity',g,false);
  }
  function stopGravityGame(){saveGravityRecord();if(gravityGame&&gravityGame.resultPending)arcadeSaveResult('gravity',gravityGame,gravityScore());if(gravityFrame)cancelAnimationFrame(gravityFrame);gravityFrame=null;gravityGame=null;}
  function gravityDifficulty(elapsed){
    var level=Math.min(6,1+Math.floor(elapsed/15));
    return {level:level,speed:312+Math.min(108,elapsed*1.2),interval:1.65-(level-1)*.1,gapChance:.35+(level-1)*.065,pairedChance:(level-1)*.11};
  }
  function gravitySuperRemaining(){return gravityGame?Math.max(0,(gravityGame.superUntil-gameTimeStamp(gravityGame))/1000):0;}
  function collectGravityItems(){
    var g=gravityGame,p=g.player;
    g.items=g.items.filter(function(item){
      var dx=Math.max(p.x,Math.min(p.x+p.w,item.x))-item.x,dy=Math.max(p.y,Math.min(p.y+p.h,item.y))-item.y;
      if(dx*dx+dy*dy>item.r*item.r)return item.x+item.r>-20;
      if(item.type==='coin'){g.coins++;g.bonusScore+=20;}else{g.superUntil=gameTimeStamp(g)+10000;}
      return false;
    });
  }
  function recoverGravity(){
    var g=gravityGame,p=g.player;p.x=GRAVITY_HOME_X;p.vx=0;p.vy=0;p.gravity=1;p.y=293;p.grounded=true;
    // Remove only the hazard at the recovery point, not the world or its progression.
    g.obstacles=g.obstacles.filter(function(o){return o.x>p.x+p.w+50||o.x+o.w<p.x-50;});
    g.gaps=g.gaps.filter(function(o){return o.x>p.x+p.w+50||o.x+o.w<p.x-50;});
    g.awaitingStart=true;
  }
  var GRAVITY_SECTIONS=['Sprungtreppe','Slalom','Schluchtbrücken','Doppeldecker','Tunnel','Schluchtenwechsel','Inselkette','Mittelkorridor','Münzenbogen','Wolkenstufen','Tiefflug','Wechseltore','Trittsteine','Doppelbrücke','Münzensprint','Weggabelung','Zickzack','Felsenschlucht'];
  function nextGravityPattern(g,d){
    var pool=g.elapsed<10?[0,1,5,6,8,10,11,14]:GRAVITY_SECTIONS.map(function(_,i){return i;});
    var key=pool.join(',');
    if(!g.patternBag.length||g.patternPoolKey!==key){
      g.patternBag=pool.slice();g.patternPoolKey=key;
      for(var i=g.patternBag.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),v=g.patternBag[i];g.patternBag[i]=g.patternBag[j];g.patternBag[j]=v;}
    }
    var index=g.patternBag.findIndex(function(pattern){return g.patternHistory.indexOf(pattern)===-1;});
    if(index<0)index=0;
    var pattern=g.patternBag.splice(index,1)[0];g.patternHistory.push(pattern);if(g.patternHistory.length>3)g.patternHistory.shift();
    return pattern;
  }
  function spawnGravityTerrain(){
    var g=gravityGame,d=gravityDifficulty(g.elapsed),side=Math.random()<.5?1:-1,x=820,span=0;
    var pattern=nextGravityPattern(g,d),count=d.level===1?2:3,step=d.speed*(.82+Math.random()*.24),height=44+d.level*5;
    g.lastPattern=pattern;g.section=GRAVITY_SECTIONS[pattern];
    function block(at,lane,h,w){g.obstacles.push({x:at,y:lane===1?332-h:28,w:w,h:h});}
    function gap(at,lane,w){g.gaps.push({x:at,w:w,side:lane});}
    function platform(at,y,w){g.platforms.push({x:at,y:y,w:w,h:12});}
    function coins(at,y,n,spacing){for(var i=0;i<n;i++)g.items.push({x:at+i*spacing,y:y,r:9,type:'coin'});}
    function laneCoins(at,lane,n,spacing){coins(at,lane===1?307:53,n,spacing);}
    if(pattern===0){
      var stair=105+Math.random()*40;for(var i=0;i<count;i++)block(x+i*stair,side,35+i*19,38+Math.random()*14);
      coins(x+20,side===1?225:133,count*2,50);span=(count-1)*stair+55;
    }else if(pattern===1){
      for(var i=0;i<count;i++){var lane=i%2?-side:side;block(x+i*step,lane,height,50);laneCoins(x+i*step+65,-lane,2,42);}span=step*(count-1)+150;
    }else if(pattern===2){
      gap(x,side,210);gap(x+300,side,180);platform(x-55,174,560);coins(x+20,154,8,60);span=505;
    }else if(pattern===3){
      platform(x-50,154,280);platform(x+300,198,260);block(x,side,68,48);gap(x+220,side,180);coins(x+20,134,4,50);coins(x+330,178,4,50);span=560;
    }else if(pattern===4){
      block(x,side,90,110);platform(x-50,174,360);gap(x+210,-side,150);coins(x+10,side===1?214:146,5,55);span=360;
    }else if(pattern===5){
      for(var i=0;i<count-1;i++){var at=x+i*(step+190),lane=i%2?-side:side;gap(at,lane,140+d.level*8);laneCoins(at+20,-lane,3,46);}span=(count-2)*(step+190)+220;
    }else if(pattern===6){
      var islands=d.level===1?1:3;for(var i=0;i<islands;i++){gap(x+i*270,side,145+d.level*5);laneCoins(x+i*270+25,-side,3,45);}span=(islands-1)*270+210;
    }else if(pattern===7){
      platform(x-90,174,600);for(var i=0;i<3;i++){block(x+i*190,1,90,55);block(x+i*190,-1,80,55);}coins(x-30,154,10,58);span=510;
    }else if(pattern===8){
      block(x,side,height,65);block(x+175,side,height+18,50);for(var i=0;i<8;i++)coins(x-10+i*50,side===1?260-Math.sin(i/7*Math.PI)*110:100+Math.sin(i/7*Math.PI)*110,1,0);span=400;
    }else if(pattern===9){
      for(var i=0;i<3;i++){var py=[130,208,164][i];platform(x-45+i*230,py,165);coins(x-20+i*230,py-20,3,48);}block(x+180,side,65,65);span=620;
    }else if(pattern===10){
      block(x,side,150+d.level*3,200+Math.random()*80);laneCoins(x+15,-side,6,42);span=290;
    }else if(pattern===11){
      block(x,side,height,70);gap(x+80,side,130+d.level*8);laneCoins(x,-side,5,45);
      if(d.level>1){block(x+step+250,-side,height,60);gap(x+step+315,-side,150);laneCoins(x+step+250,side,5,45);span=step+510;}else span=260;
    }else if(pattern===12){
      gap(x,side,480);for(var i=0;i<3;i++){platform(x-55+i*210,side===1?232:116,155);coins(x-30+i*210,side===1?212:148,3,45);}span=575;
    }else if(pattern===13){
      gap(x,side,180);gap(x+step+230,-side,180);platform(x-50,174,240);platform(x+step+180,174,240);coins(x,154,4,48);coins(x+step+230,206,4,48);span=step+430;
    }else if(pattern===14){
      for(var i=0;i<count;i++)block(x+i*100,side,32+i*12,34);laneCoins(x-10,-side,9,43);span=380;
    }else if(pattern===15){
      platform(x-70,174,600);gap(x+60,side,340);block(x+120,-side,65,70);coins(x-20,154,9,60);laneCoins(x+80,-side,5,48);span=560;
    }else if(pattern===16){
      for(var i=0;i<3;i++){var lane=i%2?-side:side;block(x+i*step,lane,70,90);platform(x+i*step-45,lane===1?210:138,160);coins(x+i*step, lane===1?190:170,3,42);}span=step*2+160;
    }else{
      block(x,side,70,65);gap(x+90,side,210);platform(x-55,174,425);block(x+410,-side,80,75);coins(x-20,154,7,55);span=530;
    }
    // Later stages add a separate gap, with a full flip's clear approach.
    if(d.level>=4&&Math.random()<.65){gap(x+span+140,side,150+d.level*8);laneCoins(x+span+150,-side,4,48);span+=400;}
    if(g.elapsed>=g.nextPowerAt){
      g.section+=' · Heldenroute';var platformY=170;
      platform(x+span+120,platformY,260);g.obstacles.push({x:x+span+155,y:platformY-32,w:40,h:32});
      g.items.push({x:x+span+265,y:platformY-20,r:15,type:'super'});coins(x+span+230,platformY-20,2,60);span+=410;g.nextPowerAt=g.elapsed+35;
    }
    g.wave++;g.spawnIn=Math.max(d.interval,span/d.speed+.95)+Math.random()*.25;
  }
  function gravitySupport(side,x){
    return !gravityGame.gaps.some(function(gap){return gap.side===side&&x>gap.x&&x<gap.x+gap.w;});
  }
  function updateGravityGame(dt){
    var g=gravityGame;if(!g)return;if(g.startedAt&&gameBudgetElapsedMs(g)>=GAME_DURATION_MS){finishGameTime(g);return;}if(!g.running)return;dt=activeGameStep(g,dt);if(!dt)return;
    var p=g.player,speed=gravityDifficulty(g.elapsed).speed,dx=speed*dt;
    g.elapsed+=dt;g.distance+=dx;g.totalDistance+=dx;g.spawnIn-=dt;
    if(g.spawnIn<=0)spawnGravityTerrain();
    [g.obstacles,g.gaps,g.platforms,g.items].forEach(function(list){list.forEach(function(o){o.x-=dx;});});
    collectGravityItems();var powered=gravitySuperRemaining()>0;
    var oldY=p.y;
    p.y+=p.vy*dt+.5*p.gravity*GRAVITY_ACCEL*dt*dt;p.vy+=p.gravity*GRAVITY_ACCEL*dt;p.grounded=false;
    // Land only while crossing the face toward which gravity points.
    var surfaces=[];
    if(powered||gravitySupport(1,p.x+p.w/2))surfaces.push({x:-1000,w:3000,y:332,h:28});
    if(powered||gravitySupport(-1,p.x+p.w/2))surfaces.push({x:-1000,w:3000,y:0,h:28});
    surfaces=surfaces.concat(g.platforms,powered?[]:g.obstacles);
    surfaces.forEach(function(o){
      if(p.x+p.w<=o.x||p.x>=o.x+o.w)return;
      if(p.gravity===1&&oldY+p.h<=o.y+.01&&p.y+p.h>=o.y-.00001){p.y=o.y-p.h;p.vy=0;p.grounded=true;}
      if(p.gravity===-1&&oldY>=o.y+o.h-.01&&p.y<=o.y+o.h+.00001){p.y=o.y+o.h;p.vy=0;p.grounded=true;}
    });
    // Recovery has acceleration, but never passes the middle of the field.
    p.vx=Math.min(90,p.vx+120*dt);p.x=Math.min(GRAVITY_HOME_X,p.x+p.vx*dt);
    if(p.x===GRAVITY_HOME_X)p.vx=0;
    (powered?g.platforms:g.obstacles.concat(g.platforms)).forEach(function(o){
      if(p.x+p.w>o.x&&p.x<o.x+o.w&&p.y+p.h>o.y+.1&&p.y<o.y+o.h-.1){p.x=o.x-p.w;p.vx=0;}
    });
    ['obstacles','gaps','platforms'].forEach(function(key){g[key]=g[key].filter(function(o){return o.x+o.w>-120;});});
    collectGravityItems();
    if(p.x+p.w<0||p.y>360||p.y+p.h<0)loseGravityAttempt();
  }
  function drawGravityGap(ctx, gap, y, side, powered){
    ctx.save();
    // A black opening with high-contrast warning edges, distinct from every
    // rail palette. Keep the edge of the traversable surface visibly broken.
    ctx.fillStyle='#000000';ctx.fillRect(gap.x,y,gap.w,28);
    ctx.fillStyle='#ffe269';ctx.fillRect(gap.x-7,y,7,28);ctx.fillRect(gap.x+gap.w,y,7,28);
    ctx.strokeStyle='#161616';ctx.lineWidth=2;
    for(var stripe=4;stripe<28;stripe+=8){
      ctx.beginPath();ctx.moveTo(gap.x-7,y+stripe);ctx.lineTo(gap.x,y+stripe-4);
      ctx.moveTo(gap.x+gap.w,y+stripe);ctx.lineTo(gap.x+gap.w+7,y+stripe-4);ctx.stroke();
    }
    ctx.fillStyle='#ffffff';ctx.fillRect(gap.x,y,2,28);ctx.fillRect(gap.x+gap.w-2,y,2,28);
    if(gap.w>=70){ctx.fillStyle='#ffe269';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(powered?'BRÜCKE':'LÜCKE',gap.x+gap.w/2,y+18);}
    if(powered){ctx.fillStyle='#68d8ff';ctx.fillRect(gap.x,side===1?332:24,gap.w,4);}
    ctx.restore();
  }
  function drawGravityRail(y,side){
    var ctx=gravityCtx,g=gravityGame,cursor=0,xmas=currentGameSeason()==='christmas';
    var gaps=g.gaps.filter(function(o){return o.side===side;}).sort(function(a,b){return a.x-b.x;});
    ctx.fillStyle=gravityPalette(g.elapsed).rail;
    // Christmas: candy-cane rails whose stripes scroll with the world.
    function piece(from,to){if(to<=from)return;if(!xmas){ctx.fillRect(from,y,to-from,28);return;}
      ctx.save();ctx.beginPath();ctx.rect(from,y,to-from,28);ctx.clip();ctx.fillStyle='#f6ede0';ctx.fillRect(from,y,to-from,28);
      ctx.strokeStyle='#d13b4a';ctx.lineWidth=7;ctx.beginPath();for(var k=-(g.distance%22)-44;k<to+28;k+=22){if(k+28<from)continue;ctx.moveTo(k,y+28);ctx.lineTo(k+28,y);}ctx.stroke();
      ctx.fillStyle='rgba(0,0,0,.12)';ctx.fillRect(from,side===1?y+22:y,to-from,6);ctx.restore();}
    gaps.forEach(function(gap){var left=Math.max(0,gap.x),right=Math.min(640,gap.x+gap.w);if(right<=0||left>=640)return;piece(cursor,left);cursor=Math.max(cursor,right);});
    piece(cursor,640);
    ctx.fillStyle=gravityPalette(g.elapsed).accent;ctx.fillRect(0,side===1?332:24,640,4);
    gaps.forEach(function(gap){drawGravityGap(ctx,gap,y,side,gravitySuperRemaining()>0);});
  }
  function gravityPalette(elapsed){
    var palettes=[{sky:'#111526',deep:'#382d49',rail:'#263947',accent:'#74d9c5'},{sky:'#1a142d',deep:'#493052',rail:'#34304b',accent:'#b7a2f3'},{sky:'#261a2b',deep:'#633b48',rail:'#43323d',accent:'#ffba8b'},{sky:'#14222b',deep:'#35463f',rail:'#26413e',accent:'#99e0af'}];
    if(currentGameSeason()==='christmas')palettes=[{sky:'#3b2517',deep:'#6a4129',rail:'#f6ede0',accent:'#ffd27a'},{sky:'#1d2f3a',deep:'#3d3a3a',rail:'#f6ede0',accent:'#8fe3b8'},{sky:'#3a1f2a',deep:'#6b3438',rail:'#f6ede0',accent:'#ffd27a'},{sky:'#20322b',deep:'#4a3b2a',rail:'#f6ede0',accent:'#ff9aa4'}];
    else if(!nightHalloween())palettes=[{sky:'#102635',deep:'#193d4c',rail:'#263947',accent:'#74d9c5'},{sky:'#201e3c',deep:'#3b3259',rail:'#34304b',accent:'#b7a2f3'},{sky:'#322637',deep:'#58404b',rail:'#43323d',accent:'#ffba8b'},{sky:'#143538',deep:'#23534d',rail:'#26413e',accent:'#99e0af'}];
    return palettes[Math.floor(elapsed/20)%palettes.length];
  }
  // Christmas: "Wichtel-Werkstatt". Plank walls, shelves of toys and frosty windows, all
  // muted so the bright present stacks (the real obstacles) stand out.
  function drawGravityWorkshop(ctx,g){
    var t=g.elapsed,scroll=g.distance*.25;
    ctx.fillStyle='rgba(0,0,0,.16)';for(var p=-(scroll%38);p<640;p+=38)ctx.fillRect(p,28,2,304);
    for(var w=0;w<6;w++){
      var wx=((w*230-scroll*1.1)%1380+1380)%1380-180;if(wx<-140||wx>660)continue;
      if(w%2===0){
        // Frosty window: night outside, falling snow, wooden cross and a wreath.
        ctx.fillStyle='#16284a';ctx.fillRect(wx,92,92,92);ctx.save();ctx.beginPath();ctx.rect(wx,92,92,92);ctx.clip();ctx.translate(wx,92);XM.snow(ctx,92,92,t,10,{speed:16,seed:w});ctx.restore();
        ctx.fillStyle='#e7f1ff';ctx.fillRect(wx,170,92,14);ctx.strokeStyle='#5e3c25';ctx.lineWidth=6;ctx.strokeRect(wx,92,92,92);ctx.beginPath();ctx.moveTo(wx+46,92);ctx.lineTo(wx+46,184);ctx.moveTo(wx,138);ctx.lineTo(wx+92,138);ctx.stroke();
        ctx.strokeStyle='#2c6a4e';ctx.lineWidth=7;ctx.beginPath();ctx.arc(wx+46,72,13,0,Math.PI*2);ctx.stroke();XM.dot(ctx,wx+40,66,2,'#d23c4b');XM.dot(ctx,wx+53,70,2,'#d23c4b');XM.dot(ctx,wx+44,83,2,'#d23c4b');XM.poly(ctx,[[wx+46,85],[wx+40,94],[wx+46,91],[wx+52,94]],'#d23c4b');
      }else{
        // A shelf of toys in muted tones: drum, rocking horse, teddy.
        ctx.fillStyle='rgba(30,16,10,.35)';ctx.fillRect(wx-10,206,150,8);ctx.fillRect(wx-10,128,150,8);
        ctx.globalAlpha=.5;ctx.fillStyle='#b5534d';ctx.fillRect(wx,184,26,22);ctx.fillStyle='#e7c98f';ctx.fillRect(wx,184,26,4);ctx.fillRect(wx,202,26,4);
        ctx.fillStyle='#a77a4f';ctx.beginPath();ctx.ellipse(wx+60,186,16,8,0,0,Math.PI*2);ctx.fill();ctx.fillRect(wx+48,190,3,12);ctx.fillRect(wx+70,190,3,12);ctx.beginPath();ctx.arc(wx+60,206,22,Math.PI*1.1,Math.PI*1.9);ctx.lineWidth=3;ctx.strokeStyle='#a77a4f';ctx.stroke();ctx.beginPath();ctx.ellipse(wx+76,176,6,8,.5,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#c08a5a';XM.dot(ctx,wx+110,192,11,'#c08a5a');XM.dot(ctx,wx+110,175,8,'#c08a5a');XM.dot(ctx,wx+104,168,3.5,'#c08a5a');XM.dot(ctx,wx+116,168,3.5,'#c08a5a');
        XM.gift(ctx,wx+8,108,20,20,'#5b7d6b','#d9c08a',{bow:false});XM.gift(ctx,wx+40,114,16,14,'#7e5a7a','#d9c08a',{bow:false});ctx.globalAlpha=1;
      }
    }
    XM.string(ctx,XM.sag(-20,40,660,40,16,34).map(function(p){return [p[0]-(scroll%20),p[1]];}),t,{r:2.6,wire:'#2a1a12'});
  }
  // Behind the rails: solid walls that scroll with them, so the track stays the only open space.
  function drawGravityOutside(ctx,g,v,palette,xmas){
    if(v.top+v.bottom<8)return;
    [[-v.top,v.top,-1],[360,v.bottom,1]].forEach(function(area){
      var y0=area[0],h=area[1],side=area[2];if(h<4)return;
      ctx.save();ctx.beginPath();ctx.rect(0,y0,640,h);ctx.clip();
      ctx.fillStyle=xmas?'#4a2c1a':palette.rail;ctx.fillRect(0,y0,640,h);
      var row=xmas?26:54,rows=Math.ceil(h/row);
      for(var r=0;r<rows;r++){
        var near=side===1?r:rows-1-r,y=side===1?360+r*row:-(rows-r)*row,far=near/rows;
        if(xmas){
          ctx.fillStyle=near%2?'#5d3922':'#53321e';ctx.fillRect(0,y,640,row-2);ctx.fillStyle='rgba(255,214,160,.10)';ctx.fillRect(0,y,640,2);
          for(var b=0;b<6;b++){var bx=((b*150+near*67-g.distance)%900+900)%900-130;ctx.fillStyle='rgba(20,10,5,.55)';ctx.fillRect(bx,y,2,row-2);ctx.fillStyle='rgba(255,226,180,.28)';ctx.fillRect(bx+6,y+5,2,2);ctx.fillRect(bx+6,y+row-9,2,2);}
        }else for(var p=0;p<8;p++){
          var px=((p*110+near*55-g.distance)%880+880)%880-120;
          ctx.fillStyle='rgba(255,255,255,.045)';ctx.fillRect(px,y+3,104,row-6);ctx.strokeStyle='rgba(0,0,0,.28)';ctx.lineWidth=2;ctx.strokeRect(px,y+3,104,row-6);
          if((p+near*3)%4===0){ctx.globalAlpha=.75;ctx.fillStyle=palette.accent;ctx.fillRect(px+12,y+row/2-2,18,4);ctx.globalAlpha=.16;ctx.fillRect(px+6,y+row/2-8,30,16);ctx.globalAlpha=1;}
        }
      }
      // Gaps open into a dark shaft that fades out.
      g.gaps.forEach(function(gap){if(gap.side!==side)return;var from=side===1?360:0,to=from+side*Math.min(h,90),shaft=ctx.createLinearGradient(0,from,0,to);shaft.addColorStop(0,'rgba(0,0,0,1)');shaft.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=shaft;ctx.fillRect(gap.x,Math.min(from,to),gap.w,Math.abs(to-from));});
      // Darker towards the edge of the screen: the eye stays on the track.
      var shade=ctx.createLinearGradient(0,side===1?360:0,0,side===1?360+h:-h);shade.addColorStop(0,'rgba(0,0,0,.12)');shade.addColorStop(1,'rgba(0,0,0,.62)');ctx.fillStyle=shade;ctx.fillRect(0,y0,640,h);
      if(xmas&&h>60)XM.string(ctx,XM.sag(-20,side===1?392:-46,660,side===1?392:-46,14,30).map(function(q){return [q[0]-(g.distance%23),q[1]];}),g.elapsed,{r:2.8,wire:'#22120a'});
      ctx.restore();
    });
  }
  function drawGravityGame(){
    // On a tall (portrait) screen the left part of the world, behind the figure, is not drawn.
    // Collisions, spawns and speed stay in world coordinates, so only the picture gets larger.
    var gravityBounds=el('gravityCanvas').renderBounds||el('gravityCanvas').getBoundingClientRect(),
      gravityLeft=gravityBounds.width&&gravityBounds.height&&gravityBounds.width/gravityBounds.height<1.2?GRAVITY_PORTRAIT_LEFT:0;
    var v=prepareScene(el('gravityCanvas'),gravityCtx,640,360,.5,gravityLeft);
    var ctx=gravityCtx,g=gravityGame;if(!g)return;
    ctx.save();
    var palette=gravityPalette(g.elapsed),sky=ctx.createLinearGradient(0,28,0,332);
    sky.addColorStop(0,palette.sky);sky.addColorStop(1,palette.deep);ctx.fillStyle=sky;ctx.fillRect(0,0,640,360);
    var xmas=currentGameSeason()==='christmas';
    if(xmas)drawGravityWorkshop(ctx,g);else{drawSeasonSky(ctx,640,360,g.elapsed,false);
    // Parallax architecture and light dots are decoration, visually behind terrain.
    ctx.strokeStyle='rgba(255,255,255,.07)';ctx.lineWidth=1;
    for(var x=-(g.distance*.2)%110;x<640;x+=110){ctx.beginPath();ctx.moveTo(x,28);ctx.lineTo(x+45,120);ctx.lineTo(x+45,240);ctx.lineTo(x,332);ctx.stroke();}
    ctx.fillStyle='rgba(255,255,255,.12)';
    for(var i=0;i<18;i++){var starX=((i*137-g.distance*.08)%680+680)%680;ctx.fillRect(starX,60+(i*53)%230,i%3===0?3:2,2);}
    ctx.strokeStyle='rgba(255,255,255,.045)';
    for(var y=76;y<332;y+=48){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(640,y);ctx.stroke();}
    }
    drawGravityOutside(ctx,g,v,palette,xmas);
    drawGravityRail(0,-1);drawGravityRail(332,1);
    g.platforms.forEach(function(o){if(xmas){ctx.fillStyle='#8a5a36';ctx.fillRect(o.x,o.y,o.w,o.h);ctx.fillStyle='#c8945e';ctx.fillRect(o.x,o.y,o.w,3);ctx.fillStyle='#5f3b22';for(var nail=o.x+6;nail<o.x+o.w;nail+=24)ctx.fillRect(nail,o.y+o.h/2-1,2,2);XM.string(ctx,XM.sag(o.x+4,o.y+o.h,o.x+o.w-4,o.y+o.h,5,Math.max(2,Math.round(o.w/22))),g.elapsed,{r:2.2,wire:'#3b2a20'});return;}ctx.fillStyle='#67d2bc';ctx.fillRect(o.x,o.y,o.w,o.h);ctx.fillStyle='#c8fff1';ctx.fillRect(o.x,o.y,o.w,2);});
    g.obstacles.forEach(function(o,i){ctx.globalAlpha=gravitySuperRemaining()>0?.35:1;
      if(xmas){
        // A stack of presents filling exactly the obstacle box.
        var rows=Math.max(1,Math.round(o.h/26)),rowH=o.h/rows,colors=['#d23c4b','#2f8a5f','#3f7fd0','#e08a2d'];
        for(var r=0;r<rows;r++){var inset=r%2?2:0;XM.gift(ctx,o.x+inset,o.y+r*rowH,o.w-inset*2,rowH-1,colors[(i+r)%colors.length],r%2?'#fff6e3':'#ffd27a',{bow:false});}
        ctx.strokeStyle='#2a1a12';ctx.lineWidth=2;ctx.strokeRect(o.x+1,o.y+1,o.w-2,o.h-2);ctx.globalAlpha=1;return;
      }
      ctx.fillStyle='#ef8466';ctx.fillRect(o.x,o.y,o.w,o.h);ctx.fillStyle='#ffd0a3';ctx.fillRect(o.x+4,o.y+4,o.w-8,4);ctx.globalAlpha=1;});
    g.items.forEach(function(item){ctx.save();ctx.translate(item.x,item.y);
      if(xmas){if(item.type==='coin')XM.bauble(ctx,0,1,item.r,'#f2b33d',{band:'#c8323f'});else{ctx.globalAlpha=.3;XM.star(ctx,0,0,26,'#fff1b8',.3,8);ctx.globalAlpha=1;XM.star(ctx,0,0,19,'#ffd27a',.48);ctx.fillStyle='#8a2a33';ctx.textAlign='center';ctx.font='bold 14px sans-serif';ctx.fillText('S',0,5);}ctx.restore();return;}
      if(item.type==='coin'){ctx.fillStyle='#ffd45d';ctx.strokeStyle='#e59a32';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,item.r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#fff0af';ctx.fillRect(-2,-5,3,10);}
      else{ctx.fillStyle='#4ea5ed';ctx.strokeStyle='#ffc764';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(16,-8);ctx.lineTo(10,10);ctx.lineTo(0,18);ctx.lineTo(-10,10);ctx.lineTo(-16,-8);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#fff1b8';ctx.textAlign='center';ctx.font='bold 17px sans-serif';ctx.fillText('S',0,6);}ctx.restore();
    });
    var p=g.player,step=p.grounded&&g.running?Math.sin(g.elapsed*19)*4:2;
    ctx.save();ctx.translate(p.x+p.w/2,p.y+p.h/2);ctx.scale(1.5,p.gravity*1.5);
    if(gravitySuperRemaining()>0){ctx.fillStyle='#e85b63';ctx.beginPath();ctx.moveTo(-6,-1);ctx.lineTo(-23,4+Math.sin(g.elapsed*18)*3);ctx.lineTo(-17,12);ctx.lineTo(-4,6);ctx.fill();}
    // User requested a 50% enlargement: drawing and collision body both scale.
    ctx.fillStyle='#f6c650';ctx.fillRect(-7,-13,15,10);ctx.fillStyle='#102635';ctx.fillRect(1,-10,6,4);
    var season=currentGameSeason();ctx.fillStyle=season==='halloween'?'#573d75':season==='christmas'?'#2f8a5f':'#58c3ec';ctx.fillRect(-6,-2,12,9);if(season==='halloween'){ctx.strokeStyle='#f8edcd';ctx.lineWidth=1;for(var rib=0;rib<3;rib++){ctx.beginPath();ctx.moveTo(-4,rib*2);ctx.lineTo(4,rib*2);ctx.stroke();}}else if(season==='christmas'){
      // Workshop elf: belt with buckle, pointed ears and a floppy hat with a bell.
      ctx.fillStyle='#3b2a20';ctx.fillRect(-6,3,12,2);ctx.fillStyle='#ffd27a';ctx.fillRect(-1,3,2,2);
      XM.poly(ctx,[[-8,-9],[-12,-12],[-7,-6]],'#f6c650');XM.poly(ctx,[[8,-9],[12,-12],[7,-6]],'#f6c650');
      var flop=Math.sin(g.elapsed*8)*2;XM.poly(ctx,[[-8,-13],[8,-13],[-3,-24],[-14,-20+flop]],'#2f8a5f');ctx.fillStyle='#d23c4b';ctx.fillRect(-8,-14,16,3);XM.dot(ctx,-15,-19+flop,2.2,'#ffd27a');}
    ctx.strokeStyle='#f6c650';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-3,6);ctx.lineTo(-3+step,11);ctx.moveTo(3,6);ctx.lineTo(3-step,11);ctx.moveTo(-6,0);ctx.lineTo(-8-step/2,5);ctx.moveTo(6,0);ctx.lineTo(8+step/2,4);ctx.stroke();ctx.restore();
    var remaining=gravitySuperRemaining();if(remaining>0){ctx.fillStyle=remaining<=5?'#ff8b77':'#ffda74';ctx.font='bold 18px sans-serif';ctx.textAlign='center';ctx.fillText('SUPERMAN · '+Math.ceil(remaining)+' s',320,58);ctx.fillRect(220,66,200*(remaining/10),4);}
    // Telegraph offscreen outer hazards before they enter the short visible runway.
    var warnings={};
    g.gaps.forEach(function(o){if(o.x>640)warnings[o.side]=true;});
    g.obstacles.forEach(function(o){if(o.x>640){if(o.y===28)warnings[-1]=true;else if(Math.abs(o.y+o.h-332)<.01)warnings[1]=true;}});
    [-1,1].forEach(function(side){if(!warnings[side])return;var y=side===1?310:50;
      ctx.fillStyle='#ffcf7d';ctx.beginPath();ctx.moveTo(620,y);ctx.lineTo(630,y-8);ctx.lineTo(630,y+8);ctx.closePath();ctx.fill();
      ctx.fillStyle='#ffecce';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText('!',638,y+4);
    });
    ctx.restore();
  }
  function runGravityGame(now){
    if(!gravityGame||!gravityGame.active)return;
    if(gravityGame.pausedAt!=null){gravityGame.lastFrame=now;gravityFrame=requestAnimationFrame(runGravityGame);return;}
    var dt=simulateGameFrame(gravityGame,now,updateGravityGame);drawGravityGame();gravityGame.hudIn=(gravityGame.hudIn||0)-dt;if(gravityGame.hudIn<=0){updateGravityHud();gravityGame.hudIn=.25;}if(gravityGame.active)gravityFrame=requestAnimationFrame(runGravityGame);
  }
  el('chooseGravityBtn').addEventListener('click',startGravityGame);
  el('gravityWrap').addEventListener('pointerdown',function(e){e.preventDefault();gravityTap();});
  el('gravityWrap').addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();gravityTap();}});
  ['contextmenu','selectstart','dragstart'].forEach(function(name){el('gravityWrap').addEventListener(name,function(e){e.preventDefault();});});
  el('gravityHomeBtn').addEventListener('click',function(){leaveGame('gravity',function(){stopGravityGame();renderHome();});});
  el('gravityAgainBtn').addEventListener('click',function(){var demo=gravityGame&&gravityGame.isDemo;stopGravityGame();if(demo)startGravityGame(true);else openRewardGameChoice();});

  // Shared lifecycle for the two additional arcade rewards.
  var arcadeGames={brick:null,snake:null,snow:null,runner:null,doodle:null,tiles:null,maze:null,asteroid:null,golf:null,grab:null,pinball:null,merge:null,harbor:null};
  var ARCADE_LABELS={brick:'Brick',snake:'Snake',snow:'Snow',runner:'Runner',doodle:'Doodle',tiles:'Tiles',maze:'Maze',asteroid:'Asteroid',golf:'Golf',grab:'Grab',pinball:'Pinball',merge:'Merge',harbor:'Harbor'};
  var ARCADE_RECORDS=ArcadeRecords.RECORDS;
  var extraArcade=VocabArcade.create({prepare:prepareGameCanvas,get:function(kind){return arcadeGames[kind];},begin:beginArcadeAttempt,lose:loseArcadeAttempt,finish:finishArcadeGame,advance:activeGameStep,mergeJar:arcadeHost.policy.mergeJar,decor:drawSeasonSky,boardDecor:arcadeHost.look.seasonBoards?drawSeasonSky:null,season:currentGameSeason,sound:playPinballSound});
  // Top-5 lists for every canvas game: only finished non-demo games with points.
  var ARCADE_LEADER_KINDS=ArcadeRecords.LEADER_KINDS,arcadeEntrySerial=0;
  function pinTableOf(kind){return arcadeGames[kind]&&arcadeGames[kind].tableId;}
  function arcadeLeaderKey(kind){return ArcadeRecords.leaderKey(kind,pinTableOf(kind));}
  function arcadeRecordKey(kind){return ArcadeRecords.recordKey(kind,pinTableOf(kind));}
  function arcadeLeaders(kind,game){
    if(ARCADE_LEADER_KINDS.indexOf(kind)===-1||!state||!state.reward)return;
    var list=document.getElementById(kind+'Leaders');if(!list)return;list.textContent='';
    var entries=state.reward[arcadeLeaderKey(kind)]||[],g=game||arcadeGames[kind];
    for(var i=0;i<5;i++){
      var li=document.createElement('li'),value=document.createElement('strong'),entry=entries[i];
      if(entry){
        var d=new Date(entry.at),label=String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0');
        li.textContent=(i+1)+'. · '+label;value.textContent=String(entry.score);
        if(g&&g.leaderboardId===entry.id){li.classList.add('frog-current');li.setAttribute('aria-current','true');}
        li.setAttribute('aria-label','Platz '+(i+1)+': '+label+', '+entry.score+' Punkte');
      }else{li.textContent=(i+1)+'. · –';value.textContent='–';li.setAttribute('aria-label','Platz '+(i+1)+': noch kein Spiel');li.classList.add('is-empty');}
      li.appendChild(value);list.appendChild(li);
    }
  }
  function arcadeSaveResult(kind,game,points){
    var g=game||arcadeGames[kind];if(!g)return;g.resultPending=false;
    var score=points===undefined?g.score:points;
    if(ARCADE_LEADER_KINDS.indexOf(kind)===-1||g.isDemo||g.leaderboardId||!(score>0))return;
    var now=Date.now(),key=arcadeLeaderKey(kind);g.leaderboardId=kind+'-'+now+'-'+(++arcadeEntrySerial)+'-'+Math.random().toString(36).slice(2,10);
    state.reward[key]=ArcadeRecords.topFive([{id:g.leaderboardId,at:now,score:score}].concat(state.reward[key]||[]),kind,arcadeHost.policy.maxScore);saveState();
  }
  // Dino, Flappy, Turm and Gravity show their list on the start and end cards, not between attempts.
  function legacyLeaders(kind,g,show){var list=document.getElementById(kind+'Leaders'),box=list&&list.closest?list.closest('section'):null;if(box)box.hidden=!show;if(show)arcadeLeaders(kind,g);}
  // While a time extension is still on offer the result waits, as in the other games.
  function legacyResult(kind,g,score){if(gameBudgetElapsedMs(g)>=gameDurationMs(g)&&canExtendGame(g))g.resultPending=true;else arcadeSaveResult(kind,g,score);legacyLeaders(kind,g,true);}
  function arcadeRecord(kind){var g=arcadeGames[kind],key=arcadeRecordKey(kind);if(g&&!(g.isDemo&&['golf','grab','pinball','merge','harbor'].includes(kind))&&g.score>state.reward[key]){state.reward[key]=g.score;saveState();}}
  function arcadeHud(kind){
    var g=arcadeGames[kind];if(!g)return;
    var max=maxAttempts(kind),tries=Math.min(max,g.attempts+1)+'/'+max,more=max>1?' · '+tries:'';
    var values={Time:formatGameTime(Math.max(0,gameDurationMs(g)-(g.startedAt?gameBudgetElapsedMs(g):0))),Attempts:kind==='merge'?'Größte: '+g.largest+more:kind==='harbor'?'Linien: '+g.lines+more:kind==='grab'?'Fänge: '+g.delivered:max>1?'Versuch: '+tries:'Ein Versuch',Score:'Punkte: '+g.score,Best:'Rekord: '+state.reward[arcadeRecordKey(kind)]};
    Object.keys(values).forEach(function(key){var node=el(kind+key);if(node.textContent!==values[key])node.textContent=values[key];});
  }
  function stopArcadeGame(kind){if(extraPointers)delete extraPointers[kind];if(kind==='brick')brickPointer=null;else if(kind==='runner')runnerPointer=null;else snakeSwipe=null;var g=arcadeGames[kind];if(!g)return;arcadeRecord(kind);if(g.resultPending)arcadeSaveResult(kind);g.active=false;if(g.frame)cancelAnimationFrame(g.frame);arcadeGames[kind]=null;}
  function arcadeMessage(kind,title,message,between){arcadeLeaders(kind);var card=el(kind+'Overlay');if(between)card.setAttribute('data-between','');else card.removeAttribute('data-between');if(kind==='pinball')showPinTables();el(kind+'OverlayTitle').textContent=title;setHelpText(el(kind+'OverlayText'),message);el(kind+'Overlay').hidden=false;}
  // A start card shows the two sentences that matter; the rest waits behind a button.
  // textContent stays the complete text, also for screen readers once it is open.
  var HELP_LIMIT=200;
  function setHelpText(node,message){
    node.classList.remove('help-open');node.textContent=message;if(message.length<=HELP_LIMIT)return;
    var parts=message.match(/[^.!?]+[.!?]+(?:\s+|$)/g);if(!parts||parts.length<4||parts.join('')!==message)return;
    node.textContent='';
    [[parts.slice(0,2).join(''),'help-lead'],[parts.slice(2).join(''),'help-rest']].forEach(function(part){var bit=document.createElement('span');bit.className=part[1];bit.textContent=part[0];node.appendChild(bit);});
    var more=document.createElement('button');more.type='button';more.className='game-more-btn';more.setAttribute('aria-label','Alle Regeln zeigen');
    // The card sits on the field: this tap must not start the game.
    more.addEventListener('pointerdown',function(e){e.stopPropagation();});
    more.addEventListener('click',function(e){if(e&&e.stopPropagation)e.stopPropagation();node.classList.add('help-open');});
    node.appendChild(more);
  }
  function finishArcadeGame(kind,title){var g=arcadeGames[kind];g.running=false;g.active=false;
    // Without a time extension nothing may resume this game.
    if(!arcadeHost.policy.timeExtension){g.awaitingStart=false;if(kind==='tiles'){g.anim=0;g.pending=null;delete extraPointers[kind];extraArcade.draw(kind);}}
    arcadeRecord(kind);if(gameBudgetElapsedMs(g)>=gameDurationMs(g)&&canExtendGame(g))g.resultPending=true;else arcadeSaveResult(kind);arcadeHud(kind);arcadeMessage(kind,title,(g.attempts>=maxAttempts(kind)&&g.lastCrashReason?g.lastCrashReason+' · ':'')+g.score+' Punkte · Deine nächste Belohnung wartet beim nächsten Lernziel.');updatePlayAgainButton(el(kind+'AgainBtn'),g.isDemo);if(g.isDemo){el(kind+'AgainBtn').style.display='block';el(kind+'AgainBtn').textContent='Nochmal spielen';}}
  var PIN_TABLE_IDS=['orbit','fair','clock','deep'];
  // The table can only be changed before the first flip of a game.
  function showPinTables(){
    var g=arcadeGames.pinball;el('pinballTables').hidden=!g||!!g.startedAt;if(!g)return;
    PIN_TABLE_IDS.forEach(function(id){el('pinTable'+id+'Btn').setAttribute('aria-pressed',String(g.tableId===id));});
  }
  function pinHelp(g){return g.table.name+': '+g.table.help+' '+arcadeHelp('pinball');}
  // Keyboard instructions only where there is a mouse or trackpad.
  // The 480 unit wide Dino world cannot be cropped without changing how early obstacles appear.
  function landscapeHint(){return window.matchMedia&&window.matchMedia('(orientation:portrait) and (max-width:600px)').matches?' Quer gehalten wird das Bild größer.':'';}
  function keyboardHint(value){return value&&window.matchMedia&&window.matchMedia('(hover:hover) and (pointer:fine)').matches?' '+value:'';}
  function arcadeHelp(kind){var d=extraArcade.definitions[kind];return (arcadeHost.strings.help[kind]||d.help)+keyboardHint(d.keys);}
  function choosePinTable(id){
    var g=arcadeGames.pinball;if(!g||!g.active||g.startedAt||g.tableId===id)return;
    if(!g.isDemo){state.reward.pinballTable=id;saveState();}
    g.tableId=id;extraArcade.definitions.pinball.init(g);
    arcadeMessage('pinball','Bereit?',pinHelp(g));arcadeHud('pinball');drawArcadeGame('pinball');
  }
  PIN_TABLE_IDS.forEach(function(id){el('pinTable'+id+'Btn').addEventListener('click',function(){choosePinTable(id);});});
  // Taps on the chooser must not reach the field, where they would flip and start the game.
  el('pinballTables').addEventListener('pointerdown',function(e){e.stopPropagation();});
  function startArcadeGame(kind,demo){
    if(demo!==true&&state.reward.availablePlays<1)return;
    stopArcadeGame(kind);
    var g=arcadeGames[kind]={kind:kind,active:true,running:false,awaitingStart:true,isDemo:demo===true,rewardConsumed:false,startedAt:null,attempts:0,score:0,lastFrame:performance.now(),hudIn:0,elapsed:0,canvas:el(kind+'Canvas'),ctx:el(kind+'Canvas').getContext('2d')};
    if(extraArcade.definitions[kind]&&(extraArcade.definitions[kind].fixedHeight||extraArcade.definitions[kind].minHeight))g.canvas.viewHeight=g.viewHeight=extraArcade.definitions[kind].fixedHeight||extraArcade.definitions[kind].minHeight;
    if(kind==='pinball'){var wanted=g.isDemo&&location.search.match(/[?&]table=(orbit|fair|clock|deep)(?:&|$)/);g.tableId=wanted?wanted[1]:state.reward.pinballTable;}
    if(kind==='brick'){g.level=1;g.paddle={x:194,y:438,w:92,h:12};g.bricks=[];makeBrickLevel();resetBrickBall();}
    else if(extraArcade.definitions[kind])extraArcade.definitions[kind].init(g);else if(kind==='snow')initSnow();else if(kind==='runner')initRunner();else resetSnakeAttempt();
    el(kind+'AgainBtn').style.display='none';
    arcadeMessage(kind,'Bereit?',kind==='pinball'?pinHelp(g):extraArcade.definitions[kind]?arcadeHelp(kind):kind==='brick'?'Tippe zum Aufschlag. Ziehe den Schläger mit dem Finger nach links und rechts. Grün hilft, Rot erschwert, Gold gibt Mehrfachball.':kind==='runner'?'Wische links/rechts zum Ausweichen, hoch zum Springen, runter zum Rutschen. Tippe zum Starten.':kind==='snow'?'Tippe zum Springen. Halte im Flug für einen Salto und lass vor der Landung los.':'Tippe zum Starten. Wische oder nutze die Richtungstasten.');
    showScreen(el('screen-'+kind));arcadeHud(kind);drawArcadeGame(kind);g.frame=requestAnimationFrame(function(now){runArcadeGame(kind,now);});
  }
  function beginArcadeAttempt(kind){if(arcadeGames[kind]&&arcadeGames[kind].pausedAt!=null)return false;
    var g=arcadeGames[kind];if(!g||!g.active||!g.awaitingStart||retryHeld(g))return false;
    if(g.startedAt&&gameBudgetElapsedMs(g)>=gameDurationMs(g)){timeLimit(g,function(){finishArcadeGame(kind,'Zeit geschafft!');});return false;}
    if(!g.startedAt){if(!g.isDemo&&!consumeRewardPlay(g))return false;g.startedAt=Date.now();}
    g.awaitingStart=false;g.running=true;g.lastFrame=performance.now();el(kind+'Overlay').hidden=true;
    if(kind==='brick'){var ball=g.balls[0];ball.x=g.paddle.x+g.paddle.w/2;ball.vx=100;ball.vy=-Math.sqrt(g.ballSpeed*g.ballSpeed-10000);}
    return true;
  }
  // A tap meant for the game must not skip the retry card that just appeared.
  var RETRY_DELAY_MS=600;
  function holdRetry(g){g.retryAt=performance.now()+RETRY_DELAY_MS;}
  function retryHeld(g){return performance.now()<(g.retryAt||0);}
  function loseArcadeAttempt(kind,reason){
    var g=arcadeGames[kind],max=maxAttempts(kind);
    // A single-attempt field game ends at the first blocked field; the reason is the title.
    if(max===1&&kind!=='tiles'){finishArcadeGame(kind,reason);return;}
    if(!g.running)return;g.running=false;g.attempts++;g.lastCrashReason=reason||(kind==='brick'?'Ball verloren':'Hindernis getroffen');arcadeRecord(kind);playWrongSound();
    if(g.attempts>=max){finishArcadeGame(kind,max===1?'Spiel beendet':'Drei Versuche gespielt!');return;}if(gameBudgetElapsedMs(g)>=gameDurationMs(g)){timeLimit(g,function(){finishArcadeGame(kind,'Zeit geschafft!');});return;}
    if(kind==='brick')g.balls=[{x:g.paddle.x+g.paddle.w/2,y:g.paddle.y-(g.ballRadius||6)-1,r:g.ballRadius||6,vx:0,vy:0}];else if(extraArcade.definitions[kind])extraArcade.definitions[kind].recover(g);else if(kind==='snow')snowRecover();else if(kind==='runner')recoverRunner();else recoverSnake();
    holdRetry(g);g.awaitingStart=true;arcadeMessage(kind,g.lastCrashReason,'Noch '+(max-g.attempts)+(max-g.attempts===1?' Versuch':' Versuche')+' · Tippe, wenn du bereit bist!',true);arcadeHud(kind);
  }
  var BRICK_PATTERNS=['Treppe','Raute','Doppeltürme','Schachbrett','Festung','Wellen'];
  var BRICK_COLORS=['#f18b83','#ffb875','#f4d875','#7cd6ab','#72c7ed'];
  function brickLevelSpeed(level){ return 351 * Math.pow(1.25, Math.max(0, level - 1)); }
  function makeBrickLevel(){
    var g=arcadeGames.brick;g.bricks=[];
    var pattern=g.level<3?-1:(g.level-3)%BRICK_PATTERNS.length;
    g.layoutName=pattern<0?(g.level===1?'Startfeld':'Seitengassen'):BRICK_PATTERNS[pattern];
    for(var row=0;row<(pattern<0?5:6);row++)for(var col=0;col<8;col++){
      if(pattern<0&&g.level===2&&row%2===1&&(col===0||col===7))continue;
      if(pattern===0&&col>row+2)continue;
      if(pattern===1&&Math.abs(col-3.5)+Math.abs(row-2.5)>4)continue;
      if(pattern===2&&col>=3&&col<=4)continue;
      if(pattern===3&&(row+col)%2!==0)continue;
      if(pattern===4&&row>1&&row<5&&col>1&&col<6)continue;
      if(pattern===5&&row===(col+Math.floor((g.level-3)/6))%6)continue;
      var hp=pattern<0?(row<Math.min(2,g.level-1)?2:1):Math.min(3,1+((row+col+g.level)%3===0?1:0)+(g.level>=6&&row===0?1:0));
      var baseX=16+col*56.5,moving=g.level>=5&&row%2===1;
      g.bricks.push({x:baseX+(moving?Math.sin(g.elapsed*1.2+row)*7:0),baseX:baseX,phase:row,moving:moving,
        y:54+row*29,w:52,h:23,hp:hp,color:BRICK_COLORS[(row+Math.floor((g.level-1)/3))%BRICK_COLORS.length]});
    }
  }
  function resetBrickBall(){var g=arcadeGames.brick;g.speedFactor=g.speedFactor||1;g.ballRadius=g.ballRadius||6;g.ballSpeed=brickLevelSpeed(g.level)*g.speedFactor;g.paddle.x=Math.max(8,Math.min(472-g.paddle.w,g.paddle.x));g.drops=[];g.particles=[];g.balls=[{x:g.paddle.x+g.paddle.w/2,y:g.paddle.y-g.ballRadius-1,r:g.ballRadius,vx:0,vy:0}];}
  var BRICK_MAX_BALLS=120;
  var BRICK_EXTRAS={
    wide:{label:'Schläger breiter',symbol:'↔+',color:'#83e2b3'},
    narrow:{label:'Schläger schmaler',symbol:'↔−',color:'#ff9696'},
    big:{label:'Großer Ball',symbol:'●+',color:'#83e2b3'},
    small:{label:'Ball wieder normal',symbol:'●−',color:'#ff9696'},
    multi:{label:'Mehrfachball',symbol:'3',color:'#f7cc67'},
    fast:{label:'Ball schneller',symbol:'»',color:'#ff9696'},
    slow:{label:'Ball langsamer',symbol:'«',color:'#83e2b3'}
  };
  function brickExtraEligible(g,type){
    return type==='small'?g.ballRadius>6:type==='big'?g.ballRadius<12:type==='multi'?g.balls.length<BRICK_MAX_BALLS:type==='wide'?g.paddle.w<240:type==='narrow'?g.paddle.w>56:type==='fast'?g.speedFactor<1.6:type==='slow'?g.speedFactor>.65:false;
  }
  function applyBrickExtra(type){
    var g=arcadeGames.brick,p=g.paddle;
    if(!brickExtraEligible(g,type))return false;
    if(type==='wide'||type==='narrow'){
      var center=p.x+p.w/2;p.w=Math.max(56,Math.min(240,p.w+(type==='wide'?44:-44)));p.x=Math.max(8,Math.min(472-p.w,center-p.w/2));
    }else if(type==='big'||type==='small'){
      g.ballRadius=type==='big'?12:6;
      g.balls.forEach(function(b){b.r=g.ballRadius;b.x=Math.max(8+b.r,Math.min(472-b.r,b.x));b.y=Math.max(8+b.r,b.y);if(b.vy<0&&b.y<p.y&&b.y+b.r>=p.y)b.y=p.y-b.r-.01;});
    }else if(type==='fast'||type==='slow'){
      var factor=Math.max(.65,Math.min(1.6,g.speedFactor*(type==='fast'?1.15:1/1.15)));
      g.speedFactor=factor;g.ballSpeed=brickLevelSpeed(g.level)*factor;
      g.balls.forEach(function(b){var speed=Math.hypot(b.vx,b.vy);if(speed){b.vx*=g.ballSpeed/speed;b.vy*=g.ballSpeed/speed;}});
    }else if(type==='multi'){
      // Every active ball becomes three; only the safety cap limits the total.
      g.balls.slice().forEach(function(b){[-.35,.35].forEach(function(angle){if(g.balls.length<BRICK_MAX_BALLS)g.balls.push({x:b.x,y:b.y,r:g.ballRadius,vx:b.vx*Math.cos(angle)-b.vy*Math.sin(angle),vy:b.vx*Math.sin(angle)+b.vy*Math.cos(angle)});});});
    }
    g.extraNotice={text:BRICK_EXTRAS[type].label,color:BRICK_EXTRAS[type].color,until:g.elapsed+2};return true;
  }
  function brickPaddleAt(clientX){
    var g=arcadeGames.brick;if(!g||!g.active||g.pausedAt!=null)return;
    var rect=g.inputRect;if(!rect){var bounds=el('brickCanvas').getBoundingClientRect(),size=Math.min(bounds.width,bounds.height);rect=g.inputRect={left:bounds.left+(bounds.width-size)/2,width:size};}if(!rect.width)return;
    g.paddle.x=Math.max(8,Math.min(472-g.paddle.w,(clientX-rect.left)*480/rect.width-g.paddle.w/2));
    if(g.awaitingStart)g.balls[0].x=g.paddle.x+g.paddle.w/2;
  }
  function brickBurst(o){
    var g=arcadeGames.brick;
    for(var i=0;i<7;i++)g.particles.push({x:o.x+o.w/2,y:o.y+o.h/2,vx:(Math.random()-.5)*130,vy:(Math.random()-.5)*130,life:.4,color:o.color});
    if(Math.random()<.16){
      // Multiball stays rare (2.4% of destroyed bricks); unused effects are excluded.
      var multi=Math.random()<.15,types=['wide','narrow','big','small','fast','slow'].filter(function(type){return brickExtraEligible(g,type);});
      var type=multi?(brickExtraEligible(g,'multi')?'multi':null):types[Math.floor(Math.random()*types.length)];
      if(type)g.drops.push({x:o.x+o.w/2,y:o.y+o.h/2,type:type});
    }
  }
  // Small physics steps prevent fast balls tunnelling through bricks at low frame rates.
  function stepBrickPhysics(dt){
    var g=arcadeGames.brick;
    g.balls.forEach(function(b){
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      if(b.x-b.r<8){b.x=8+b.r;b.vx=Math.abs(b.vx);}if(b.x+b.r>472){b.x=472-b.r;b.vx=-Math.abs(b.vx);}if(b.y-b.r<8){b.y=8+b.r;b.vy=Math.abs(b.vy);}
      var p=g.paddle;
      if(b.vy>0&&b.y+b.r>=p.y&&b.y-b.r<p.y+p.h&&b.x+b.r>p.x&&b.x-b.r<p.x+p.w){
        var offset=Math.max(-1,Math.min(1,(b.x-(p.x+p.w/2))/(p.w/2))),angle=offset*1.08;
        b.y=p.y-b.r;b.vx=g.ballSpeed*Math.sin(angle);b.vy=-g.ballSpeed*Math.cos(angle);
      }
      for(var i=0;i<g.bricks.length;i++){
        var o=g.bricks[i];if(o.hp<=0)continue;
        var nearX=Math.max(o.x,Math.min(o.x+o.w,b.x)),nearY=Math.max(o.y,Math.min(o.y+o.h,b.y));
        if((b.x-nearX)*(b.x-nearX)+(b.y-nearY)*(b.y-nearY)>b.r*b.r)continue;
        var left=b.x+b.r-o.x,right=o.x+o.w-b.x+b.r,top=b.y+b.r-o.y,bottom=o.y+o.h-b.y+b.r;
        var min=Math.min(left,right,top,bottom);
        if(min===left){b.x=o.x-b.r;b.vx=-Math.abs(b.vx);}else if(min===right){b.x=o.x+o.w+b.r;b.vx=Math.abs(b.vx);}else if(min===top){b.y=o.y-b.r;b.vy=-Math.abs(b.vy);}else{b.y=o.y+o.h+b.r;b.vy=Math.abs(b.vy);}
        o.hp--;g.score+=10;if(o.hp===0){g.score+=10;brickBurst(o);}break;
      }
    });
    g.balls=g.balls.filter(function(b){return b.y-b.r<480;});
  }
  function updateBrickGame(dt){
    var g=arcadeGames.brick;if(!g)return;if(g.startedAt&&gameBudgetElapsedMs(g)>=gameDurationMs(g)){finishGameTime(g);return;}if(!g.running)return;dt=activeGameStep(g,dt);if(!dt)return;g.elapsed+=dt;
    g.bricks.forEach(function(brick){if(brick.moving)brick.x=brick.baseX+Math.sin(g.elapsed*1.2+brick.phase)*7;});
    var step=Math.min(1/180,4/Math.max(g.ballSpeed,1));
    for(var left=dt;left>0&&g.balls.length;left-=step)stepBrickPhysics(Math.min(left,step));
    if(!g.balls.length){loseArcadeAttempt('brick');return;}
    g.bricks=g.bricks.filter(function(o){return o.hp>0;});
    g.drops.forEach(function(drop){drop.y+=100*dt;var p=g.paddle;
      if(drop.y>=p.y-8&&drop.y<=p.y+p.h+8&&drop.x>=p.x-15&&drop.x<=p.x+p.w+15){
        drop.y=600;applyBrickExtra(drop.type);
      }
    });g.drops=g.drops.filter(function(drop){return drop.y<490;});
    g.particles.forEach(function(p){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;});g.particles=g.particles.filter(function(p){return p.life>0;});
    if(!g.bricks.length){
      g.score+=100;arcadeRecord('brick');
      if(gameBudgetElapsedMs(g)>=gameDurationMs(g)){timeLimit(g,function(){finishArcadeGame('brick','Alle Steine geschafft!');});return;}
      g.level++;makeBrickLevel();resetBrickBall();g.running=false;g.awaitingStart=true;arcadeMessage('brick','Runde '+g.level+' · '+g.layoutName,'Alle Steine weg! Tippe für den nächsten Aufschlag.');
    }
  }
  function resetSnakeAttempt(){
    var g=arcadeGames.snake;g.body=[{x:7,y:10},{x:6,y:10},{x:5,y:10},{x:4,y:10}];g.direction={x:1,y:0};g.turns=[];g.tick=0;g.stepDuration=0;g.apples=0;g.bombs=[];g.nextBombAt=20;g.fruitBag=[];g.lastFruit=null;placeSnakeFood();
  }
  function placeSnakeFood(){
    var g=arcadeGames.snake,free=[];
    for(var y=0;y<20;y++)for(var x=0;x<20;x++)if(!g.body.some(function(p){return p.x===x&&p.y===y;})&&!g.bombs.some(function(b){return b.x===x&&b.y===y;}))free.push({x:x,y:y});
    if(!free.length){g.food=null;finishArcadeGame('snake','Das ganze Feld gefüllt!');return;}
    g.food=free[Math.floor(Math.random()*free.length)];g.food.type=nextSnakeFruit(g);
  }
  function nextSnakeFruit(g){
    if(!g.fruitBag.length){g.fruitBag=['apple','banana','orange','pear','grapes','lemon'];for(var i=5;i>0;i--){var j=Math.floor(Math.random()*(i+1)),temp=g.fruitBag[i];g.fruitBag[i]=g.fruitBag[j];g.fruitBag[j]=temp;}if(g.fruitBag[0]===g.lastFruit){var temp=g.fruitBag[0];g.fruitBag[0]=g.fruitBag[1];g.fruitBag[1]=temp;}}
    g.lastFruit=g.fruitBag.shift();return g.lastFruit;
  }
  function turnSnake(x,y){if(arcadeGames.snake&&arcadeGames.snake.pausedAt!=null)return;
    var g=arcadeGames.snake;if(!g||!g.active)return;
    var last=g.turns.length?g.turns[g.turns.length-1]:g.direction;
    if(x===-last.x&&y===-last.y)return;
    if((x!==last.x||y!==last.y)&&g.turns.length<1)g.turns.push({x:x,y:y});
    if(g.awaitingStart)beginArcadeAttempt('snake');
  }
  function stepSnake(){
    var g=arcadeGames.snake;
    var head={x:(g.body[0].x+g.direction.x+20)%20,y:(g.body[0].y+g.direction.y+20)%20},eat=g.food&&head.x===g.food.x&&head.y===g.food.y;
    var occupied=eat?g.body:g.body.slice(0,-1);
    var selfHit=occupied.some(function(p){return p.x===head.x&&p.y===head.y;}),bombHit=g.bombs.some(function(b){return b.x===head.x&&b.y===head.y;});
    if(selfHit||bombHit){loseArcadeAttempt('snake',bombHit?'Bombe berührt':'Raupe berührt');return;}
    g.body.unshift(head);
    if(eat){g.score+=25;g.apples++;placeSnakeFood();}else g.body.pop();
  }
  function snakeStepTime(g){return Math.max(.075,.16-g.apples*.004)/(1.3*.7);}
  function spawnSnakeBomb(){
    var g=arcadeGames.snake,h=g.body[0],free=[];
    for(var y=0;y<20;y++)for(var x=0;x<20;x++){
      var dx=Math.min(Math.abs(x-h.x),20-Math.abs(x-h.x)),dy=Math.min(Math.abs(y-h.y),20-Math.abs(y-h.y));
      if(Math.max(dx,dy)<=3||g.body.some(function(p){return p.x===x&&p.y===y;})||g.bombs.some(function(b){return b.x===x&&b.y===y;})||(g.food&&g.food.x===x&&g.food.y===y))continue;
      free.push({x:x,y:y});
    }
    if(free.length)g.bombs.push(free[Math.floor(Math.random()*free.length)]);
  }
  function recoverSnake(){
    var g=arcadeGames.snake;g.turns=[];g.tick=0;g.stepDuration=0;
    function options(h){return [{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}].filter(function(d){var x=(h.x+d.x+20)%20,y=(h.y+d.y+20)%20;return !g.body.slice(0,-1).some(function(p){return p.x===x&&p.y===y;})&&!g.bombs.some(function(b){return b.x===x&&b.y===y;});});}
    var choices=options(g.body[0]);
    if(!choices.length){
      // An enclosed head moves to the closest safe cell; length, food and bombs stay.
      var old=g.body[0],best=null;
      for(var y=0;y<20;y++)for(var x=0;x<20;x++)if(!g.body.some(function(p){return p.x===x&&p.y===y;})&&!g.bombs.some(function(b){return b.x===x&&b.y===y;})){
        var candidate={x:x,y:y},dirs=options(candidate),distance=Math.min(Math.abs(x-old.x),20-Math.abs(x-old.x))+Math.min(Math.abs(y-old.y),20-Math.abs(y-old.y));
        if(dirs.length&&(!best||distance<best.distance))best={head:candidate,dirs:dirs,distance:distance};
      }
      if(best){g.body[0]=best.head;choices=best.dirs;}
    }
    if(choices.length)g.direction=choices[0];
  }
  function prepareSnakeStep(g){
    // Lock the current segment. Inputs received between cells wait for arrival.
    if(g.stepDuration)return;
    if(g.turns.length)g.direction=g.turns.shift();
    g.stepDuration=snakeStepTime(g);
  }
  function snakeGridDelta(from,to){var d=to-from;return d>1?d-20:d<-1?d+20:d;}
  function snakeRenderSegment(g,i){
    var p=g.body[i],target=i?g.body[i-1]:{x:(p.x+g.direction.x+20)%20,y:(p.y+g.direction.y+20)%20};
    var dx=snakeGridDelta(p.x,target.x),dy=snakeGridDelta(p.y,target.y);
    var progress=g.stepDuration?Math.min(1,g.tick/g.stepDuration):0;
    return {x:p.x+dx*progress,y:p.y+dy*progress,dx:dx,dy:dy};
  }
  function updateSnakeGame(dt){
    var g=arcadeGames.snake;if(!g)return;
    if(g.startedAt&&gameBudgetElapsedMs(g)>=GAME_DURATION_MS){finishGameTime(g);return;}if(!g.running)return;
    dt=activeGameStep(g,dt);if(!dt)return;
    g.elapsed+=dt;
    while(g.elapsed>=g.nextBombAt){spawnSnakeBomb();g.nextBombAt+=20;}
    while(dt>0&&g.running){
      prepareSnakeStep(g);
      var advance=Math.min(dt,g.stepDuration-g.tick);g.tick+=advance;dt-=advance;
      if(g.tick>=g.stepDuration){
        g.tick=0;g.stepDuration=0;stepSnake();
        if(g.running)prepareSnakeStep(g);
      }
    }
  }
  function drawBrickSurround(ctx,v,time){
    if(v.top+v.bottom<8)return;var halloween=nightHalloween(),end=480+v.bottom;
    var back=ctx.createLinearGradient(0,-v.top,0,end);back.addColorStop(0,halloween?'#171126':'#0a1a2a');back.addColorStop(.5,halloween?'#201a30':'#112838');back.addColorStop(1,halloween?'#2c1f38':'#16394a');ctx.fillStyle=back;ctx.fillRect(0,-v.top,480,end+v.top);
    sceneStars(ctx,480,-v.top,0,time,v.top?18:0);sceneStars(ctx,480,484,end,time+3,v.bottom?26:0);
  }
  // Below the field there is room for the thumb: two arrows show that the bat follows the finger there too.
  function drawBrickThumbZone(ctx,g,v,color){
    if(v.bottom<70)return;var y=480+Math.min(v.bottom*.5,96),x=g.paddle.x+g.paddle.w/2;
    ctx.save();ctx.fillStyle=color;ctx.globalAlpha=.1;ctx.beginPath();ctx.arc(x,y,34,0,Math.PI*2);ctx.fill();ctx.globalAlpha=.42;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
    ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();[-1,1].forEach(function(d){ctx.moveTo(x+d*11,y-8);ctx.lineTo(x+d*19,y);ctx.lineTo(x+d*11,y+8);});ctx.stroke();ctx.restore();
  }
  function arcadeBackground(ctx){var halloween=nightHalloween();ctx.fillStyle=halloween?'#201a30':'#112838';ctx.fillRect(0,0,480,480);ctx.strokeStyle=halloween?'#71607d':'#294454';ctx.lineWidth=1;ctx.strokeRect(8,8,464,464);drawSeasonSky(ctx,480,480,arcadeGames.brick?arcadeGames.brick.elapsed:0,false);}
  function drawBrickTable(ctx,v){
    var end=480+v.bottom;if(v.top+v.bottom<8)return;
    for(var plank=0,y=-v.top;y<end;plank++,y+=58){
      ctx.fillStyle=plank%2?'#412919':'#472d1b';ctx.fillRect(0,y,480,56);ctx.strokeStyle='rgba(20,10,4,.35)';ctx.lineWidth=1;
      for(var line=0;line<3;line++){ctx.beginPath();ctx.moveTo(0,y+12+line*15);ctx.bezierCurveTo(150,y+6+line*17,300,y+20+line*13,480,y+11+line*16);ctx.stroke();}
    }
    function cookie(x,y,r,color){XM.star(ctx,x+2,y+3,r,'rgba(0,0,0,.3)',.55);XM.star(ctx,x,y,r,'#c98a4c',.55);XM.star(ctx,x,y,r*.78,color,.55);XM.dot(ctx,x,y,r*.13,'#d23c4b');}
    function flour(x,y,r){ctx.globalAlpha=.1;XM.dot(ctx,x,y,r,'#fff6e3');XM.dot(ctx,x+r*.6,y+r*.3,r*.6,'#fff6e3');ctx.globalAlpha=1;}
    if(v.top>50){flour(390,-v.top*.5,44);cookie(64,-v.top*.48,24,'#fff6e3');cookie(118,-v.top*.36,17,'#f0c98e');XM.fir(ctx,416,-12,Math.min(76,v.top*.6),{lights:true,star:true});}
    if(v.bottom>70){var b=480+v.bottom*.72;flour(120,b-20,50);cookie(420,b,26,'#fff6e3');cookie(366,b+24,18,'#f0c98e');XM.gift(ctx,28,b-14,44,36,'#2f8a5f','#ffd27a');}
  }
  // Christmas: "Plätzchenblech". Baking paper on a tray, butter biscuits with coloured
  // glaze (row colour kept), chocolate for tougher bricks, a rolling pin and a candied cherry.
  function drawBrickXmas(g,v){
    var ctx=g.ctx,t=g.elapsed;
    // The tray lies on a dark wooden table; the app paints the same colour around the square canvas.
    ctx.fillStyle='#3a2418';ctx.fillRect(0,-v.top,480,480+v.top+v.bottom);drawBrickTable(ctx,v);
    var rim=ctx.createLinearGradient(0,0,0,480);rim.addColorStop(0,'#c9965f');rim.addColorStop(1,'#8f5f36');ctx.fillStyle=rim;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(5,5,470,470,14);else ctx.rect(5,5,470,470);ctx.fill();
    ctx.fillStyle='#6e4527';ctx.beginPath();if(ctx.roundRect)ctx.roundRect(10,10,460,460,10);else ctx.rect(10,10,460,460);ctx.fill();
    var paper=ctx.createLinearGradient(0,0,480,480);paper.addColorStop(0,'#f6ead3');paper.addColorStop(1,'#ecdcbd');ctx.fillStyle=paper;ctx.fillRect(14,14,452,452);
    ctx.strokeStyle='rgba(160,120,70,.12)';ctx.lineWidth=1;for(var crease=0;crease<5;crease++){ctx.beginPath();ctx.moveTo(14,60+crease*97);ctx.lineTo(466,90+crease*83);ctx.stroke();}
    for(var f=0;f<60;f++){ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(20+(f*149)%440,20+(f*83)%440,2,2);}
    // A few cutters and a sprig of fir lie at the edge of the tray.
    ctx.strokeStyle='rgba(120,130,140,.5)';ctx.lineWidth=2;ctx.beginPath();for(var i=0;i<10;i++){var a=-Math.PI/2+i*Math.PI/5,d=i%2?5:11;ctx.lineTo(440+Math.cos(a)*d,452+Math.sin(a)*d);}ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.arc(36,452,9,0,Math.PI*2);ctx.stroke();
    g.bricks.forEach(function(o,i){
      var choc=o.hp>1;
      ctx.fillStyle='rgba(120,80,40,.18)';ctx.fillRect(o.x+2,o.y+3,o.w,o.h);
      var dough=choc?'#5a3520':'#dba664';ctx.fillStyle=dough;ctx.fillRect(o.x+1,o.y+2,o.w-2,o.h-4);
      for(var k=0;k<=8;k++){var px=o.x+2+(o.w-4)*k/8;XM.dot(ctx,px,o.y+2.5,2.5,dough);XM.dot(ctx,px,o.y+o.h-2.5,2.5,dough);}
      XM.dot(ctx,o.x+2,o.y+o.h/2,2.5,dough);XM.dot(ctx,o.x+o.w-2,o.y+o.h/2,2.5,dough);
      ctx.strokeStyle=choc?'rgba(255,255,255,.12)':'rgba(140,85,35,.45)';ctx.lineWidth=1;ctx.strokeRect(o.x+4.5,o.y+4.5,o.w-9,o.h-9);
      if(choc){ctx.fillStyle='#3f2414';ctx.fillRect(o.x+5,o.y+5,o.w-10,o.h-10);}
      if(choc){ctx.fillStyle='#fff6e3';ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillText(o.hp,o.x+o.w/2,o.y+16);XM.icing(ctx,o.x+6,o.y+5,o.w-12,1.2,o.color,1.4,3);return;}
      ctx.fillStyle=o.color;ctx.beginPath();ctx.ellipse(o.x+o.w/2,o.y+o.h/2,o.w/2-7,o.h/2-5,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.4)';ctx.beginPath();ctx.ellipse(o.x+o.w/2-6,o.y+o.h/2-3,6,2,0,0,Math.PI*2);ctx.fill();
      for(var sp=0;sp<4;sp++){ctx.fillStyle=['#fff6e3','#d23c4b','#2f8a5f','#ffd27a'][(sp+i)%4];ctx.fillRect(o.x+o.w/2-12+sp*7,o.y+o.h/2-1+(sp%2?2:-2),3,1.6);}
    });
    // Rolling pin: wooden cylinder with turned handles.
    var pd=g.paddle;ctx.fillStyle='#8a5a36';ctx.fillRect(pd.x-12,pd.y+3,14,6);ctx.fillRect(pd.x+pd.w-2,pd.y+3,14,6);XM.dot(ctx,pd.x-13,pd.y+6,4,'#8a5a36');XM.dot(ctx,pd.x+pd.w+13,pd.y+6,4,'#8a5a36');
    var wood=ctx.createLinearGradient(0,pd.y,0,pd.y+pd.h);wood.addColorStop(0,'#f2cf98');wood.addColorStop(.5,'#d9a865');wood.addColorStop(1,'#a8743f');ctx.fillStyle=wood;ctx.fillRect(pd.x,pd.y,pd.w,pd.h);
    ctx.strokeStyle='rgba(120,70,30,.35)';ctx.lineWidth=1;for(var ring=pd.x+10;ring<pd.x+pd.w;ring+=17){ctx.beginPath();ctx.moveTo(ring,pd.y+1);ctx.quadraticCurveTo(ring+4,pd.y+pd.h/2,ring,pd.y+pd.h-1);ctx.stroke();}
    g.balls.forEach(function(b){XM.dot(ctx,b.x+1,b.y+2,b.r,'rgba(90,20,20,.25)');XM.dot(ctx,b.x,b.y,b.r,'#d1202f');XM.dot(ctx,b.x-b.r*.35,b.y-b.r*.35,b.r*.35,'#ff9aa4');ctx.strokeStyle='#3d6b2a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(b.x,b.y-b.r);ctx.quadraticCurveTo(b.x+3,b.y-b.r-5,b.x+5,b.y-b.r-6);ctx.stroke();});
    g.drops.forEach(function(d){var extra=BRICK_EXTRAS[d.type];ctx.fillStyle='rgba(0,0,0,.18)';ctx.fillRect(d.x-14,d.y-8,30,20);XM.gift(ctx,d.x-15,d.y-10,30,20,extra.color,'#fff6e3',{bow:false});ctx.fillStyle='#3a2414';ctx.textAlign='center';ctx.font='bold 13px sans-serif';ctx.fillText(extra.symbol,d.x,d.y+5);});
    g.particles.forEach(function(p){ctx.globalAlpha=Math.max(0,p.life/.4);ctx.fillStyle=p.color==='#fff3cf'?'#c58a48':p.color;ctx.fillRect(p.x,p.y,3,3);ctx.fillStyle='#b07a3e';ctx.fillRect(p.x+3,p.y+2,2,2);});ctx.globalAlpha=1;
    ctx.fillStyle='#6b4a32';ctx.font='12px sans-serif';ctx.textAlign='left';ctx.fillText('Blech '+g.level+' · '+g.layoutName,22,32);ctx.textAlign='right';ctx.fillText(Math.round(g.speedFactor*100)+'% Tempo',458,32);
    if(g.extraNotice&&g.elapsed<g.extraNotice.until){ctx.fillStyle='#8a2a33';ctx.textAlign='center';ctx.font='bold 14px sans-serif';ctx.fillText(g.extraNotice.text,240,32);}
  }
  function drawBrickGame(){
    var v=prepareScene(el('brickCanvas'),arcadeGames.brick.ctx,480,480,.36);
    var g=arcadeGames.brick,ctx=g.ctx;if(currentGameSeason()==='christmas'){drawBrickXmas(g,v);drawBrickThumbZone(ctx,g,v,'#ffe3b8');return;}drawBrickSurround(ctx,v,g.elapsed);arcadeBackground(ctx);drawBrickThumbZone(ctx,g,v,'#9fe6dd');
    g.bricks.forEach(function(o){ctx.fillStyle=o.color;ctx.fillRect(o.x,o.y,o.w,o.h);ctx.fillStyle='rgba(255,255,255,.25)';ctx.fillRect(o.x+3,o.y+3,o.w-6,3);if(o.hp>1){ctx.fillStyle='#263947';ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillText(o.hp,o.x+o.w/2,o.y+16);}});
    ctx.fillStyle='#b5f2ec';ctx.fillRect(g.paddle.x,g.paddle.y,g.paddle.w,g.paddle.h);ctx.fillStyle='#55c8bd';ctx.fillRect(g.paddle.x,g.paddle.y+8,g.paddle.w,4);
    g.balls.forEach(function(b){ctx.fillStyle='#fff3cf';ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();});
    g.drops.forEach(function(d){var extra=BRICK_EXTRAS[d.type];ctx.fillStyle=extra.color;ctx.fillRect(d.x-15,d.y-10,30,20);ctx.fillStyle='#112838';ctx.textAlign='center';ctx.font='bold 13px sans-serif';ctx.fillText(extra.symbol,d.x,d.y+4);});
    g.particles.forEach(function(p){ctx.globalAlpha=Math.max(0,p.life/.4);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,4,4);});ctx.globalAlpha=1;
    ctx.fillStyle='#b6d1df';ctx.font='12px sans-serif';ctx.textAlign='left';ctx.fillText('Runde '+g.level+' · '+g.layoutName,18,32);ctx.textAlign='right';ctx.fillText(Math.round(g.speedFactor*100)+'% Tempo',462,32);
    if(g.extraNotice&&g.elapsed<g.extraNotice.until){ctx.fillStyle=g.extraNotice.color;ctx.textAlign='center';ctx.font='bold 14px sans-serif';ctx.fillText(g.extraNotice.text,240,32);}
  }
  var CATERPILLAR_COLORS=['#ff887e','#ffb764','#ffe078','#98d980','#77d8c9','#80baff','#bc9bf5'];
  function drawSnakePumpkin(ctx,food){
    var x=food.x*24+12,y=food.y*24+12;
    ctx.save();ctx.fillStyle='rgba(255,191,88,.18)';ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fill();
    drawPumpkin(ctx,x,y+1,9);ctx.restore();
  }
  function drawSnakeFruit(ctx,food){
    var x=food.x*24+12,y=food.y*24+12,type=food.type||'apple';ctx.save();ctx.translate(x,y);
    ctx.lineWidth=1.5;ctx.strokeStyle='#764d2c';
    if(type==='banana'){
      ctx.fillStyle='#ffdc50';ctx.beginPath();ctx.moveTo(-8,-8);ctx.bezierCurveTo(-10,9,4,14,10,-3);ctx.bezierCurveTo(4,5,-3,4,-8,-8);ctx.fill();ctx.stroke();
      ctx.fillStyle='#725335';ctx.fillRect(-9,-10,3,4);ctx.fillRect(8,-4,3,3);
    }else if(type==='grapes'){
      ctx.fillStyle='#a65be0';ctx.strokeStyle='#673596';[[-5,-3],[3,-4],[-7,3],[0,3],[6,2],[-3,8],[3,8],[0,12]].forEach(function(p){ctx.beginPath();ctx.arc(p[0],p[1]-3,3.7,0,Math.PI*2);ctx.fill();ctx.stroke();});
      ctx.strokeStyle='#537a30';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(3,-12);ctx.stroke();
    }else if(type==='pear'){
      ctx.fillStyle='#d4e75c';ctx.strokeStyle='#7d9b35';ctx.beginPath();ctx.moveTo(0,-10);ctx.bezierCurveTo(-6,-10,-4,-3,-8,2);ctx.bezierCurveTo(-13,14,13,14,8,2);ctx.bezierCurveTo(4,-3,6,-10,0,-10);ctx.fill();ctx.stroke();
    }else if(type==='lemon'){
      ctx.fillStyle='#ffe351';ctx.strokeStyle='#c49d26';ctx.beginPath();ctx.moveTo(-11,0);ctx.bezierCurveTo(-7,-11,7,-11,11,0);ctx.bezierCurveTo(7,11,-7,11,-11,0);ctx.fill();ctx.stroke();
    }else{
      ctx.fillStyle=type==='orange'?'#ffad32':'#f16c60';ctx.strokeStyle=type==='orange'?'#ce7728':'#b44441';ctx.beginPath();ctx.arc(0,1,8.5,0,Math.PI*2);ctx.fill();ctx.stroke();
      if(type==='orange'){ctx.fillStyle='#e18a26';[[-4,2],[3,5],[5,-1],[-2,-3]].forEach(function(p){ctx.fillRect(p[0],p[1],1.4,1.4);});}
    }
    if(type!=='banana'&&type!=='grapes'){
      ctx.strokeStyle='#765439';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(1,-12);ctx.stroke();ctx.fillStyle='#629339';ctx.beginPath();ctx.ellipse(5,-9,4,2,-.5,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  // Christmas: "Lichterkette auf dem Strickpulli". Knitted green wool, Cleo's body becomes a
  // string of glowing bulbs on a cable. Cells, food and bombs keep their size and place.
  function drawSnakeSweater(ctx){
    ctx.strokeStyle='rgba(255,255,255,.06)';ctx.lineWidth=2;
    for(var y=0;y<480;y+=8){ctx.beginPath();for(var x=0;x<480;x+=8){ctx.moveTo(x,y);ctx.lineTo(x+4,y+6);ctx.lineTo(x+8,y);}ctx.stroke();}
    // Nordic bands at top and bottom, and quiet star motifs between them.
    [18,446].forEach(function(by){ctx.fillStyle='rgba(255,246,227,.14)';ctx.fillRect(0,by,480,16);ctx.fillStyle='rgba(210,60,75,.28)';for(var bx=0;bx<480;bx+=16){XM.poly(ctx,[[bx,by+8],[bx+8,by],[bx+16,by+8],[bx+8,by+16]],'rgba(210,60,75,.28)');}});
    for(var m=0;m<9;m++){var mx=60+(m%3)*180,my=110+Math.floor(m/3)*130;ctx.save();ctx.globalAlpha=.1;XM.star(ctx,mx,my,22,'#fff6e3',.3,8);ctx.restore();}
  }
  function drawSnakeCable(ctx,g){
    ctx.strokeStyle='#0e2a20';ctx.lineWidth=3;ctx.lineCap='round';
    for(var i=1;i<g.body.length;i++){var a=snakeRenderSegment(g,i-1),b=snakeRenderSegment(g,i),dx=snakeGridDelta(b.x,a.x),dy=snakeGridDelta(b.y,a.y);
      for(var wrapY=-20;wrapY<=20;wrapY+=20)for(var wrapX=-20;wrapX<=20;wrapX+=20){var x=(b.x+wrapX)*24+12,y=(b.y+wrapY)*24+12;if(x<-30||x>510||y<-30||y>510)continue;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+dx*12+dy*5,y+dy*12+dx*5,x+dx*24,y+dy*24);ctx.stroke();}}
  }
  function drawSnakeBulb(ctx,g,i){
    var color=XM.lights[i%XM.lights.length],glow=.55+.45*Math.sin(XM.time(g.elapsed)*3-i*.9);
    ctx.globalAlpha=.32*glow;XM.dot(ctx,-1,0,16,color);ctx.globalAlpha=1;
    ctx.fillStyle='#2b3a33';ctx.fillRect(4,-4,6,8);
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(-2,0,9,7.5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.ellipse(-4,-3,3.5,1.6,-.3,0,Math.PI*2);ctx.fill();
  }
  function drawSnakeGame(){
    var v=prepareScene(el('snakeCanvas'),arcadeGames.snake.ctx,480,480,.5);
    var g=arcadeGames.snake,ctx=g.ctx,grass=ctx.createLinearGradient(0,0,480,480);
    var season=currentGameSeason(),xmas=season==='christmas',meadow=season==='halloween'?arcadeHost.look.nightHalloween?['#45434e','#3e5149','#61505a']:['#b7a16f','#92935f','#c6ae79']:xmas?['#1f5a46','#1a4d3d','#22604b']:['#a4cc85','#88b97a','#c3d99a'];
    grass.addColorStop(0,meadow[0]);grass.addColorStop(.5,meadow[1]);grass.addColorStop(1,meadow[2]);ctx.fillStyle=grass;ctx.fillRect(0,0,480,480);
    if(xmas)drawSnakeSweater(ctx);else{drawSeasonSky(ctx,480,480,g.elapsed,true);
    // Quiet, irregular meadow textures do not form a second grid or mimic food.
    for(var i=0;i<28;i++){var x=(i*137+31)%480,y=(i*193+57)%480;ctx.fillStyle=i%2?'rgba(193,211,142,.15)':'rgba(49,94,54,.10)';ctx.beginPath();ctx.ellipse(x,y,19+i%4*8,10+i%3*6,i*.8,0,Math.PI*2);ctx.fill();}
    ctx.strokeStyle='rgba(40,83,42,.20)';ctx.lineWidth=1;
    for(var i=0;i<80;i++){var x=(i*157+19)%480,y=(i*211+43)%480;ctx.beginPath();ctx.moveTo(x-3,y);ctx.quadraticCurveTo(x-5,y-5,x-3,y-7);ctx.moveTo(x,y+1);ctx.quadraticCurveTo(x+1,y-4,x+4,y-6);ctx.stroke();}
    }
    if(xmas)drawSnakeCable(ctx,g);
    if(g.food){
      if(arcadeHost.look.festiveSnakeFood&&season==='halloween')drawSnakePumpkin(ctx,g.food);
      else if(arcadeHost.look.festiveSnakeFood&&season==='christmas')drawGift(ctx,g.food.x*24+12,g.food.y*24+12,9);
      else drawSnakeFruit(ctx,g.food);
    }
    g.bombs.forEach(function(b){var x=b.x*24+12,y=b.y*24+13;ctx.fillStyle='#111317';ctx.strokeStyle=arcadeHost.look.snakeBombRim;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#51565a';ctx.beginPath();ctx.ellipse(x-3,y-3,2.5,1.5,-.7,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffdc45';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+3,y-7);ctx.quadraticCurveTo(x+3,y-12,x+7,y-11);ctx.stroke();ctx.fillStyle='#fff39a';ctx.fillRect(x+6,y-13,2.5,2.5);});
    // Rounded rainbow segments, little walking feet, a face and antennae.
    for(var i=g.body.length-1;i>=0;i--){
      var p=snakeRenderSegment(g,i);
      // Duplicate only visible edge pieces so wrapping remains continuous.
      for(var wrapY=-20;wrapY<=20;wrapY+=20)for(var wrapX=-20;wrapX<=20;wrapX+=20){
      var px=(p.x+wrapX)*24+12,py=(p.y+wrapY)*24+12;
      if(px<-18||px>498||py<-18||py>498)continue;
      ctx.save();ctx.translate(px,py);ctx.rotate(Math.atan2(p.dy,p.dx));
      var wiggle=g.running?Math.sin(g.elapsed*14-i*.8)*1.5:0;
      if(xmas&&i>0){drawSnakeBulb(ctx,g,i);ctx.restore();continue;}
      if(!xmas){ctx.strokeStyle='#e5bd83';ctx.lineWidth=2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-4,8);ctx.lineTo(-6+wiggle,11);ctx.moveTo(4,8);ctx.lineTo(6-wiggle,11);ctx.stroke();}
      ctx.fillStyle=xmas?'#ffd27a':CATERPILLAR_COLORS[i%CATERPILLAR_COLORS.length];if(xmas){ctx.globalAlpha=.3;XM.dot(ctx,0,0,17,'#ffd27a');ctx.globalAlpha=1;ctx.fillStyle='#ffd27a';}ctx.beginPath();ctx.arc(0,0,i===0?11:10.5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.28)';ctx.beginPath();ctx.ellipse(-2,-4,5,2.5,0,0,Math.PI*2);ctx.fill();
      if(i===0){
        if(season==='halloween'){runnerPoly(ctx,[[-8,-5],[-6,-16],[3,-7]],'#684575');ctx.fillStyle='#f5b65b';ctx.fillRect(-10,-8,16,2);}else if(season==='christmas')drawChristmasHat(ctx,-2,-7,8);
        ctx.strokeStyle='#ffe6ab';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(3,-8);ctx.lineTo(6,-11);ctx.moveTo(8,-4);ctx.lineTo(11,-7);ctx.stroke();
        ctx.fillStyle='#fff8e5';[-4,4].forEach(function(eye){ctx.beginPath();ctx.arc(3,eye,3,0,Math.PI*2);ctx.fill();});
        ctx.fillStyle='#193637';[-4,4].forEach(function(eye){ctx.beginPath();ctx.arc(4,eye,1.5,0,Math.PI*2);ctx.fill();});
        ctx.strokeStyle='#913f42';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(6,0,2.5,-.8,.8);ctx.stroke();
      }
      ctx.restore();
      }
    }
    drawSnakeSurround(ctx,v,meadow,xmas);
  }
  // Painted last: it also covers the half segments at the edges where Cleo wraps around.
  function drawSnakeSurround(ctx,v,meadow,xmas){
    if(v.top+v.bottom<8)return;
    [[-v.top,v.top,0],[480,v.bottom,1]].forEach(function(area){
      var y0=area[0],h=area[1],low=area[2],edge=low?480:0;if(h<2)return;
      ctx.save();ctx.beginPath();ctx.rect(0,y0,480,h);ctx.clip();ctx.fillStyle=meadow[1];ctx.fillRect(0,y0,480,h);ctx.fillStyle='rgba(8,30,22,.42)';ctx.fillRect(0,y0,480,h);
      if(xmas){
        // Ribbed cuff of the pullover.
        ctx.fillStyle='rgba(255,246,227,.07)';for(var rib=0;rib<480;rib+=16)ctx.fillRect(rib,y0,8,h);
        for(var row=0;row*34<h;row++)for(var m=0;m<9;m++)XM.flake(ctx,28+m*54+(row%2)*26,low?506+row*34:-26-row*34,8,'rgba(255,246,227,.28)',1.6);
      }else for(var i=0;i<46;i++){
        // A hedge with blossoms.
        var x=(i*83+17)%500-10,y=low?492+(i*47)%Math.max(8,h):-12-(i*47)%Math.max(8,h);ctx.fillStyle=i%2?'rgba(34,82,44,.5)':'rgba(70,122,62,.45)';ctx.beginPath();ctx.arc(x,y,16+i%4*4,0,Math.PI*2);ctx.fill();
        if(i%5===0)XM.dot(ctx,x,y,3.2,['#ffd9e4','#fff2b8','#ffffff'][i%3]);
      }
      ctx.restore();
      ctx.fillStyle=xmas?'#d23c4b':'#e9d7a8';ctx.fillRect(0,low?edge:edge-6,480,6);ctx.fillStyle=xmas?'#fff6e3':'#b99a62';for(var s=0;s<480;s+=24)ctx.fillRect(s+6,low?edge+2:edge-4,12,2);
    });
  }
  // Metro Run: original perspective runner; all simulation uses active game time.
  function initRunner(){
    var g=arcadeGames.runner;g.lane=0;g.visualLane=0;g.jump=0;g.vy=0;g.slideUntil=0;g.distance=0;g.coins=0;g.objects=[];g.nextRow=70;g.row=0;g.shieldUntil=0;g.magnetUntil=0;g.graceUntil=0;g.notice=null;spawnRunnerRows(g);
  }
  function runnerSpeed(g){return 28+Math.min(22,g.elapsed*.2);}
  function spawnRunnerRows(g){
    while(g.nextRow<g.distance+150){
      var free=Math.floor(Math.random()*3)-1,z=g.nextRow,hard=Math.min(1,g.elapsed/75),actionRow=g.row>=2&&Math.random()<.3+hard*.5;
      [-1,0,1].forEach(function(lane){
        if(lane===free){if(actionRow)g.objects.push({z:z,lane:lane,type:g.row%2?'gate':'barrier',length:2});return;}
        if(!actionRow&&Math.random()>.85+hard*.15)return;
        var roll=Math.random(),type=roll<.36?'train':roll<.7?'barrier':'gate';
        g.objects.push({z:z,lane:lane,type:type,length:type==='train'?14:2});
      });
      for(var i=0;i<5;i++)g.objects.push({z:z+i*3,lane:free,type:'coin'});
      if(g.row%6===4)g.objects.push({z:z+20,lane:free,type:g.row%12===4?'shield':'magnet'});
      g.nextRow+=runnerSpeed(g)*(.95+Math.random()*.25);g.row++;
    }
  }
  function recoverRunner(){
    var g=arcadeGames.runner;g.objects=g.objects.filter(function(o){return o.z-g.distance>18;});
    var lanes=[-1,0,1];lanes.sort(function(a,b){return g.objects.filter(function(o){return o.lane===a&&o.z-g.distance<50&&o.length;}).length-g.objects.filter(function(o){return o.lane===b&&o.z-g.distance<50&&o.length;}).length;});
    g.lane=lanes[0];g.visualLane=g.lane;g.jump=0;g.vy=0;g.slideUntil=0;g.graceUntil=g.elapsed+2;
  }
  function runnerAction(action){
    var g=arcadeGames.runner;if(!g||!g.active||g.pausedAt!=null)return;
    if(g.awaitingStart){if(!beginArcadeAttempt('runner'))return;}
    if(action==='left'||action==='right')g.lane=Math.max(-1,Math.min(1,g.lane+(action==='left'?-1:1)));
    if(action==='jump'&&g.jump===0){g.slideUntil=0;g.vy=7.4;}
    if(action==='slide'){if(g.jump>0)g.vy=-10;else g.slideUntil=g.elapsed+.85;}
  }
  function updateRunnerGame(dt){
    var g=arcadeGames.runner;if(!g||!g.running)return;
    dt=activeGameStep(g,dt);if(!dt)return;g.elapsed+=dt;g.distance+=runnerSpeed(g)*dt;
    var delta=g.lane-g.visualLane;g.visualLane+=Math.sign(delta)*Math.min(Math.abs(delta),dt*7);
    g.vy-=20*dt;g.jump=Math.max(0,g.jump+g.vy*dt);if(g.jump===0)g.vy=0;
    spawnRunnerRows(g);
    for(var i=0;i<g.objects.length;i++){
      var o=g.objects[i],z=o.z-g.distance;if(o.taken||z>10||z<-(o.length||2))continue;
      var aligned=Math.abs(o.lane-g.visualLane)<.43;
      if(o.type==='coin'||o.type==='shield'||o.type==='magnet'){
        if((aligned&&z<1.5&&z>-2&&g.jump<1.8)||(o.type==='coin'&&g.elapsed<g.magnetUntil&&z<9&&z>-1)){
          o.taken=true;if(o.type==='coin'){g.coins++;}else{g[o.type+'Until']=g.elapsed+(o.type==='shield'?8:10);g.notice={text:o.type==='shield'?'Schutzschild · 8 s':'Münzmagnet · 10 s',until:g.elapsed+2};}
        }
      }else if(aligned&&z<=1&&z>=-o.length&&g.elapsed>=g.graceUntil){
        var safe=o.type==='barrier'&&g.jump>.7||o.type==='gate'&&g.jump===0&&g.elapsed<g.slideUntil;
        if(!safe){
          if(g.elapsed<g.shieldUntil){o.taken=true;g.shieldUntil=0;g.graceUntil=g.elapsed+.8;g.notice={text:'Schild hat dich geschützt!',until:g.elapsed+1.5};}
          else{loseArcadeAttempt('runner',o.type==='train'?'Zug berührt':o.type==='gate'?'Unter der Schranke durchrutschen!':'Über die Absperrung springen!');return;}
        }
      }
    }
    g.score=Math.floor(g.distance*2)+g.coins*20;g.objects=g.objects.filter(function(o){return !o.taken&&o.z-g.distance>-(o.length||0)-14;});
  }
  function runnerProject(g,lane,z){
    var h=logicalCanvasHeight(el('runnerCanvas')),k=1/(1+Math.max(-14,z)*.065);
    return {x:240+lane*122*k,y:h*.20+(h*.83-h*.20)*k,k:k};
  }
  function runnerPoly(ctx,points,color){
    ctx.fillStyle=color;ctx.beginPath();points.forEach(function(p,i){if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);});ctx.closePath();ctx.fill();
  }
  function drawRunnerObject(g,o){
    var ctx=g.ctx,p=runnerProject(g,o.lane,o.z-g.distance),k=p.k,x=p.x,y=p.y;
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);
    if(o.type==='coin'){
      ctx.fillStyle='rgba(255,193,47,.16)';ctx.beginPath();ctx.arc(0,-20,15,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#ffc841';ctx.strokeStyle='#fff5b0';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,-20,8+Math.abs(Math.sin(g.elapsed*5+o.z))*3,12,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#d88a1c';ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillText('★',0,-15);
    }else if(o.type==='shield'||o.type==='magnet'){
      ctx.shadowColor='#5ce5ff';ctx.shadowBlur=16;ctx.fillStyle=o.type==='shield'?'#44d5f1':'#fa77a5';ctx.beginPath();ctx.arc(0,-29,20,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 23px sans-serif';ctx.fillText(o.type==='shield'?'◇':'∩',0,-21);
    }else if(o.type==='train'){
      var rear=runnerProject(g,o.lane,o.z-g.distance+14),ry=(rear.y-y)/k,rk=rear.k/k;
      runnerPoly(ctx,[[-48,-100],[-48*rk,ry-100*rk],[48*rk,ry-100*rk],[48,-100]],'#98e4e4');
      runnerPoly(ctx,[[48,-100],[48*rk,ry-100*rk],[48*rk,ry],[48,0]],'#226d83');
      var xmasTrain=currentGameSeason()==='christmas',paint=ctx.createLinearGradient(-48,0,48,0);paint.addColorStop(0,xmasTrain?'#a52634':'#2589a1');paint.addColorStop(.5,xmasTrain?'#d23c4b':'#4bbbc4');paint.addColorStop(1,xmasTrain?'#9a2230':'#267a95');ctx.fillStyle=paint;ctx.fillRect(-48,-100,96,100);
      ctx.fillStyle='#193f60';ctx.fillRect(-39,-89,78,37);ctx.fillStyle='#7ac7e8';runnerPoly(ctx,[[-36,-86],[30,-86],[-20,-56],[-36,-56]],'#7ac7e8');
      if(currentGameSeason()==='halloween'){ctx.fillStyle='#fff2cc';[-22,22].forEach(function(ex){ctx.beginPath();ctx.arc(ex,-68,9,0,Math.PI*2);ctx.fill();});ctx.fillStyle='#2d3754';[-22,22].forEach(function(ex){ctx.beginPath();ctx.arc(ex+Math.sin(g.elapsed*3)*2,-67,4,0,Math.PI*2);ctx.fill();});}else if(xmasTrain){
        // Christmas tram: a wreath on the windscreen and lights along the roof.
        ctx.strokeStyle='#1f6a52';ctx.lineWidth=7;ctx.beginPath();ctx.arc(0,-70,11,0,Math.PI*2);ctx.stroke();[[-8,-76],[6,-79],[9,-64],[-6,-62]].forEach(function(b){XM.dot(ctx,b[0],b[1],2.2,'#ff3a4c');});XM.poly(ctx,[[0,-59],[-6,-50],[0,-54],[6,-50]],'#ffd27a');
        XM.string(ctx,XM.sag(-46,-101,46,-101,5,8),g.elapsed,{r:3,wire:'#1d2a24'});
      }
      ctx.fillStyle=xmasTrain?'#2f8a5f':'#ffcf59';ctx.fillRect(-48,-43,96,9);ctx.fillStyle='#fff0ad';[-30,30].forEach(function(l){ctx.beginPath();ctx.arc(l,-20,6,0,Math.PI*2);ctx.fill();});
      ctx.fillStyle='#173849';ctx.fillRect(-32,-7,64,10);ctx.fillStyle='#d3f3ee';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillText('METRO',0,-94);
    }else if(o.type==='barrier'){
      var candy=currentGameSeason()==='christmas';
      ctx.fillStyle='#4e4558';ctx.fillRect(-45,-32,8,34);ctx.fillRect(37,-32,8,34);
      ctx.fillStyle=candy?'#d13b4a':'#f17e55';ctx.fillRect(-50,-48,100,25);
      for(var i=-45;i<40;i+=24)runnerPoly(ctx,[[i,-48],[i+12,-48],[i+27,-23],[i+15,-23]],'#fff2ca');
      if(candy){XM.snowCap(ctx,-50,-48,100,6);XM.dot(ctx,-41,-35,4,'#ffd27a');XM.dot(ctx,41,-35,4,'#ffd27a');}
    }else{
      ctx.fillStyle='#675681';ctx.fillRect(-52,-112,9,114);ctx.fillRect(43,-112,9,114);ctx.fillStyle='#ffb849';ctx.fillRect(-54,-112,108,32);
      ctx.fillStyle='#57375a';ctx.font='bold 20px sans-serif';ctx.textAlign='center';ctx.fillText('↓',0,-87);
      ctx.fillStyle='#a092b2';ctx.fillRect(-52,-72,9,10);ctx.fillRect(43,-72,9,10);
    }
    ctx.restore();
  }
  // Annual local-calendar windows; end dates are exclusive. Add future events here.
  var GAME_SEASONS=[{id:'halloween',start:1020,end:1101},{id:'christmas',start:1201,end:1228}];
  var cachedGameSeason=null,seasonCheckedAt=0,seasonCheckUntil=0;
  function gameSeasonForDate(date){
    var day=(date.getMonth()+1)*100+date.getDate();
    var match=GAME_SEASONS.find(function(s){return day>=s.start&&day<s.end;});
    return match?match.id:null;
  }
  function currentGameSeason(){
    var now=Date.now();
    if(now<seasonCheckedAt||now>=seasonCheckUntil){
      var date=new Date(now);cachedGameSeason=gameSeasonForDate(date);seasonCheckedAt=now;
      seasonCheckUntil=Math.min(now+1000,new Date(date.getFullYear(),date.getMonth(),date.getDate()+1).getTime());
    }
    return cachedGameSeason;
  }
  function drawChristmasHat(ctx,x,y,r){
    ctx.save();ctx.translate(x,y);runnerPoly(ctx,[[-r,0],[r*.15,-r*1.2],[r*1.25,-r*.15]],'#ce475b');ctx.fillStyle='#fff4df';ctx.fillRect(-r,-r*.15,r*2,r*.3);ctx.beginPath();ctx.arc(r*1.25,-r*.15,r*.25,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawGift(ctx,x,y,r){
    ctx.save();ctx.translate(x,y);ctx.fillStyle='#ce475b';ctx.fillRect(-r,-r*.65,r*2,r*1.5);
    ctx.fillStyle='#ffdf83';ctx.fillRect(-r*.13,-r*.7,r*.26,r*1.6);ctx.fillRect(-r,-r*.18,r*2,r*.25);
    ctx.strokeStyle='#ffdf83';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(-r*.3,-r*.85,r*.35,r*.22,-.4,0,Math.PI*2);ctx.ellipse(r*.3,-r*.85,r*.35,r*.22,.4,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  function drawSeasonToken(ctx,x,y,r){
    var season=currentGameSeason();if(season==='halloween')drawPumpkin(ctx,x,y,r);else if(season==='christmas')drawGift(ctx,x,y,r);
  }
  function drawChristmasTree(ctx,x,y,r){
    ctx.fillStyle='#96765b';ctx.fillRect(x-r*.1,y-r*.15,r*.2,r*.3);
    runnerPoly(ctx,[[x,y-r*1.8],[x-r*.65,y-r*.65],[x+r*.65,y-r*.65]],'#387b72');
    runnerPoly(ctx,[[x,y-r*1.3],[x-r,y],[x+r,y]],'#286c62');
    ctx.fillStyle='#fff2d6';ctx.beginPath();ctx.arc(x,y-r*1.83,r*.1,0,Math.PI*2);ctx.fill();
    ['#ffda77','#e97d83','#ffda77'].forEach(function(color,i){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x+(i%2?-.35:.28)*r,y-r*(.35+i*.35),r*.1,0,Math.PI*2);ctx.fill();});
  }
  function drawChristmasSky(ctx,w,h,time,quiet){
    if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)time=0;
    ctx.save();ctx.globalAlpha=quiet?.25:.8;
    // All ornamentation stays behind the playable world and has no hitboxes.
    ctx.fillStyle='rgba(153,207,222,.12)';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#547b70';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,8);ctx.quadraticCurveTo(w*.5,32,w,8);ctx.stroke();
    for(var bulb=0;bulb<13;bulb++){var bx=w*(bulb+.5)/13,by=8+12*Math.sin(Math.PI*(bulb+.5)/13);ctx.fillStyle=bulb%2?'#f5d785':'#e7949b';ctx.beginPath();ctx.arc(bx,by,2.5,0,Math.PI*2);ctx.fill();}
    for(var i=0;i<18;i++){
      var x=(i*73+Math.sin(time*.3+i)*7)%w,y=(i*47+time*(3+i%3))%h;
      ctx.strokeStyle='#fff7e9';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke();
    }
    drawChristmasTree(ctx,24,h*.76,15);drawChristmasTree(ctx,w-24,h*.72,19);
    drawGift(ctx,34,h*.8,8);drawGift(ctx,w-40,h*.79,10);
    ctx.fillStyle='#ffdf83';var sx=w*.78,sy=Math.min(70,h*.13),points=[];
    for(var j=0;j<10;j++){var angle=-Math.PI/2+j*Math.PI/5,r=j%2?5:12;points.push([sx+Math.cos(angle)*r,sy+Math.sin(angle)*r]);}runnerPoly(ctx,points,'#ffdf83');
    // A rare little sleigh crosses the distant sky, using active game time only.
    if(!quiet&&time%45>=25&&time%45<35){
      var x=w*(time%45-25)/10,y=Math.min(95,h*.22);ctx.strokeStyle='#ffdf83';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-18,y+8);ctx.lineTo(x+16,y+8);ctx.quadraticCurveTo(x+25,y+8,x+25,y);ctx.stroke();
      ctx.fillStyle='#c94f62';ctx.fillRect(x-16,y-5,27,10);drawGift(ctx,x-5,y-13,7);ctx.fillStyle='#fff5dd';ctx.beginPath();ctx.arc(x+8,y-12,4,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  function drawSeasonSky(ctx,w,h,time,quiet){
    var season=currentGameSeason();
    if(season==='halloween'){
      drawHalloweenSky(ctx,w,h,time,quiet);
      ctx.save();ctx.globalAlpha=quiet?.22:.85;drawPumpkin(ctx,w*.07,h*.77,Math.min(13,w*.025));drawPumpkin(ctx,w*.93,h*.8,Math.min(16,w*.03));ctx.restore();
    }else if(season==='christmas')drawChristmasSky(ctx,w,h,time,quiet);
  }

  // Friendly seasonal decorations are paint only: no hitboxes, randomness or timers.
  function drawPumpkin(ctx,x,y,r){
    ctx.save();ctx.translate(x,y);ctx.fillStyle='#df6f28';ctx.beginPath();ctx.ellipse(0,0,r,r*.78,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#ffb349';ctx.lineWidth=Math.max(1,r*.09);[-.42,0,.42].forEach(function(t){ctx.beginPath();ctx.ellipse(t*r*.35,0,r*(.4-Math.abs(t)*.3),r*.72,0,0,Math.PI*2);ctx.stroke();});
    ctx.fillStyle='#5f7844';ctx.fillRect(-r*.12,-r, r*.24,r*.35);
    ctx.fillStyle='#492c45';runnerPoly(ctx,[[-r*.6,-r*.1],[-r*.25,-r*.1],[-r*.43,-r*.4]],'#492c45');runnerPoly(ctx,[[r*.25,-r*.1],[r*.6,-r*.1],[r*.43,-r*.4]],'#492c45');
    ctx.beginPath();ctx.arc(0,r*.1,r*.4,0,Math.PI);ctx.fill();ctx.fillStyle='#ffe6a0';ctx.fillRect(-r*.12,r*.12,r*.16,r*.2);ctx.restore();
  }
  function drawHalloweenSky(ctx,w,h,time,quiet){
    var reduced=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if(reduced)time=0;
    var night=arcadeHost.look.nightHalloween,weather=night?halloweenWeather(time,reduced):null;
    ctx.save();ctx.globalAlpha=quiet?.22:.85;
    // Distant mist and one slowly fading bolt, never a full-screen flash.
    if(night&&!quiet){
      ctx.fillStyle='rgba(157,144,180,.12)';
      for(var cloud=0;cloud<4;cloud++){ctx.beginPath();ctx.ellipse(w*(cloud+.2)/3+weather.drift,Math.min(h*.3,105)+cloud%2*20,w*.23,14+cloud%2*7,0,0,Math.PI*2);ctx.fill();}
      if(weather.lightning>0){
        ctx.save();ctx.globalAlpha=weather.lightning;ctx.strokeStyle='#d4c6ef';ctx.lineWidth=2;ctx.lineJoin='round';
        var boltY=Math.max(35,h*.16);
        ctx.beginPath();ctx.moveTo(w*.57,boltY);ctx.lineTo(w*.53,boltY+31);ctx.lineTo(w*.56,boltY+28);ctx.lineTo(w*.50,boltY+71);ctx.stroke();ctx.restore();
      }
    }
    // Cobwebs stay behind every playable object, including Cleo's corner cells.
    ctx.strokeStyle=quiet?'#ead8bc':'#e1d2e8';ctx.lineWidth=1;
    [0,w].forEach(function(edge){var sign=edge? -1:1,top=quiet?0:42;ctx.beginPath();for(var i=0;i<4;i++){ctx.moveTo(edge,top);ctx.lineTo(edge+sign*(12+i*12),top+48-i*12);}ctx.stroke();
      [15,28,41].forEach(function(r){ctx.beginPath();ctx.moveTo(edge,top+r);ctx.quadraticCurveTo(edge+sign*r*.28,top+r*.35,edge+sign*r,top);ctx.stroke();});
    });
    var moonX=w*.78,moonY=Math.min(80,h*.13);ctx.fillStyle=night?'#d3cee2':'#ffe3a0';ctx.beginPath();ctx.arc(moonX,moonY,20,0,Math.PI*2);ctx.fill();ctx.fillStyle=night?'rgba(72,66,98,.30)':'rgba(176,122,96,.15)';ctx.beginPath();ctx.arc(moonX-6,moonY-4,5,0,Math.PI*2);ctx.arc(moonX+7,moonY+7,3,0,Math.PI*2);ctx.fill();
    if(!quiet){
      // Small bat silhouettes and a broom-riding witch cross the distant sky.
      for(var i=0;i<3;i++){var x=(w*.14+i*58+time*6)%(w+60)-30,y=58+i%2*20,wing=5+Math.sin(time*6+i)*3;
        ctx.fillStyle='#493454';ctx.beginPath();ctx.moveTo(x-12,y-wing);ctx.quadraticCurveTo(x-7,y+5,x,y);ctx.quadraticCurveTo(x+7,y+5,x+12,y-wing);ctx.lineTo(x+4,y-3);ctx.lineTo(x+2,y-7);ctx.lineTo(x,y-4);ctx.lineTo(x-2,y-7);ctx.lineTo(x-4,y-3);ctx.closePath();ctx.fill();}
      var wx=((time*12+w*.45)%(w+100))-50,wy=Math.min(110,h*.23)+Math.sin(time)*3;
      ctx.translate(wx,wy);ctx.strokeStyle='#a5744f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-20,8);ctx.lineTo(22,8);ctx.stroke();ctx.fillStyle='#d5a85f';runnerPoly(ctx,[[16,4],[30,0],[27,13],[15,11]],'#d5a85f');
      ctx.fillStyle='#68477c';runnerPoly(ctx,[[-5,5],[4,-7],[11,6]],'#68477c');ctx.fillStyle='#ddb488';ctx.beginPath();ctx.arc(3,-10,4,0,Math.PI*2);ctx.fill();runnerPoly(ctx,[[-5,-13],[0,-23],[7,-13]],'#493454');ctx.fillStyle='#493454';ctx.fillRect(-8,-14,18,2);
    }
    ctx.restore();
  }
  function halloweenWeather(time,reduced){
    var phase=((time%18)+18)%18;
    return {drift:reduced?0:Math.sin(time*.18)*18,lightning:reduced||phase<12||phase>13.2?0:Math.sin((phase-12)/1.2*Math.PI)*.55};
  }
  function drawRunnerSlide(g,p){
    var ctx=g.ctx,wiggle=Math.sin(g.elapsed*18)*1.5;
    ctx.save();ctx.translate(p.x,p.y);
    // Rear view, shortened by foreshortening; no sideways sprite rotation.
    ctx.fillStyle='rgba(235,221,193,.45)';
    for(var i=0;i<5;i++){ctx.beginPath();ctx.ellipse(-21+i*10,5+(i%2)*4,3+Math.sin(g.elapsed*16+i),2,0,0,Math.PI*2);ctx.fill();}
    ctx.strokeStyle='#233654';ctx.lineWidth=10;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-8,-18);ctx.lineTo(-15,-9);ctx.lineTo(-11,-3);ctx.moveTo(8,-18);ctx.lineTo(15,-9);ctx.lineTo(11,-3);ctx.stroke();
    ctx.fillStyle='#fcf4dd';ctx.beginPath();ctx.ellipse(-11,-2,7,4,0,0,Math.PI*2);ctx.ellipse(11,-2,7,4,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#e9b285';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(-14,-26);ctx.lineTo(-24,-12+wiggle);ctx.moveTo(14,-26);ctx.lineTo(24,-12-wiggle);ctx.stroke();
    ctx.fillStyle='#ef705d';ctx.beginPath();ctx.ellipse(0,-23,19,13,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#bc4b56';ctx.beginPath();ctx.ellipse(0,-25,13,10,0,0,Math.PI*2);ctx.fill();drawSeasonToken(ctx,0,-25,7);
    ctx.fillStyle='#ddac7b';ctx.beginPath();ctx.ellipse(0,-39,11,7,0,0,Math.PI*2);ctx.fill();
    if(currentGameSeason()==='christmas'){ctx.fillStyle='#d23c4b';ctx.beginPath();ctx.ellipse(0,-43,14,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff6e3';ctx.fillRect(-14,-40,28,4);XM.dot(ctx,0,-51,4,'#fff6e3');}
    else{ctx.fillStyle='#274567';ctx.beginPath();ctx.ellipse(0,-43,14,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#58c8c8';ctx.fillRect(-7,-48,14,4);}
    if(g.elapsed<g.shieldUntil||g.elapsed<g.graceUntil){ctx.strokeStyle='#b7fbff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,-23,35,33,0,0,Math.PI*2);ctx.stroke();}
    ctx.restore();
  }
  function drawRunnerStreetFun(g,z,side,index){
    var ctx=g.ctx,p=runnerProject(g,side*1.95,z),k=p.k;
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(k,k);
    var season=currentGameSeason();
    if(season!=='halloween'){
      if(season==='christmas'){
        // Christmas market: a stall, a snowman and a big lit tree take turns along the track.
        var stall=((index%3)+3)%3;
        if(stall===0){
          ctx.fillStyle='#6b4a35';ctx.fillRect(-34,-46,68,46);ctx.fillStyle='#ffcf7a';ctx.fillRect(-28,-40,56,22);
          ctx.fillStyle='#8a5a36';ctx.fillRect(-36,-20,72,6);
          [-18,-4,10].forEach(function(mx,i){ctx.fillStyle=['#d23c4b','#2f8a5f','#3f7fd0'][i];ctx.fillRect(mx,-28,8,8);});
          for(var a=0;a<6;a++){ctx.fillStyle=a%2?'#fff6e3':'#d23c4b';XM.poly(ctx,[[-40+a*13.3,-46],[-40+(a+1)*13.3,-46],[-40+(a+1)*13.3,-38],[-40+a*13.3+6.6,-34],[-40+a*13.3,-38]],a%2?'#fff6e3':'#d23c4b');}
          XM.poly(ctx,[[-42,-46],[0,-70],[42,-46]],'#f4f9ff');XM.string(ctx,XM.sag(-40,-47,40,-47,3,7),g.elapsed,{r:2.4});
          ctx.fillStyle='#3a2418';ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.fillText(index%2?'MARONEN':'LEBKUCHEN',0,-50);
        }else if(stall===1){
          drawChristmasTree(ctx,-30,0,12);
          ctx.fillStyle='#fff4df';ctx.beginPath();ctx.arc(0,-18,16,0,Math.PI*2);ctx.arc(0,-40,11,0,Math.PI*2);ctx.fill();ctx.fillStyle='#cf4e63';ctx.fillRect(-12,-34,24,5);ctx.fillStyle='#425163';ctx.beginPath();ctx.arc(-4,-43,1.5,0,Math.PI*2);ctx.arc(4,-43,1.5,0,Math.PI*2);ctx.fill();
          XM.poly(ctx,[[1,-40],[11,-38],[1,-37]],'#f08a2c');ctx.fillStyle='#26344a';ctx.fillRect(-9,-52,18,3);ctx.fillRect(-6,-62,12,10);
        }else{XM.fir(ctx,0,0,92,{lights:true,star:true,time:g.elapsed});drawGift(ctx,22,-6,10);drawGift(ctx,-20,-5,8);}
      }else{ctx.fillStyle='#657d89';ctx.fillRect(-2,-65,4,65);ctx.fillStyle='#ffe5a1';ctx.beginPath();ctx.arc(0,-69,8,0,Math.PI*2);ctx.fill();}
      ctx.restore();return;
    }
    if(index%3===0){
      ctx.fillStyle='#5c4867';ctx.fillRect(-2,-80,4,80);ctx.fillStyle='#f9d795';ctx.fillRect(-49,-103,98,38);
      ctx.fillStyle='#6a365b';ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillText(index%2?'NÄCHSTER HALT:':'BITTE NICHT',0,-88);ctx.fillText(index%2?'KÜRBISSUPPE!':'DIE HEXE FÜTTERN',0,-76);drawSeasonToken(ctx,16,-13,14);
    }else if(index%3===1){
      // A cheerful dancing skeleton on the pavement.
      var wave=Math.sin(g.elapsed*5+index)*10;ctx.strokeStyle='#f4e9d7';ctx.lineWidth=4;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(0,-38);ctx.lineTo(0,-16);ctx.moveTo(-12,-30-wave);ctx.lineTo(0,-34);ctx.lineTo(13,-27+wave);ctx.moveTo(0,-16);ctx.lineTo(-10,-2);ctx.moveTo(0,-16);ctx.lineTo(10,-2);ctx.stroke();
      for(var j=0;j<3;j++){ctx.beginPath();ctx.moveTo(-7,-31+j*5);ctx.lineTo(7,-31+j*5);ctx.stroke();}
      ctx.fillStyle='#f4e9d7';ctx.beginPath();ctx.ellipse(0,-48,12,10,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#4e385a';ctx.beginPath();ctx.arc(-5,-49,3,0,Math.PI*2);ctx.arc(5,-49,3,0,Math.PI*2);ctx.fill();ctx.fillRect(-4,-43,8,2);
    }else{
      // A ghost balloon with a tiny pumpkin friend; both stay off the tracks.
      var lift=Math.sin(g.elapsed*2+index)*5;ctx.strokeStyle='#d8becd';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-26);ctx.lineTo(0,-84+lift);ctx.stroke();
      ctx.fillStyle='#f8efdf';ctx.beginPath();ctx.arc(0,-96+lift,15,Math.PI,0);ctx.lineTo(15,-76+lift);ctx.lineTo(8,-81+lift);ctx.lineTo(0,-76+lift);ctx.lineTo(-8,-81+lift);ctx.lineTo(-15,-76+lift);ctx.closePath();ctx.fill();
      ctx.fillStyle='#493454';ctx.beginPath();ctx.arc(-5,-95+lift,2,0,Math.PI*2);ctx.arc(5,-95+lift,2,0,Math.PI*2);ctx.fill();drawSeasonToken(ctx,0,-12,12);
    }
    ctx.restore();
  }
  function drawRunnerPlayer(g){
    var ctx=g.ctx,p=runnerProject(g,g.visualLane,0),slide=g.elapsed<g.slideUntil&&g.jump===0,phase=g.running?g.elapsed*15:0,swing=Math.sin(phase)*15;
    ctx.fillStyle='rgba(20,30,60,.22)';ctx.beginPath();ctx.ellipse(p.x,p.y+4,22,7,0,0,Math.PI*2);ctx.fill();
    if(slide){drawRunnerSlide(g,p);return;}
    ctx.save();ctx.translate(p.x,p.y-g.jump*62);ctx.translate(0,-5);
    if(g.elapsed<g.shieldUntil||g.elapsed<g.graceUntil){ctx.strokeStyle='#b7fbff';ctx.lineWidth=3;ctx.shadowColor='#64e5ff';ctx.shadowBlur=18;ctx.beginPath();ctx.ellipse(0,-38,32,56,0,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;}
    ctx.lineCap='round';ctx.lineWidth=9;ctx.strokeStyle='#243556';ctx.beginPath();ctx.moveTo(-7,-26);ctx.lineTo(-9+swing*.4,-4);ctx.moveTo(7,-26);ctx.lineTo(10-swing*.4,-4);ctx.stroke();
    ctx.strokeStyle='#f9f1e5';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-11+swing*.4,-3);ctx.lineTo(-3+swing*.4,-3);ctx.moveTo(7-swing*.4,-3);ctx.lineTo(15-swing*.4,-3);ctx.stroke();
    ctx.strokeStyle='#e7a879';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-13,-51);ctx.lineTo(-19,-32-swing*.45);ctx.moveTo(13,-51);ctx.lineTo(20,-32+swing*.45);ctx.stroke();
    ctx.fillStyle='#ff775f';ctx.fillRect(-14,-60,28,34);ctx.fillStyle='#df5a56';ctx.fillRect(-8,-53,16,25);ctx.fillStyle='#ffc668';ctx.fillRect(-6,-51,12,20);drawSeasonToken(ctx,0,-43,7);
    ctx.fillStyle='#edbd91';ctx.beginPath();ctx.arc(0,-72,13,0,Math.PI*2);ctx.fill();
    if(currentGameSeason()==='christmas'){XM.hat(ctx,-1,-80,13);ctx.fillStyle='#2f8a5f';ctx.fillRect(-12,-61,24,5);XM.poly(ctx,[[8,-59],[16,-44+Math.sin(phase)*3],[11,-43],[5,-57]],'#2f8a5f');}
    else{ctx.fillStyle='#274567';ctx.beginPath();ctx.arc(0,-76,14,Math.PI,Math.PI*2);ctx.fill();ctx.fillRect(-16,-77,34,7);ctx.fillStyle='#4dc4c8';ctx.fillRect(-10,-86,20,7);}
    ctx.fillStyle='#f9d781';runnerPoly(ctx,[[12,-54],[34,-47-Math.sin(phase)*5],[13,-43]],'#f9d781');
    ctx.restore();
  }
  function drawRunnerGame(){
    prepareGameCanvas(el('runnerCanvas'),arcadeGames.runner.ctx,480,logicalCanvasHeight(el('runnerCanvas')));
    var g=arcadeGames.runner,ctx=g.ctx,h=logicalCanvasHeight(el('runnerCanvas')),sky=ctx.createLinearGradient(0,0,0,h);
    var halloween=nightHalloween(),xmas=currentGameSeason()==='christmas';
    sky.addColorStop(0,halloween?'#17182f':xmas?'#151d47':'#685a97');sky.addColorStop(.34,halloween?'#594262':xmas?'#4b3f7d':'#edb594');sky.addColorStop(1,halloween?'#985e64':xmas?'#a2708a':'#b98b91');ctx.fillStyle=sky;ctx.fillRect(0,0,480,h);
    if(xmas){for(var st=0;st<30;st++){ctx.globalAlpha=.3+.4*Math.sin(XM.time(g.elapsed)*2+st);ctx.fillStyle='#f0f3ff';ctx.fillRect((st*67+11)%480,(st*29+4)%(h*.16),1.5,1.5);}ctx.globalAlpha=1;}else drawSeasonSky(ctx,480,h,g.elapsed,false);
    // Distant skyline, then ordered perspective scenery on either side of the tracks.
    for(var i=0;i<18;i++){var bx=i*29-15,by=h*.2-35-i%5*12;ctx.fillStyle=halloween?(i%2?'#55516c':'#41465e'):xmas?(i%2?'#3a3f72':'#2f3463'):(i%2?'#a2afc7':'#8b9fbb');ctx.fillRect(bx,by,28,60+i%5*12);
      if(xmas){ctx.fillStyle='#e8f0ff';ctx.fillRect(bx,by,28,3);for(var wl=0;wl<4;wl++){if((i*3+wl)%3)continue;ctx.fillStyle='#ffcf6e';ctx.fillRect(bx+5+(wl%2)*12,by+8+Math.floor(wl/2)*12,5,6);}}}
    var road=ctx.createLinearGradient(0,h*.2,0,h);road.addColorStop(0,xmas?'#c9d3e6':'#9a8191');road.addColorStop(1,xmas?'#7d86a6':'#574e69');ctx.fillStyle=road;ctx.fillRect(0,h*.25,480,h);
    function quad(lane1,lane2,z1,z2,color){var a=runnerProject(g,lane1,z1),b=runnerProject(g,lane2,z1),c=runnerProject(g,lane2,z2),d=runnerProject(g,lane1,z2);runnerPoly(ctx,[[a.x,a.y],[b.x,b.y],[c.x,c.y],[d.x,d.y]],color);}
    quad(-1.58,1.58,-4,180,'#6a647c');
    for(var z=150;z>-4;z-=3){var at=z-(g.distance%3);quad(-1.52,1.52,at,at+.3,'#52495f');}
    [-1,0,1].forEach(function(lane){[-.32,.32].forEach(function(edge){quad(lane+edge-.022,lane+edge+.022,-4,180,'#c5c5d0');quad(lane+edge-.009,lane+edge+.009,-4,180,'#eef0ef');});});
    for(var z=150;z>1;z-=14){
      var at=z-g.distance%14;
      [-1,1].forEach(function(side){var p=runnerProject(g,side*2.1,at),k=p.k,building=ctx.createLinearGradient(p.x-60*k,0,p.x+60*k,0);building.addColorStop(0,arcadeHost.look.runnerBuildings[side<0?0:1]);building.addColorStop(1,arcadeHost.look.runnerBuildings[side<0?2:3]);ctx.fillStyle=building;ctx.fillRect(p.x-55*k,p.y-230*k,110*k,230*k);
        ctx.fillStyle='#f5deba';for(var row=0;row<5;row++)for(var col=0;col<3;col++)ctx.fillRect(p.x+(-38+col*29)*k,p.y+(-208+row*39)*k,16*k,24*k);
        ctx.fillStyle='#53647c';ctx.fillRect(p.x-60*k,p.y-235*k,120*k,8*k);
        if(xmas){XM.snowCap(ctx,p.x-62*k,p.y-235*k,124*k,Math.max(2,9*k));XM.string(ctx,XM.sag(p.x-55*k,p.y-150*k,p.x+55*k,p.y-150*k,14*k,6),g.elapsed,{r:Math.max(1.2,3.4*k),wire:'#2a2a3a'});XM.fir(ctx,p.x-side*30*k,p.y,70*k,{snowColor:'#eef5ff'});}
        else{ctx.fillStyle='#548e83';ctx.beginPath();ctx.ellipse(p.x-side*30*k,p.y-20*k,26*k,40*k,0,0,Math.PI*2);ctx.fill();}
        drawRunnerStreetFun(g,at,side,Math.floor((g.distance+at)/14)+(side===1?1:0));
      });
    }
    var visible=g.objects.filter(function(o){return !o.taken&&o.z-g.distance<155&&o.z-g.distance>-(o.length||0)-14;}).sort(function(a,b){return b.z-a.z;});
    visible.filter(function(o){return o.z-g.distance>=0;}).forEach(function(o){drawRunnerObject(g,o);});
    drawRunnerPlayer(g);
    visible.filter(function(o){return o.z-g.distance<0;}).forEach(function(o){drawRunnerObject(g,o);});
    var bar=ctx.createLinearGradient(0,0,0,80);bar.addColorStop(0,'rgba(28,37,68,.7)');bar.addColorStop(1,'rgba(28,37,68,0)');ctx.fillStyle=bar;ctx.fillRect(0,0,480,80);
    ctx.fillStyle='#fff4c9';ctx.font='bold 16px sans-serif';ctx.textAlign='left';ctx.fillText('● '+g.coins+' Münzen',16,28);ctx.textAlign='right';ctx.fillText(Math.floor(g.distance)+' m · '+Math.round(runnerSpeed(g)/28*100)+'%',464,28);
    ctx.textAlign='center';ctx.font='bold 14px sans-serif';var status=g.elapsed<g.shieldUntil?'◇ Schutz '+Math.ceil(g.shieldUntil-g.elapsed)+' s':g.elapsed<g.magnetUntil?'∩ Magnet '+Math.ceil(g.magnetUntil-g.elapsed)+' s':'';
    ctx.fillText(status,240,52);if(g.notice&&g.elapsed<g.notice.until)ctx.fillText(g.notice.text,240,74);
  }
  var runnerPointer=null;
  el('runnerWrap').addEventListener('pointerdown',function(e){
    if(arcadeGames.runner&&arcadeGames.runner.pausedAt!=null)return;e.preventDefault();runnerPointer={x:e.clientX,y:e.clientY,id:e.pointerId};
    if(this.setPointerCapture)this.setPointerCapture(e.pointerId);
    if(arcadeGames.runner&&arcadeGames.runner.awaitingStart)beginArcadeAttempt('runner');
  });
  el('runnerWrap').addEventListener('pointermove',function(e){
    if(!runnerPointer||runnerPointer.id!==e.pointerId||runnerPointer.handled)return;
    var dx=e.clientX-runnerPointer.x,dy=e.clientY-runnerPointer.y;if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;
    e.preventDefault();runnerPointer.handled=true;runnerAction(Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'jump':'slide');
  });
  el('runnerWrap').addEventListener('pointerup',function(e){
    if(!runnerPointer||runnerPointer.id!==e.pointerId)return;e.preventDefault();var dx=e.clientX-runnerPointer.x,dy=e.clientY-runnerPointer.y,handled=runnerPointer.handled;runnerPointer=null;if(handled)return;
    runnerAction(Math.max(Math.abs(dx),Math.abs(dy))<24?'jump':Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'jump':'slide');
  });
  ['pointercancel','lostpointercapture'].forEach(function(name){el('runnerWrap').addEventListener(name,function(){runnerPointer=null;});});
  ['left','jump','slide','right'].forEach(function(action){el('runner'+action+'Btn').addEventListener('pointerdown',function(e){e.preventDefault();runnerAction(action);});});
  document.addEventListener('keydown',function(e){if(gameControlKey(e)||!arcadeGames.runner||!arcadeGames.runner.active||e.repeat)return;var action={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'jump',' ':'jump',w:'jump',ArrowDown:'slide',s:'slide'}[e.key];if(action){e.preventDefault();runnerAction(action);}});

  function logicalCanvasHeight(canvas){return canvas.viewHeight||canvas.height||640;}
  function prepareGameCanvas(canvas,ctx,width,height){
    // The game frame carries the season, so app CSS can match the letterbox colour.
    var season=currentGameSeason()||'normal',frame=canvas.parentNode;if(canvas.seasonMark!==season&&frame&&frame.setAttribute){canvas.seasonMark=season;frame.setAttribute('data-season',season);}
    var bounds=canvas.renderBounds||canvas.getBoundingClientRect();canvas.viewHeight=height;
    if(!bounds.width||!bounds.height)return;canvas.renderBounds=bounds;
    // Paths remain in world coordinates. Only the backing bitmap follows display pixels.
    // Bound memory on large screens; no per-frame allocations when dimensions are stable.
    var scale=Math.max(1,Math.min(8,Math.sqrt(8000000/(width*height)),Math.min(bounds.width/width,bounds.height/height)*(window.devicePixelRatio||1)));
    var w=Math.round(width*scale),h=Math.round(height*scale);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    ctx.setTransform(w/width,0,0,w/width,0,0);return w/width;
  }
  function resizeRunnerCanvas(){
    if(!arcadeGames.runner)return;var c=el('runnerCanvas'),r=el('runnerWrap').getBoundingClientRect();if(r.width>0&&r.height>0){c.renderBounds=null;c.viewHeight=Math.max(300,Math.min(960,Math.round(480*r.height/r.width)));drawRunnerGame();}
  }
  function resizeExtraCanvases(){
    extraArcade.kinds.forEach(function(kind){
      var g=arcadeGames[kind];if(!g)return;var bounds=el(kind+'Wrap').getBoundingClientRect();if(!bounds.width||!bounds.height)return;
      // minHeight/maxHeight: a fixed world that grows a scenic margin; only in the game view, whose frame does not follow the canvas.
      var def=extraArcade.definitions[kind],fit=Math.round(480*bounds.height/bounds.width);
      if(def.minHeight&&!el('screen-'+kind).classList.contains('game-immersive'))fit=def.minHeight;
      var h=def.fixedHeight||Math.max(def.minHeight||300,Math.min(def.maxHeight||960,fit)),old=g.viewHeight||logicalCanvasHeight(g.canvas);
      g.viewHeight=h;g.canvas.viewHeight=h;g.canvas.renderBounds=null;
      if(old!==h)extraArcade.resize(kind,old);
      extraArcade.draw(kind);
    });
  }
  function resizeFixedCanvases(){
    ['game','flappy','tower','gravity','brick','snake'].forEach(function(kind){el(kind+'Canvas').renderBounds=null;});
    if(rewardGame)drawRewardGame();if(flappyGame)drawFlappyGame();if(towerGame)drawTowerGame();if(gravityGame)drawGravityGame();if(arcadeGames.brick)drawBrickGame();if(arcadeGames.snake)drawSnakeGame();
  }
  var extraPointers={},pinPointers={};
  // A flipper stays up until the last finger on that side lifts.
  function releasePinPointer(id){
    var side=pinPointers[id];if(!side)return;delete pinPointers[id];
    if(!Object.keys(pinPointers).some(function(other){return pinPointers[other]===side;}))extraArcade.action('pinball',side,false);
  }
  extraArcade.kinds.forEach(function(kind){
    var wrap=el(kind+'Wrap'),pointer=extraArcade.definitions[kind].pointer;
    function point(e){var c=el(kind+'Canvas'),r=c.getBoundingClientRect(),width=r.width||480,height=r.height||640,scale=Math.min(width/480,height/logicalCanvasHeight(c)),left=r.left+(width-480*scale)/2,top=r.top+(height-logicalCanvasHeight(c)*scale)/2;return {x:Math.max(0,Math.min(480,(e.clientX-left)/scale)),y:Math.max(0,Math.min(logicalCanvasHeight(c),(e.clientY-top)/scale))};}
    wrap.addEventListener('pointerdown',function(e){
      var g=arcadeGames[kind];if(!g||!g.active||g.pausedAt!=null||e.button>0)return;e.preventDefault();
      if(kind==='grab'){extraArcade.action(kind,'fire',true);return;}
      if(kind==='pinball'){
        var side=point(e).x<240?'left':'right';pinPointers[e.pointerId]=side;
        if(wrap.setPointerCapture)wrap.setPointerCapture(e.pointerId);extraArcade.action(kind,side,true);return;
      }
      // These two place something where you tap: the first tap only closes the card.
      if((kind==='harbor'||kind==='merge')&&g.awaitingStart&&!el(kind+'Overlay').hidden){if(!retryHeld(g))el(kind+'Overlay').hidden=true;return;}
      if(extraPointers[kind])return;
      extraPointers[kind]={id:e.pointerId,x:e.clientX,y:e.clientY,done:false};if(wrap.setPointerCapture)wrap.setPointerCapture(e.pointerId);
      if(pointer){if(kind==='golf')el('golfOverlay').hidden=true;pointer(g,'down',point(e));return;}
      if(kind==='doodle'||kind==='asteroid'||kind==='tiles'||kind==='maze')beginArcadeAttempt(kind);if(kind==='doodle')g.pointerX=point(e).x;if(kind==='asteroid'&&g.running)g.touchTarget=point(e);
    });
    wrap.addEventListener('pointermove',function(e){
      var p=extraPointers[kind],g=arcadeGames[kind];if(!p||p.id!==e.pointerId||!g||g.pausedAt!=null)return;e.preventDefault();
      if(pointer){if(g.active)pointer(g,'move',point(e));return;}
      if(kind==='doodle'){g.pointerX=point(e).x;return;}
      if(kind==='asteroid'){if(g.running)g.touchTarget=point(e);return;}
      if(p.done||kind==='asteroid')return;var dx=e.clientX-p.x,dy=e.clientY-p.y;if(Math.max(Math.abs(dx),Math.abs(dy))<20)return;
      p.done=true;extraArcade.action(kind,Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down',true);
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(function(event){wrap.addEventListener(event,function(e){if(kind==='pinball'){releasePinPointer(e.pointerId);return;}var p=extraPointers[kind];if(p&&p.id===e.pointerId){delete extraPointers[kind];var g=arcadeGames[kind];if(g&&pointer&&g.active&&g.pausedAt==null)pointer(g,event==='pointerup'?'up':'cancel',point(e));if(g&&kind==='doodle')g.pointerX=null;if(g&&kind==='asteroid')g.touchTarget=null;}});});
    (kind==='harbor'?['rotate','next']:kind==='merge'?['left','right','fire']:['left','right','up','down','fire']).forEach(function(action){
      var button=document.getElementById(kind+action+'Btn');if(!button)return;
      ['contextmenu','selectstart','dragstart'].forEach(function(event){button.addEventListener(event,function(e){e.preventDefault();});});
      button.addEventListener('pointerdown',function(e){e.preventDefault();button.pointerActivated=true;if(button.setPointerCapture)button.setPointerCapture(e.pointerId);extraArcade.action(kind,action,true);});
      button.addEventListener('click',function(){if(button.pointerActivated){button.pointerActivated=false;return;}extraArcade.action(kind,action,true);if(kind==='doodle'||kind==='asteroid'||kind==='pinball')setTimeout(function(){extraArcade.action(kind,action,false);},180);});
      ['pointerup','pointercancel','lostpointercapture'].forEach(function(event){button.addEventListener(event,function(){if(event==='pointercancel')button.pointerActivated=false;extraArcade.action(kind,action,false);});});
    });
  });
  document.addEventListener('keydown',function(e){
    if(gameControlKey(e))return;
    if(arcadeGames.harbor&&arcadeGames.harbor.active&&/^[rn]$/i.test(e.key)){
      e.preventDefault();if(!e.repeat)extraArcade.action('harbor',e.key.toLowerCase()==='r'?'rotate':'next',true);return;
    }
    var action={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',' ':'fire'}[e.key];if(!action)return;
    extraArcade.kinds.forEach(function(kind){var g=arcadeGames[kind];if(g&&g.active&&g.pausedAt==null){e.preventDefault();if(!e.repeat)extraArcade.action(kind,action,true);}});
  });
  document.addEventListener('keyup',function(e){
    var action={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',' ':'fire'}[e.key];
    if(action)extraArcade.kinds.forEach(function(kind){extraArcade.action(kind,action,false);});
  });
  function drawArcadeGame(kind){if(extraArcade.definitions[kind])extraArcade.draw(kind);else if(kind==='brick')drawBrickGame();else if(kind==='snow')drawSnowGame();else if(kind==='runner')drawRunnerGame();else drawSnakeGame();}
  function runArcadeGame(kind,now){
    var g=arcadeGames[kind];if(!g||!g.active)return;
    if(g.pausedAt!=null){g.lastFrame=now;g.frame=requestAnimationFrame(function(next){runArcadeGame(kind,next);});return;}
    if(g.startedAt&&gameBudgetElapsedMs(g)>=gameDurationMs(g)){finishGameTime(g);return;}
    var dt=simulateGameFrame(g,now,kind==='brick'?updateBrickGame:kind==='snow'?updateSnowGame:kind==='runner'?updateRunnerGame:extraArcade.definitions[kind]?function(dt){extraArcade.update(kind,dt);}:updateSnakeGame);
    drawArcadeGame(kind);g.hudIn-=dt;if(g.hudIn<=0){arcadeHud(kind);g.hudIn=.25;}
    if(g.active)g.frame=requestAnimationFrame(function(next){runArcadeGame(kind,next);});
  }
  ['brick','snake','snow','runner','doodle','tiles','maze','asteroid','golf','grab','pinball','merge','harbor'].forEach(function(kind){
    el('choose'+ARCADE_LABELS[kind]+'Btn').addEventListener('click',function(){startArcadeGame(kind,false);});
    el(kind+'HomeBtn').addEventListener('click',function(){leaveGame(kind,function(){exitGameFullscreen();stopArcadeGame(kind);renderHome();});});
    el(kind+'AgainBtn').addEventListener('click',function(){var demo=arcadeGames[kind]&&arcadeGames[kind].isDemo;exitGameFullscreen();stopArcadeGame(kind);if(demo)startArcadeGame(kind,true);else openRewardGameChoice();});
    ['contextmenu','selectstart','dragstart'].forEach(function(name){el(kind+'Wrap').addEventListener(name,function(e){e.preventDefault();});});
  });
  var brickPointer=null;
  el('brickWrap').addEventListener('pointerdown',function(e){
    e.preventDefault();var g=arcadeGames.brick;if(!g||!g.active||brickPointer!==null)return;
    brickPointer=e.pointerId;g.inputRect=null;
    if(el('brickWrap').setPointerCapture)el('brickWrap').setPointerCapture(e.pointerId);
    brickPaddleAt(e.clientX);beginArcadeAttempt('brick');
  });
  el('brickWrap').addEventListener('pointermove',function(e){if(brickPointer===e.pointerId||e.pointerType==='mouse'){e.preventDefault();brickPaddleAt(e.clientX);}});
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(name){el('brickWrap').addEventListener(name,function(e){if(e.pointerId===brickPointer)brickPointer=null;});});
  var snakeSwipe=null;
  el('snakeWrap').addEventListener('pointerdown',function(e){e.preventDefault();if(!snakeSwipe){snakeSwipe={x:e.clientX,y:e.clientY,id:e.pointerId};if(el('snakeWrap').setPointerCapture)el('snakeWrap').setPointerCapture(e.pointerId);beginArcadeAttempt('snake');}});
  el('snakeWrap').addEventListener('pointermove',function(e){
    if(!snakeSwipe||snakeSwipe.id!==e.pointerId)return;e.preventDefault();var dx=e.clientX-snakeSwipe.x,dy=e.clientY-snakeSwipe.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))<18)return;
    if(Math.abs(dx)>Math.abs(dy))turnSnake(dx>0?1:-1,0);else turnSnake(0,dy>0?1:-1);
    snakeSwipe.x=e.clientX;snakeSwipe.y=e.clientY;
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(name){el('snakeWrap').addEventListener(name,function(e){if(snakeSwipe&&snakeSwipe.id===e.pointerId)snakeSwipe=null;});});
  [['snakeUpBtn',0,-1],['snakeDownBtn',0,1],['snakeLeftBtn',-1,0],['snakeRightBtn',1,0]].forEach(function(spec){// Like the other pads: react on press. A click with a pointer was already handled; keyboard clicks have detail 0.
    el(spec[0]).addEventListener('pointerdown',function(e){e.preventDefault();turnSnake(spec[1],spec[2]);});
    el(spec[0]).addEventListener('click',function(e){if(!e||!e.detail)turnSnake(spec[1],spec[2]);});});
  document.addEventListener('keydown',function(e){if(gameControlKey(e))return;
    if(arcadeGames.snake&&arcadeGames.snake.active){var dirs={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};if(dirs[e.key]){e.preventDefault();if(!e.repeat)turnSnake(dirs[e.key][0],dirs[e.key][1]);}else if(e.key===' '&&!e.repeat){e.preventDefault();beginArcadeAttempt('snake');}}
    else if(arcadeGames.brick&&arcadeGames.brick.active){var g=arcadeGames.brick;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();g.paddle.x=Math.max(8,Math.min(472-g.paddle.w,g.paddle.x+(e.key==='ArrowLeft'?-24:24)));}else if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();beginArcadeAttempt('brick');}}
    if(e.key==='Escape')exitGameFullscreen();
  });
  // Original one-touch alpine runner, inspired by Alto's Adventure's snowboard mechanic.
  var snowDefaultTerrain={terrainSeed:1,terrainCache:{}};
  function snowTerrainHash(seed,index){var value=Math.imul((seed^Math.imul(index+1,374761393))>>>0,668265263);value=Math.imul(value^(value>>>13),1274126177);return ((value^(value>>>16))>>>0)/4294967296;}
  function snowTerrainProfile(g,zone){
    if(g.terrainCache[zone])return g.terrainCache[zone];
    var seed=g.terrainSeed,roll=function(i){return snowTerrainHash(seed,zone*19+i);};
    var types=[[195,410,250,350],[160,180,440,350],[380,420,190,170],[230,235,420,210],[410,190,170,390],[175,430,410,190]],type=Math.floor(roll(0)*types.length);
    var knots=[0,260+(roll(1)-.5)*70,490+(roll(2)-.5)*70,850+(roll(3)-.5)*90,1100+(roll(4)-.5)*70,1400];
    function boundary(i){return i===0?280:210+snowTerrainHash(seed,i*211)*160;}
    var heights=[boundary(zone)];types[type].forEach(function(y,i){heights.push(Math.max(140,Math.min(450,y+(roll(i+5)-.5)*50)));});heights.push(boundary(zone+1));
    return g.terrainCache[zone]={knots:knots,heights:heights,type:type};
  }
  function snowGround(x){
    if(x<500)return 266+24*Math.sin(x/220)+16*Math.sin(x/92);
    if(x<600){
      var t=(x-500)/100,y=266+24*Math.sin(500/220)+16*Math.sin(500/92),slope=24/220*Math.cos(500/220)+16/92*Math.cos(500/92);
      return (2*t*t*t-3*t*t+1)*y+(t*t*t-2*t*t+t)*slope*100+(-2*t*t*t+3*t*t)*280;
    }
    var g=arcadeGames.snow||snowDefaultTerrain,zone=Math.floor((x-600)/1400),local=(x-600)-zone*1400,profile=snowTerrainProfile(g,zone);
    for(var i=1;i<profile.knots.length;i++)if(local<=profile.knots[i]){var t=(local-profile.knots[i-1])/(profile.knots[i]-profile.knots[i-1]);return profile.heights[i-1]+(profile.heights[i]-profile.heights[i-1])*(1-Math.cos(t*Math.PI))/2;}
    return profile.heights[profile.heights.length-1];
  }
  function snowSlope(x){return Math.atan((snowGround(x+2)-snowGround(x-2))/4);}
  function snowGapAt(g,x){return g.gaps.some(function(gap){return x>gap.x&&x<gap.x+gap.w;});}
  function snowSpeedPercent(g){return Math.max(100,Math.min(200,Number(g.speedPercent)||100));}
  function snowBaseSpeed(){return 286;}
  function snowPhysicsScale(g){return 1+(snowSpeedPercent(g)-100)/200;}
  function decaySnowSpeed(g,dt){
    if(!g.running||g.pausedAt!=null)return;
    if(snowSpeedPercent(g)<=100){g.speedPercent=100;g.speedDecayElapsed=0;return;}
    g.speedDecayElapsed=(g.speedDecayElapsed||0)+dt;
    var seconds=Math.floor(g.speedDecayElapsed+1e-9);
    if(seconds){g.speedPercent=Math.max(100,snowSpeedPercent(g)-seconds);g.speedDecayElapsed=Math.max(0,g.speedDecayElapsed-seconds);}
  }
  function updateSnowCamera(g,dt){
    var height=snowViewHeight(),scale=height/360,p=g.player;
    // Keep right-edge lookahead, but give the rider's visible band priority.
    var ahead=snowSurface(g,g.distance+640),deepest=ahead;
    for(var sx=160;sx<640;sx+=16)deepest=Math.max(deepest,snowSurface(g,g.distance+sx));
    var top=p.y-12,feet=p.y+p.h;
    var lower=feet-height*(p.grounded||p.grinding ? .8 : .9),upper=top-height*.2;
    var terrainLower=deepest-height+48*scale;
    lower=Math.max(lower,Math.min(upper,terrainLower));
    var target=Math.max(lower,Math.min(upper,ahead-245*scale));
    g.cameraY+=(target-g.cameraY)*(1-Math.exp(-dt*8));
    // Apply visibility bounds after smoothing, including during jumps/resizes.
    g.cameraY=Math.max(lower,Math.min(upper,g.cameraY));
  }
  function snowSpeed(g){return snowBaseSpeed(g)*snowSpeedPercent(g)/100;}
  function snowRopeY(rope,x){var t=Math.max(0,Math.min(1,(x-rope.x)/rope.w));return rope.y0+(rope.y1-rope.y0)*t+16*Math.sin(t*Math.PI);}
  function initSnow(){
    var g=arcadeGames.snow;g.terrainSeed=Math.floor(Math.random()*4294967296)>>>0;g.terrainCache={};g.distance=0;g.coins=0;g.flips=0;g.combo=0;g.spawnIn=.8;g.wave=0;g.rocks=[];g.gaps=[];g.items=[];g.ropes=[];g.ramps=[];g.ice=[];g.houses=[];g.patternBag=[];g.lastPattern=null;g.nextFeatureX=0;g.safeLandingUntilX=0;
    g.effects=[];g.notice=null;g.held=false;g.graceUntil=0;g.speedPercent=100;g.speedDecayElapsed=0;g.lastTrickAt=-100;g.grindDistance=0;g.cameraY=snowGround(160)-245*snowViewHeight()/360;g.chaser=null;g.chaserFall=null;g.chasesEscaped=0;g.nextChaseAt=35;g.section='Bergstart';
    g.landingSmashUntil=0;
    g.player={y:snowGround(160)-28,h:28,vy:0,rotation:0,grounded:true,grinding:null};
  }
  function snowRecoveryPoint(g){
    var start=g.distance+160,clearAhead=Math.max(180,snowSpeed(g)*.75),lastHazard=Math.max.apply(null,[start,g.nextFeatureX].concat(g.gaps,g.rocks,g.ramps).map(function(o){return typeof o==='number'?o:o.x+o.w;}));
    for(var x=start;x<lastHazard+2800;x+=12){
      if(Math.abs(snowSlope(x))>.85)continue;
      if(g.gaps.some(function(o){return o.x<x+clearAhead&&o.x+o.w>x-28;}))continue;
      if(g.rocks.some(function(o){return o.x<x+clearAhead&&o.x+o.w>x-28;}))continue;
      if(g.ramps.some(function(o){return o.x<x+50&&o.x+o.w>x-28;}))continue;
      return x;
    }
    return lastHazard+2800;
  }
  function snowRecover(){
    var g=arcadeGames.snow,p=g.player,target=snowRecoveryPoint(g),screenY=p.y-g.cameraY;
    // Advance only to safe snow; preserve score, terrain, collectibles and progress.
    g.distance=target-160;g.effects=[];g.notice={text:'Sichere Weiterfahrt',until:g.elapsed+1.5};g.held=false;g.combo=0;p.vy=0;p.rotation=0;p.grounded=true;p.grinding=null;p.y=snowSurface(g,target)-p.h;
    g.cameraY=p.y-Math.max(60,Math.min(snowViewHeight()*.7,screenY));g.graceUntil=g.elapsed+1.5;g.landingSmashUntil=0;g.chaser=null;g.chaserFall=null;g.nextChaseAt=g.elapsed+30;
  }
  function snowPress(){if(arcadeGames.snow&&arcadeGames.snow.pausedAt!=null)return;var g=arcadeGames.snow;if(!g||!g.active)return;if(g.awaitingStart&&!beginArcadeAttempt('snow'))return;g.held=true;if(g.player.grounded){g.player.vy=-410*snowPhysicsScale(g);g.player.grounded=false;g.player.grinding=null;g.player.rotation=0;}}
  function snowRelease(){if(arcadeGames.snow)arcadeGames.snow.held=false;}
  function snowNextPattern(g){
    if(!g.patternBag.length){g.patternBag=['rocks','ravine','bunting','ramp','village','ice','doubleDrop'];for(var i=g.patternBag.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),tmp=g.patternBag[i];g.patternBag[i]=g.patternBag[j];g.patternBag[j]=tmp;}if(g.patternBag[0]===g.lastPattern){var tmp=g.patternBag[0];g.patternBag[0]=g.patternBag[1];g.patternBag[1]=tmp;}}
    g.lastPattern=g.patternBag.shift();return g.lastPattern;
  }
  function snowFeatureAnchor(g,start,pattern){
    var best=start,bestCost=Infinity,gapWidth=175+Math.min(5,Math.floor(g.elapsed/25))*10;
    for(var x=start;x<=start+(pattern==='ravine'?800:320);x+=20){
      var slope=Math.abs(snowSlope(x)),cost=slope+(x-start)/900;
      if(pattern==='ravine'){
        var launchY=snowGround(x-10)-24,farY=snowGround(x+15+gapWidth);
        // Leave ample headroom for a real 470 px/s ramp jump at base speed.
        if(farY<launchY-70||Math.abs(snowSlope(x-55))>.8)continue;
        cost=Math.abs(snowSlope(x-10))+(farY<launchY?.2:0)+(x-start)/1800;
      }else if(pattern==='ramp'||pattern==='doubleDrop')cost=Math.abs(snowSlope(x+55))+(x-start)/900;
      else if(pattern==='rocks'||pattern==='village'||pattern==='ice')cost+=Math.abs(snowGround(x+100)-snowGround(x))/70;
      if(cost<bestCost){bestCost=cost;best=x;}
    }
    return best;
  }
  function spawnSnowTerrain(){
    var g=arcadeGames.snow,x=Math.max(g.distance+Math.max(790,snowSpeed(g)*2.5),g.nextFeatureX),hard=Math.min(5,Math.floor(g.elapsed/25)),pattern=snowNextPattern(g),span=260;
    // Reserve landing/reaction space even after the launch feature scrolls away.
    if(pattern==='ravine')x=Math.max(x,(g.safeLandingUntilX||0)+55);
    x=snowFeatureAnchor(g,x,pattern);
    var names={rocks:'Felsengarten',ravine:'Schluchtsprung',bunting:'Girlanden',ramp:'Sprungschanze',village:'Bergdorf',ice:'Eispiste',doubleDrop:'Doppelabfahrt'};g.section=names[pattern];
    if(pattern==='rocks'){g.rocks.push({x:x,w:32,h:22},{x:x+220,w:40,h:27+hard});span=300;}
    else if(pattern==='ravine'){g.ramps.push({x:x-55,w:45,launch:470});g.gaps.push({x:x+15,w:175+hard*10});span=240;}
    else if(pattern==='ramp'||pattern==='doubleDrop'){g.ramps.push({x:x,w:55,launch:500});if(pattern==='doubleDrop'){g.ramps.push({x:x+500,w:55,launch:500});span=580;}else span=300;}
    else if(pattern==='ice'){g.ice.push({x:x,w:270});g.rocks.push({x:x+190,w:35,h:25});span=320;}
    if(pattern==='bunting'||pattern==='village'){
      // Entry is near the highest ground in this part of the upcoming slope.
      var entry=x;for(var at=x;at<x+260;at+=20)if(snowGround(at)<snowGround(entry))entry=at;
      var width=330+Math.random()*120,minGround=Infinity;for(var at=entry;at<entry+width;at+=20)minGround=Math.min(minGround,snowGround(at));
      var y0=Math.min(snowGround(entry)-58,minGround-45);g.ropes.push({x:entry,w:width,y0:y0,y1:y0+22});span=entry-x+width+60;
      if(snowGround(entry)-y0>115)g.ramps.push({x:entry-60,w:40,launch:560});
      if(pattern==='village')for(var i=0;i<3;i++)g.houses.push({x:entry+i*135,w:74,h:40+i%2*16});
    }
    for(var i=0;i<8;i++){var coinX=x-35+i*Math.max(38,span/8);g.items.push({x:coinX,y:snowGround(coinX)-48-Math.sin(i/7*Math.PI)*70});}
    // Three seconds at maximum speed: flight plus a grounded reaction window.
    // Apply after building this section so an intentional ramp/ravine pair stays intact.
    var landingRunway=snowBaseSpeed()*2*3;
    g.ramps.concat(g.ropes).forEach(function(feature){g.safeLandingUntilX=Math.max(g.safeLandingUntilX||0,feature.x+feature.w+landingRunway);});
    g.nextFeatureX=x+span+200;g.wave++;g.spawnIn=Math.max(1.6,(span+160)/snowSpeed(g));
  }
  function snowContactEffect(g,type,x,y,message){
    g.notice={text:message,until:g.elapsed+1.4};
    for(var i=0;i<(type==='rock'?12:8);i++)g.effects.push({x:x,y:y,vx:(Math.random()-.5)*150,vy:-40-Math.random()*110,life:.55,type:type});
  }
  function snowCompleteTrick(g,p,grindExit){
    var flips=Math.floor((Math.abs(p.rotation)+.25)/(Math.PI*2));
    if(flips||grindExit){g.flips+=flips;g.combo=g.elapsed-g.lastTrickAt<10?g.combo+1:1;g.lastTrickAt=g.elapsed;g.score+=(flips?100*flips:60)*Math.min(6,g.combo);
      if(flips){g.speedPercent=Math.min(200,snowSpeedPercent(g)+flips*20);g.speedDecayElapsed=0;}
    }
  }
  function updateSnowChaser(g,dt){
    if(g.pausedAt!=null)return;
    if(g.chaserFall){g.chaserFall.age+=dt;if(g.chaserFall.age>=1.2)g.chaserFall=null;}
    if(!g.chaser&&g.elapsed>=g.nextChaseAt)g.chaser={gap:180,startFlips:g.flips,speed:Math.min(snowSpeed(g)+16,snowBaseSpeed()*1.4),age:0};
    if(!g.chaser)return;
    var chaser=g.chaser,oldGap=chaser.gap;chaser.age=(chaser.age||0)+dt;
    chaser.gap=Math.max(0,chaser.gap+(snowSpeed(g)-chaser.speed)*dt);
    var x=g.distance+160-chaser.gap,y=snowGround(x);
    // The pursuer stays beneath an airborne rider; only actual contact counts.
    var pursuer=[{x:x-10,y:y-36},{x:x+10,y:y-36},{x:x+10,y:y-2},{x:x-10,y:y-2}];
    if(g.elapsed>=g.graceUntil&&snowPolygonsOverlap(snowRiderPolygon(g,g.distance+160),pursuer)){loseArcadeAttempt('snow','Verfolger berührt');return;}
    if(chaser.age+1e-9<20)return;
    // Only consider the part of this frame after the minimum pursuit time.
    var travel=snowSpeed(g)*dt-(chaser.gap-oldGap);
    var from=x-(dt?travel/dt:0)*Math.min(dt,Math.max(0,chaser.age-20));
    var ravine=null;
    g.gaps.forEach(function(gap){
      if(gap.x>=from&&gap.x<=x&&(!ravine||gap.x<ravine.x))ravine=gap;
    });
    if(ravine){
      var fallX=Math.max(from,ravine.x);
      g.chaserFall={x:fallX,y:snowGround(fallX),age:0};
      g.chasesEscaped++;g.score+=250;g.chaser=null;g.nextChaseAt=g.elapsed+30;
      g.notice={text:'Verfolger in die Schlucht gestürzt! +250',until:g.elapsed+2.4};
    }
  }

  function snowSurface(g,x){
    var y=snowGround(x);
    g.ramps.forEach(function(r){if(x>=r.x&&x<=r.x+r.w){var t=(x-r.x)/r.w;y=Math.min(y,snowGround(r.x)*(1-t)+(snowGround(r.x+r.w)-24)*t);}});
    return y;
  }
  function snowSurfaceSlope(g,x){return Math.atan((snowSurface(g,x+1)-snowSurface(g,x-1))/2);}
  function snowViewHeight(){return el('snowCanvas').viewHeight||360;}
  function resizeSnowCanvas(){
    if(!arcadeGames.snow)return;
    var canvas=el('snowCanvas'),bounds=el('snowWrap').getBoundingClientRect();
    if(!bounds.width||!bounds.height)return;
    var height=Math.max(360,Math.min(1400,Math.round(640*bounds.height/bounds.width)));
    canvas.renderBounds=null;var old=snowViewHeight();if(old!==height)arcadeGames.snow.cameraY-=(height-old)*245/360;canvas.viewHeight=height;updateSnowCamera(arcadeGames.snow,0);drawSnowGame();
  }
  function snowRopeSlope(rope,x){return Math.atan((snowRopeY(rope,x+1)-snowRopeY(rope,x-1))/2);}
  function snowLandingAngle(rotation,slope){
    function angle(value){return Math.abs(Math.atan2(Math.sin(value),Math.cos(value)));}
    // Upright landings remain forgiving; aligned boards can also land on steep slopes.
    return Math.min(angle(rotation),angle(rotation-slope));
  }
  function snowRockPolygon(rock){
    var y=snowGround(rock.x);
    return [{x:rock.x,y:y},{x:rock.x+rock.w*.3,y:y-rock.h},{x:rock.x+rock.w*.75,y:y-rock.h*.8},{x:rock.x+rock.w,y:y}];
  }
  function snowRockTop(rock,x){
    var points=snowRockPolygon(rock),at=Math.max(rock.x,Math.min(rock.x+rock.w,x));
    for(var i=1;i<points.length;i++)if(at<=points[i].x){var a=points[i-1],b=points[i];return a.y+(b.y-a.y)*(at-a.x)/(b.x-a.x);}
    return points[3].y;
  }
  function snowRockLanding(rock,oldX,x,oldFeet,feet){
    var contact=null;
    [-12,0,12].forEach(function(offset){
      var at=x+offset,was=oldX+offset;if(at<rock.x||at>rock.x+rock.w)return;
      var top=snowRockTop(rock,at),oldTop=snowRockTop(rock,was);
      if((was<rock.x||was>rock.x+rock.w)&&oldFeet>snowGround(rock.x)-rock.h)return;
      if(oldFeet<=oldTop+.01&&feet>=top&&(contact===null||top<contact))contact=top;
    });
    if(contact===null)return null;
    // Keep the entire board above the rock, including its sloped leading face.
    return Math.min(contact,snowRockTop(rock,x-14),snowRockTop(rock,x),snowRockTop(rock,x+14),x-14<=rock.x+rock.w*.3&&x+14>=rock.x+rock.w*.3?snowGround(rock.x)-rock.h:Infinity);
  }
  function snowRiderPolygon(g,x){
    var p=g.player,angle=p.grinding?snowRopeSlope(p.grinding,x):p.grounded?snowSurfaceSlope(g,x):p.rotation,c=Math.cos(angle),s=Math.sin(angle);
    // Slightly inset from the board and head so visual grazes are forgiving.
    return [[-14,-2],[14,-2],[5,-26],[-5,-26]].map(function(point){return {x:x+point[0]*c-point[1]*s,y:p.y+p.h+point[0]*s+point[1]*c};});
  }
  function snowPolygonsOverlap(a,b){
    return [a,b].every(function(poly){return poly.every(function(point,i){
      var next=poly[(i+1)%poly.length],nx=point.y-next.y,ny=next.x-point.x;
      var pa=a.map(function(v){return v.x*nx+v.y*ny;}),pb=b.map(function(v){return v.x*nx+v.y*ny;});
      return Math.min.apply(null,pa)<Math.max.apply(null,pb)&&Math.min.apply(null,pb)<Math.max.apply(null,pa);
    });});
  }
  function updateSnowGame(dt){
    var g=arcadeGames.snow;if(!g||!g.running)return;
    // Sweep in small steps so a frame cannot skip a rope, hill face or narrow rock.
    for(var remaining=dt;remaining>1e-8&&g.running;remaining-=1/180)stepSnowPhysics(Math.min(remaining,1/180));
  }
  function stepSnowPhysics(dt){
    var g=arcadeGames.snow;if(!g||!g.running)return;
    dt=activeGameStep(g,dt);if(!dt)return;
    decaySnowSpeed(g,dt);
    g.elapsed+=dt;g.effects.forEach(function(effect){effect.x+=effect.vx*dt;effect.y+=effect.vy*dt;effect.vy+=350*dt;effect.life-=dt;});g.effects=g.effects.filter(function(effect){return effect.life>0;});var p=g.player,speed=snowSpeed(g),oldX=g.distance+160,oldGround=snowSurface(g,oldX),oldFeet=p.y+p.h,wasAirborne=!p.grounded&&!p.grinding;
    g.distance+=speed*dt;g.score+=Math.floor(g.distance/10)-Math.floor((oldX-160)/10);g.spawnIn-=dt;if(g.spawnIn<=0)spawnSnowTerrain();
    var x=g.distance+160,ground=snowSurface(g,x),protectedNow=g.elapsed<g.graceUntil;
    if(g.elapsed-g.lastTrickAt>10)g.combo=0;
    if(p.grinding){
      if(x<=p.grinding.x+p.grinding.w){p.y=snowRopeY(p.grinding,x)-p.h;p.rotation=0;p.grounded=true;g.grindDistance+=speed*dt;g.score+=Math.floor(g.grindDistance/40)-Math.floor((g.grindDistance-speed*dt)/40);}
      else{snowCompleteTrick(g,p,true);p.grinding=null;p.grounded=false;p.vy=0;}
    }
    if(!p.grinding){
      if(p.grounded&&(!snowGapAt(g,x)||protectedNow)){p.y=ground-p.h;p.rotation=0;
        var ramp=g.ramps.find(function(r){return !r.used&&oldX<=r.x+r.w&&x>=r.x+r.w;});if(ramp){ramp.used=true;p.y=snowGround(ramp.x+ramp.w)-24-p.h;p.grounded=false;p.vy=-ramp.launch*snowPhysicsScale(g);}
        if(g.ice.some(function(ice){return x>=ice.x&&x<=ice.x+ice.w;})){g.speedPercent=Math.max(150,snowSpeedPercent(g));}
      }else{
        p.grounded=false;p.vy+=720*snowPhysicsScale(g)*dt;p.y+=p.vy*dt;if(g.held)p.rotation-=5*dt;
        else{var upright=Math.round(p.rotation/(Math.PI*2))*Math.PI*2;p.rotation+=(upright-p.rotation)*(1-Math.exp(-dt*10));if(Math.abs(upright-p.rotation)<.01)p.rotation=upright;}
        var landingAngle=snowLandingAngle(p.rotation,0),rope=g.ropes.find(function(r){return x>=r.x&&x<=r.x+r.w&&oldFeet<=snowRopeY(r,oldX)+.01&&p.y+p.h>=snowRopeY(r,x);});
        if(rope)landingAngle=snowLandingAngle(p.rotation,snowRopeSlope(rope,x));
        // A missed grind is a fall-through, not a crash. Keep the airborne
        // motion so the rider can finish the rotation before reaching snow.
        if(rope&&(landingAngle<=.65||protectedNow)){snowCompleteTrick(g,p,false);p.grinding=rope;p.grounded=true;p.y=snowRopeY(rope,x)-p.h;p.vy=0;p.rotation=0;}
        else if((!snowGapAt(g,x)||protectedNow)&&oldFeet<=oldGround+.01&&p.y+p.h>=ground){
          landingAngle=snowLandingAngle(p.rotation,snowSurfaceSlope(g,x));
          if(landingAngle>.75&&!protectedNow){loseArcadeAttempt('snow','Unsanfte Landung');return;}snowCompleteTrick(g,p,false);p.y=ground-p.h;p.vy=0;p.rotation=0;p.grounded=true;
        }
      }
    }
    // The far bank is solid terrain. A board reaching it below its lip hits
    // the cliff face; it must not travel underneath the snow silhouette.
    if(!protectedNow&&!p.grinding&&g.gaps.some(function(gap){
      var lip=gap.x+gap.w;return oldX+14<=lip&&x+14>=lip&&!snowGapAt(g,lip+.01)&&p.y+p.h>snowSurface(g,lip)+2;
    })){loseArcadeAttempt('snow','Pistenkante getroffen');return;}
    if(!protectedNow&&!p.grounded&&!p.grinding&&!snowGapAt(g,x)&&oldFeet>oldGround+.01&&p.y+p.h>ground+2){loseArcadeAttempt('snow','Piste getroffen');return;}
    if(wasAirborne&&(p.grounded||p.grinding))g.landingSmashUntil=g.elapsed+1;
    var boosted=snowSpeedPercent(g)>=150||g.elapsed<(g.landingSmashUntil||0);
    var rider=snowRiderPolygon(g,x);
    for(var rockIndex=g.rocks.length-1;rockIndex>=0;rockIndex--){
      var rock=g.rocks[rockIndex];
      if(rock.x+rock.w<g.distance-50){g.rocks.splice(rockIndex,1);continue;}
      if(rock.x>x+32||rock.x+rock.w<x-32)continue;
      var rockLanding=!boosted&&wasAirborne&&p.vy>0&&!p.grinding&&snowLandingAngle(p.rotation,0)<=.75?snowRockLanding(rock,oldX,x,oldFeet,p.y+p.h):null;
      if(rockLanding!==null){
        snowContactEffect(g,'snow',x,rockLanding,'Abgefedert');snowCompleteTrick(g,p,false);p.y=rockLanding-p.h;p.vy=-Math.max(130,Math.min(170,p.vy*.3))*snowPhysicsScale(g);p.rotation=0;p.grounded=false;wasAirborne=false;rider=snowRiderPolygon(g,x);continue;
      }
      if(!snowPolygonsOverlap(rider,snowRockPolygon(rock)))continue;
      if(boosted){snowContactEffect(g,'rock',rock.x+rock.w/2,snowGround(rock.x)-rock.h/2,'Stein zertrümmert · +30');g.score+=30;g.rocks.splice(rockIndex,1);}
      else if(!protectedNow){loseArcadeAttempt('snow','Stein getroffen');return;}
    }
    if(p.y>ground+200){loseArcadeAttempt('snow','Schlucht verfehlt');return;}
    g.items=g.items.filter(function(coin){if(Math.abs(coin.x-x)<24&&Math.abs(coin.y-(p.y+14))<25){g.coins++;g.score+=20;return false;}return coin.x>g.distance-30;});
    ['gaps','ropes','ramps','ice','houses'].forEach(function(key){var cutoff=g.distance-50;if(key==='gaps'&&g.chaser)cutoff=Math.min(cutoff,g.distance+160-g.chaser.gap-50);g[key]=g[key].filter(function(o){return o.x+o.w>cutoff;});});
    updateSnowCamera(g,dt);
    updateSnowChaser(g,dt);
  }
  function snowMountain(ctx,offset,height,color,scale){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,snowViewHeight());for(var x=-120;x<800;x+=80){var y=height-30*Math.sin((x+offset*scale)/145)-22*Math.cos((x+offset*scale)/76);ctx.lineTo(x,y);}ctx.lineTo(640,snowViewHeight());ctx.closePath();ctx.fill();}
  function drawSnowGame(){
    prepareGameCanvas(el('snowCanvas'),arcadeGames.snow.ctx,640,snowViewHeight());
    var g=arcadeGames.snow,ctx=g.ctx,p=g.player,phase=Math.floor(g.elapsed/45)%3,viewHeight=snowViewHeight(),horizon=viewHeight*.55;
    var halloween=nightHalloween(),xmas=currentGameSeason()==='christmas';
    var sky=ctx.createLinearGradient(0,0,0,viewHeight);sky.addColorStop(0,(halloween?['#171e38','#33243d','#101a30']:xmas?['#1b2a5a','#14204a','#0b1433']:['#bfdce2','#d4a7b2','#26394e'])[phase]);sky.addColorStop(1,(halloween?['#695573','#8b5968','#465574']:xmas?['#6d7fb8','#4b5c98','#2e4274']:['#eff4ec','#f8dcc0','#a5bdc5'])[phase]);ctx.fillStyle=sky;ctx.fillRect(0,0,640,viewHeight);
    if(xmas){for(var st=0;st<50;st++){ctx.globalAlpha=.35+.4*Math.sin(XM.time(g.elapsed)*2+st);ctx.fillStyle=st%6?'#e8efff':'#ffe2a0';ctx.fillRect((st*113+7)%640,(st*41+3)%(horizon*.8),st%8?1.4:2.4,st%8?1.4:2.4);}ctx.globalAlpha=1;XM.aurora(ctx,640,viewHeight,g.elapsed,{top:10,depth:Math.min(150,horizon*.42),alpha:.2,bands:2});
      ctx.globalAlpha=.1;XM.dot(ctx,500,66,40,'#fff4cf');ctx.globalAlpha=1;XM.dot(ctx,500,66,22,'#f8f0d2');XM.dot(ctx,493,60,3.5,'#e4dab8');XM.dot(ctx,507,73,2.5,'#e4dab8');}
    else drawSeasonSky(ctx,640,viewHeight,g.elapsed,false);
    if(!halloween&&!xmas){ctx.fillStyle=phase===2?'#fff2cb':'#fff8e2';ctx.beginPath();ctx.arc(500,66,24,0,Math.PI*2);ctx.fill();}
    snowMountain(ctx,g.distance,horizon-43,halloween?'#48455f':xmas?'#4a6496':'#91aebb',.12);snowMountain(ctx,g.distance,horizon+6,halloween?'#343c55':xmas?'#33497a':'#688c9b',.25);
    // Distant village and pines move slowly; the foreground is collision terrain.
    for(var i=0;i<8;i++){var treeX=((i*130-g.distance*.4)%800+800)%800-80,treeY=horizon+47;if(xmas){XM.fir(ctx,treeX,treeY,48,{color:i%2?'#1d4b55':'#22586a',snowColor:'#dfe8f8',lights:i%3===0,time:g.elapsed});continue;}ctx.fillStyle='#557c85';ctx.beginPath();ctx.moveTo(treeX,treeY-45);ctx.lineTo(treeX-15,treeY);ctx.lineTo(treeX+15,treeY);ctx.fill();}
    ctx.save();ctx.translate(0,-g.cameraY);ctx.fillStyle='#f5faf7';
    // Cut actual holes out of the snow silhouette. The sky and distant scenery
    // have already been drawn, so ravines reveal that background naturally.
    function snowSegment(left,right){
      if(right<=left)return;ctx.beginPath();ctx.moveTo(left,g.cameraY+viewHeight);
      for(var sx=left;sx<right;sx+=4)ctx.lineTo(sx,snowGround(g.distance+sx));
      ctx.lineTo(right,snowGround(g.distance+right));ctx.lineTo(right,g.cameraY+viewHeight);ctx.closePath();ctx.fill();
    }
    var edge=0;g.gaps.slice().sort(function(a,b){return a.x-b.x;}).forEach(function(gap){
      var left=Math.max(0,gap.x-g.distance),right=Math.min(640,gap.x+gap.w-g.distance);
      if(right<=0||left>=640)return;snowSegment(edge,left);edge=Math.max(edge,right);
    });snowSegment(edge,640);
    g.rocks.forEach(function(rock){var points=snowRockPolygon(rock);ctx.fillStyle='#607887';ctx.beginPath();points.forEach(function(point,i){if(i)ctx.lineTo(point.x-g.distance,point.y);else ctx.moveTo(point.x-g.distance,point.y);});ctx.closePath();ctx.fill();ctx.strokeStyle='#e6f0ef';ctx.lineWidth=xmas?5:3;ctx.beginPath();ctx.moveTo(points[1].x-g.distance,points[1].y);ctx.lineTo(points[2].x-g.distance,points[2].y);ctx.stroke();});
    g.ice.forEach(function(ice){ctx.strokeStyle='#82dbea';ctx.lineWidth=6;ctx.beginPath();for(var at=ice.x;at<=ice.x+ice.w;at+=12){var sx=at-g.distance,y=snowGround(at);if(at===ice.x)ctx.moveTo(sx,y);else ctx.lineTo(sx,y);}ctx.stroke();});
    g.ramps.forEach(function(r){var a=[r.x-g.distance,snowGround(r.x)],b=[r.x+r.w-g.distance,snowGround(r.x+r.w)-24],c=[r.x+r.w-g.distance,snowGround(r.x+r.w)];ctx.fillStyle='#c79469';ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.fill();
      if(xmas){ctx.save();ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();ctx.clip();ctx.fillStyle='#f6ede0';ctx.fillRect(a[0],b[1],r.w,c[1]-b[1]+30);ctx.strokeStyle='#d13b4a';ctx.lineWidth=6;ctx.beginPath();for(var k=a[0]-30;k<c[0]+30;k+=15){ctx.moveTo(k,c[1]+10);ctx.lineTo(k+30,b[1]-10);}ctx.stroke();ctx.restore();}});
    g.houses.forEach(function(h){var x=h.x-g.distance,y=snowGround(h.x);
      if(xmas){
        // Alpine hut: dark timber, a wreath on the door, lights under the eaves, smoke.
        ctx.fillStyle='#5c3a2a';ctx.fillRect(x,y-h.h,h.w,h.h);ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=1;for(var plank=y-h.h+6;plank<y;plank+=6){ctx.beginPath();ctx.moveTo(x,plank);ctx.lineTo(x+h.w,plank);ctx.stroke();}
        ctx.fillStyle='#ffcf6e';ctx.fillRect(x+8,y-h.h+10,11,11);ctx.fillRect(x+h.w-19,y-h.h+10,11,11);ctx.fillStyle='#3a2418';ctx.fillRect(x+h.w/2-6,y-16,12,16);
        ctx.strokeStyle='#2c6a4e';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x+h.w/2,y-9,4,0,Math.PI*2);ctx.stroke();XM.dot(ctx,x+h.w/2,y-5,1.5,'#d23c4b');
        ctx.fillStyle='#f7faf5';ctx.beginPath();ctx.moveTo(x-8,y-h.h+2);ctx.lineTo(x+h.w/2,y-h.h-28);ctx.lineTo(x+h.w+8,y-h.h+2);ctx.fill();
        XM.string(ctx,XM.sag(x-6,y-h.h+3,x+h.w+6,y-h.h+3,4,6),g.elapsed,{r:2.2,wire:'#2a1a12'});
        for(var puff=0;puff<3;puff++)XM.dot(ctx,x+h.w-12+Math.sin(XM.time(g.elapsed)*1.4+puff)*3,y-h.h-30-puff*10,4+puff*2,'rgba(230,236,250,.45)');
        ctx.fillStyle='#4b3427';ctx.fillRect(x+h.w-16,y-h.h-22,7,14);return;
      }
      ctx.fillStyle='#8a6978';ctx.fillRect(x,y-h.h,h.w,h.h);ctx.fillStyle='#f7faf5';ctx.beginPath();ctx.moveTo(x-6,y-h.h);ctx.lineTo(x+h.w/2,y-h.h-26);ctx.lineTo(x+h.w+6,y-h.h);ctx.fill();ctx.fillStyle='#f9de99';ctx.fillRect(x+15,y-h.h+12,12,14);});
    g.ropes.forEach(function(r){ctx.strokeStyle='#506e78';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(r.x-g.distance,snowGround(r.x));ctx.lineTo(r.x-g.distance,r.y0-12);ctx.moveTo(r.x+r.w-g.distance,snowGround(r.x+r.w));ctx.lineTo(r.x+r.w-g.distance,r.y1-12);ctx.stroke();ctx.beginPath();for(var at=r.x;at<=r.x+r.w;at+=10){var x=at-g.distance,y=snowRopeY(r,at);if(at===r.x)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
      if(xmas){var bulbs=[];for(var at=r.x+14;at<r.x+r.w;at+=20)bulbs.push([at-g.distance,snowRopeY(r,at)+2]);XM.string(ctx,bulbs,g.elapsed,{r:3.4,wire:'rgba(0,0,0,0)',glow:.35});return;}
      for(var at=r.x+15,n=0;at<r.x+r.w;at+=28,n++){var x=at-g.distance,y=snowRopeY(r,at);ctx.fillStyle=['#ef8b89','#ffd374','#83c6c0'][n%3];ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+17,y+1);ctx.lineTo(x+8,y+17);ctx.fill();}});
    if(g.chaser||g.chaserFall){
      var fall=g.chaserFall,chaseX=fall?fall.x-g.distance:160-g.chaser.gap;
      var chaseY=fall?fall.y+160*fall.age+500*fall.age*fall.age:snowGround(g.distance+chaseX);
      var reducedChase=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      ctx.save();ctx.translate(chaseX,chaseY);if(fall&&!reducedChase)ctx.rotate(fall.age*3);
      if(xmas){
        // The chaser is a snowman on a wooden sled with a red scarf and carrot nose.
        ctx.strokeStyle='#8a5a36';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-16,0);ctx.lineTo(16,0);ctx.quadraticCurveTo(22,0,22,-6);ctx.stroke();ctx.fillStyle='#b07a4a';ctx.fillRect(-14,-6,26,4);
        XM.dot(ctx,0,-15,10,'#fbfdff');XM.dot(ctx,0,-31,7.5,'#fbfdff');ctx.strokeStyle='#c9d6e6';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,-15,10,0,Math.PI*2);ctx.arc(0,-31,7.5,0,Math.PI*2);ctx.stroke();
        ctx.fillStyle='#d23c4b';ctx.fillRect(-7,-25,14,4);XM.poly(ctx,[[-6,-23],[-14,-17],[-11,-15],[-3,-22]],'#d23c4b');
        XM.poly(ctx,[[4,-32],[13,-30],[4,-29]],'#f08a2c');XM.dot(ctx,-2,-34,1.3,'#26344a');XM.dot(ctx,3,-34,1.3,'#26344a');ctx.fillStyle='#26344a';ctx.fillRect(-6,-40,12,3);ctx.fillRect(-4,-47,8,8);
      }else{
      ctx.strokeStyle='#8a493e';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-13,0);ctx.lineTo(16,0);ctx.moveTo(0,-4);ctx.lineTo(0,-23);ctx.lineTo(11,-12);ctx.stroke();ctx.fillStyle='#8a493e';ctx.beginPath();ctx.arc(0,-30,6,0,Math.PI*2);ctx.fill();}
      ctx.restore();
    }
    g.items.forEach(function(coin){if(xmas){XM.bauble(ctx,coin.x-g.distance,coin.y+1,6.5,'#f2b33d',{band:'#d23c4b'});return;}ctx.fillStyle='#ecc368';ctx.beginPath();ctx.arc(coin.x-g.distance,coin.y,6,0,Math.PI*2);ctx.fill();});
    g.effects.forEach(function(effect){ctx.globalAlpha=Math.max(0,effect.life/.55);ctx.fillStyle=effect.type==='rock'?'#607887':'#ffffff';ctx.beginPath();var ex=effect.x-g.distance;ctx.moveTo(ex-3,effect.y+2);ctx.lineTo(ex,effect.y-3);ctx.lineTo(ex+4,effect.y+1);ctx.closePath();ctx.fill();});ctx.globalAlpha=1;
    if(g.elapsed<g.graceUntil){ctx.strokeStyle='#65cddd';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(160,p.y+12,22,28,0,0,Math.PI*2);ctx.stroke();}
    ctx.save();ctx.translate(160,p.y+p.h);ctx.rotate(p.grinding?snowRopeSlope(p.grinding,g.distance+160):p.grounded?snowSurfaceSlope(g,g.distance+160):p.rotation);ctx.translate(0,-14);
    ctx.strokeStyle='#314b5c';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-16,14);ctx.lineTo(17,14);ctx.moveTo(-4,10);ctx.lineTo(0,-2);ctx.lineTo(5,5);ctx.stroke();ctx.fillStyle='#314b5c';ctx.beginPath();ctx.arc(1,-9,5,0,Math.PI*2);ctx.fill();if(xmas){XM.gift(ctx,-14,-6,9,10,'#d23c4b','#ffd27a',{bow:false});XM.hat(ctx,0,-13,7);}else{runnerPoly(ctx,[[-7,-13],[0,-26],[7,-13]],'#644776');ctx.fillStyle='#644776';ctx.fillRect(-9,-14,19,3);}
    if(snowSpeedPercent(g)>100){ctx.strokeStyle='#eead56';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-20,6);ctx.lineTo(-55,4);ctx.moveTo(-24,13);ctx.lineTo(-65,13);ctx.stroke();}
    ctx.strokeStyle='#ed826c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-2,-3);ctx.lineTo(-22,Math.sin(g.elapsed*12)*4);ctx.stroke();ctx.restore();ctx.restore();
    ctx.fillStyle='rgba(16,19,36,.58)';ctx.fillRect(0,0,640,32);
    ctx.fillStyle='#f2e8db';ctx.font='bold '+(tallFrame(el('snowCanvas'))?19:13)+'px sans-serif';ctx.textAlign='left';ctx.fillText('Münzen: '+g.coins+' · Saltos: '+g.flips,12,21);
    ctx.textAlign='center';ctx.fillText('Combo ×'+Math.max(1,g.combo),320,21);
    ctx.textAlign='right';ctx.fillText('Tempo: '+Math.round(snowSpeedPercent(g))+'% · '+Math.floor(g.distance/10)+' m',628,21);
    var hint='',hintColor='#f2e8db';
    if(g.chaser){hint='Verfolger! '+Math.max(0,Math.ceil(g.chaser.gap/10))+' m · Durchhalten!';hintColor='#ffb9a3';}
    else if(g.notice&&g.elapsed<g.notice.until)hint=g.notice.text;
    else if(snowSpeedPercent(g)>=150){hint='Steine zertrümmern!';hintColor='#ffd58b';}
    else if(g.elapsed<g.graceUntil)hint='Kurz geschützt';
    if(hint){
      var hintWidth=Math.min(616,ctx.measureText(hint).width+24);
      ctx.fillStyle='rgba(16,19,36,.58)';ctx.fillRect((640-hintWidth)/2,38,hintWidth,26);
      ctx.fillStyle=hintColor;ctx.textAlign='center';ctx.fillText(hint,320,56);
    }
  }
  el('snowWrap').addEventListener('pointerdown',function(e){e.preventDefault();if(el('snowWrap').setPointerCapture)el('snowWrap').setPointerCapture(e.pointerId);snowPress();});
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(name){el('snowWrap').addEventListener(name,snowRelease);});
  document.addEventListener('keydown',function(e){if(gameControlKey(e))return;if(arcadeGames.snow&&arcadeGames.snow.active&&(e.key===' '||e.key==='ArrowUp')){e.preventDefault();if(!e.repeat)snowPress();}});
  document.addEventListener('keyup',function(e){if(e.key===' '||e.key==='ArrowUp')snowRelease();});

  // Frog Punch has three timed rounds per reward instead of collision attempts.
  var frogGame=null,frogEntrySerial=0;
  function frogLeaderboard(){
    var list=el('frogLeaders');list.textContent='';
    var entries=state.reward.frogLeaderboard;
    for(var i=0;i<5;i++){
      var item=document.createElement('li'),rank=document.createElement('span'),score=document.createElement('strong');
      rank.className='frog-rank';rank.textContent=String(i+1);item.appendChild(rank);
      var entry=entries[i];
      if(entry){
        var date=new Date(entry.at),label=String(date.getDate()).padStart(2,'0')+'.'+String(date.getMonth()+1).padStart(2,'0');
        item.appendChild(document.createTextNode(label));score.textContent=String(entry.score);
        var current=!!(frogGame&&frogGame.leaderboardId===entry.id);item.classList.toggle('frog-current',current);
        item.setAttribute('aria-label','Platz '+(i+1)+': '+label+', '+entry.score+' Punkte'+(current?' – dein aktuelles Spiel':''));
        if(current)item.setAttribute('aria-current','true');
      }else{item.appendChild(document.createTextNode('–'));score.textContent='–';item.setAttribute('aria-label','Platz '+(i+1)+': noch kein Spiel');item.classList.add('is-empty');}
      item.appendChild(score);list.appendChild(item);
    }
  }
  function frogSaveResult(){
    var g=frogGame;if(!g||g.isDemo||g.completedRounds!==3||g.leaderboardId)return;
    var now=Date.now(),salt=window.crypto&&window.crypto.getRandomValues?Array.from(window.crypto.getRandomValues(new Uint32Array(2)),function(n){return n.toString(36);}).join('-'):Math.random().toString(36).slice(2);g.leaderboardId='frog-'+now+'-'+(++frogEntrySerial)+'-'+salt;
    state.reward.frogLeaderboard=FrogPunch.topFive([{id:g.leaderboardId,at:now,score:g.score}].concat(state.reward.frogLeaderboard));saveState();
  }
  function frogRecord(){
    if(frogGame&&!frogGame.isDemo&&frogGame.score>state.reward.bestFrogScore){state.reward.bestFrogScore=frogGame.score;saveState();}
  }
  function frogHud(){
    if(!frogGame)return;
    var g=frogGame,values={frogTime:formatGameTime((FrogPunch.duration-(g.elapsed||0))*1000),frogRounds:'Runde '+Math.max(1,g.round)+'/3',frogScore:'Punkte: '+g.score,frogBest:'Rekord: '+state.reward.bestFrogScore};
    Object.keys(values).forEach(function(id){if(el(id).textContent!==values[id])text(id,values[id]);});
  }
  function frogDraw(){
    var g=frogGame;if(!g)return;
    var season=currentGameSeason()||'normal';if(g.season!==season){g.season=season;el('frogWrap').setAttribute('data-season',season);}
    var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    g.nodes.forEach(function(n,i){
      var h=g.holes[i],up=h&&h.born!==null&&h.hitAt===null;
      var pose=h?FrogPunch.pose(g,h,reduced):0;
      n.pop.setAttribute('transform','translate(0 '+(82*(1-pose)).toFixed(2)+')');
      n.button.classList.toggle('frog-is-up',!!up);
      n.button.classList.toggle('frog-is-hit',!!(h&&h.hitAt!==null));
      var label='Froschloch '+(i+1)+(up?' – jetzt antippen':'');
      if(n.button.getAttribute('aria-label')!==label)n.button.setAttribute('aria-label',label);
    });
    frogHud();
  }
  function frogRoundEnded(){
    var g=frogGame,remaining=3-g.completedRounds,perfect=g.spawned>0&&g.missed===0&&g.roundScore===g.spawned;
    frogRecord();frogSaveResult();frogLeaderboard();frogDraw();
    text('frogOverlayTitle',remaining?'Noch '+remaining+(remaining===1?' Runde':' Runden'):'Spiel beendet');
    text('frogOverlayText',(perfect?'Alle Frösche erwischt! ':'')+g.roundScore+' von '+g.spawned+' Fröschen · Insgesamt '+g.score+' Punkte'+(remaining?'':' in drei Runden.'));
    el('frogStartBtn').hidden=!remaining;text('frogStartBtn','Nächste Runde starten');
    el('frogAgainBtn').hidden=false;el('frogOverlay').hidden=false;
    text('frogHint',perfect?'Perfekte Runde! Kein Frosch verpasst.':'Jeder Frosch zählt. Bereit für die nächste Teichpartie?');
    if(perfect&&!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches))launchConfetti(el('screen-frog'));
    if(!remaining){g.active=false;text('frogHint','Drei Runden gespielt · '+g.score+' Punkte');}
    (remaining?el('frogStartBtn'):el('frogAgainBtn')).focus();
  }
  function frogStep(now){
    var g=frogGame;if(!g)return;
    var dt=Math.max(0,(now-g.lastFrame)/1000);g.lastFrame=now;
    if(FrogPunch.advance(g,dt))frogRoundEnded();
  }
  function runFrogGame(now){
    if(!frogGame||!frogGame.active)return;
    frogStep(now);frogDraw();
    if(frogGame&&frogGame.active)frogGame.frame=requestAnimationFrame(runFrogGame);
  }
  function tapFrog(index){
    if(!frogGame||!frogGame.running||frogGame.pausedAt!==null)return;
    frogStep(performance.now());
    if(FrogPunch.hit(frogGame,index)){frogDraw();}
  }
  function buildFrogField(){
    var field=el('frogField');field.textContent='';frogGame.nodes=[];
    for(var i=0;i<FrogPunch.count;i++)(function(index){
      var button=document.createElement('button');button.type='button';button.className='frog-hole';
      button.setAttribute('aria-label','Froschloch '+(index+1));
      // Static local SVG only. Clip the rising frog inside its hole's front rim.
      button.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><ellipse cx="50" cy="81" rx="45" ry="16" fill="#456746" opacity=".2"/><ellipse class="frog-rim" cx="50" cy="75" rx="43" ry="18" fill="#b59c63"/><ellipse class="frog-hole-wall" cx="50" cy="73" rx="38" ry="14" fill="#263e32"/><ellipse class="frog-water" cx="50" cy="70" rx="31" ry="8" fill="#192e29"/><svg x="5" y="0" width="90" height="79" viewBox="0 0 100 88" overflow="hidden"><clipPath id="frogClip'+index+'"><rect x="-10" y="-30" width="120" height="118"/></clipPath><g clip-path="url(#frogClip'+index+')"><g class="frog-pop" transform="translate(0 82)"><use href="'+arcadeHost.ui.iconHref+'#frog" width="100" height="100"/><g class="frog-festive" display="none"><path d="M31 67Q50 78 69 67l-1 7Q50 84 32 74Z" fill="#c8323f"/><path d="M58 74l5 15 7-2-5-14Z" fill="#a52634"/><path d="M58 74l5 15 7-2-5-14Z" fill="none" stroke="#fff6e3" stroke-width="1.5" stroke-dasharray="2 3"/><path d="M37 28Q38 15 50 13Q62 15 63 28Z" fill="#2f8a5f"/><path d="M40 21h20" stroke="#fff6e3" stroke-width="2" stroke-dasharray="3 2"/><rect x="35" y="24" width="30" height="7" rx="3.5" fill="#fff6e3"/><circle cx="50" cy="12.5" r="5" fill="#d23c4b"/></g></g></g></svg><path class="frog-rim-front" d="M7 75Q10 92 50 93Q90 92 93 75Q88 85 50 85Q12 85 7 75" fill="#c5ae72"/><path class="frog-grass" d="M12 83Q50 99 88 83" fill="none" stroke="#80a45c" stroke-width="4" stroke-linecap="round"/></svg><span class="frog-point" aria-hidden="true">+1</span>';
      button.addEventListener('pointerdown',function(e){e.preventDefault();tapFrog(index);});
      button.addEventListener('click',function(){tapFrog(index);});
      field.appendChild(button);frogGame.nodes.push({button:button,pop:button.querySelector('.frog-pop')});
    })(i);
  }
  function stopFrogGame(){
    if(!frogGame)return;frogRecord();frogGame.active=false;frogGame.running=false;
    if(frogGame.frame)cancelAnimationFrame(frogGame.frame);frogGame=null;clearConfetti();
  }
  function startFrogGame(demo){
    if(demo!==true&&state.reward.availablePlays<1)return;
    stopFrogGame();frogGame=FrogPunch.create();frogGame.isDemo=demo===true;frogGame.lastFrame=performance.now();buildFrogField();
    el('frogOverlay').hidden=false;el('frogStartBtn').hidden=false;el('frogAgainBtn').hidden=true;
    text('frogOverlayTitle','Bereit für Frog Punch?');text('frogOverlayText','Einzelne Frösche bleiben 750 ms, zwei gleichzeitig bleiben je 1 Sekunde. Tippe sie rechtzeitig an! Ein Spiel gibt dir drei Runden à 40 Sekunden.');text('frogStartBtn','Erste Runde starten');
    text('frogHint','Einzelne: 750 ms · Paare: 1 s · ein Punkt pro Frosch');showScreen(el('screen-frog'));frogLeaderboard();frogDraw();el('frogStartBtn').focus();
    frogGame.frame=requestAnimationFrame(runFrogGame);
  }
  el('chooseFrogBtn').addEventListener('click',function(){startFrogGame(false);});
  el('frogStartBtn').addEventListener('click',function(){
    var g=frogGame;if(!g||!g.active||g.running||g.pausedAt!==null)return;
    if(!g.isDemo&&!consumeRewardPlay(g))return;
    clearConfetti();FrogPunch.beginRound(g);g.lastFrame=performance.now();el('frogOverlay').hidden=true;
    text('frogHint','Tippe die Frösche an, sobald sie auftauchen!');frogDraw();g.nodes[0].button.focus();
  });
  el('frogHomeBtn').addEventListener('click',function(){leaveGame('frog',function(){exitGameFullscreen();stopFrogGame();renderHome();});});
  el('frogAgainBtn').addEventListener('click',function(){var demo=frogGame&&frogGame.isDemo;exitGameFullscreen();stopFrogGame();if(demo)startFrogGame(true);else openRewardGameChoice();});

  var chickenGame=null,chickenSerial=0;
  function stopChickenGame(){if(chickenGame){chickenGame.active=false;cancelAnimationFrame(chickenGame.frame);chickenGame=null;}}
  function chickenLeaders(){
    var list=el('chickenLeaders');list.textContent='';
    for(var i=0;i<5;i++){var entry=state.reward.chickenLeaderboard[i],li=document.createElement('li'),value=document.createElement('strong');
      if(entry){var d=new Date(entry.at);li.textContent=(i+1)+'. · '+String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0');value.textContent=String(entry.score);if(chickenGame&&entry.id===chickenGame.leaderboardId){li.classList.add('frog-current');li.setAttribute('aria-current','true');}}
      else{li.textContent=(i+1)+'. · –';value.textContent='–';li.classList.add('is-empty');}li.appendChild(value);list.appendChild(li);
    }
  }
  function chickenDraw(){
    var g=chickenGame;if(!g)return;var canvas=el('chickenCanvas'),rect=canvas.getBoundingClientRect();
    if(rect.width&&rect.height){var width=Math.max(360,Math.round(600*rect.width/rect.height));ChickenShooter.resize(g,width);var density=Math.min(3,window.devicePixelRatio||1,Math.sqrt(8000000/(g.width*600))),pixelWidth=Math.floor(g.width*density),pixelHeight=Math.floor(600*density);if(canvas.width!==pixelWidth)canvas.width=pixelWidth;if(canvas.height!==pixelHeight)canvas.height=pixelHeight;g.minRadius=Math.max(22,22*600/rect.height,22*g.width/rect.width);}
    // Manual reload can change its label before the next simulation step.
    var time = el('chickenTime'), timeLabel = formatGameTime((90-g.elapsed)*1000);
    var score = el('chickenScore'), scoreLabel = 'Punkte: ' + g.score;
    var best = el('chickenBest'), bestLabel = 'Rekord: ' + state.reward.bestChickenScore;
    var reload = el('chickenReloadBtn'), reloadLabel = g.reloadUntil ? 'Lädt nach …' : 'Nachladen · ' + g.ammo + '/6';
    if (time.textContent !== timeLabel) time.textContent = timeLabel;
    if (score.textContent !== scoreLabel) score.textContent = scoreLabel;
    if (best.textContent !== bestLabel) best.textContent = bestLabel;
    if (reload.textContent !== reloadLabel) reload.textContent = reloadLabel;
    var ctx=canvas.getContext('2d');g.reduced=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);var paintKey=[g.elapsed,g.width,canvas.width,canvas.height,g.score,g.ammo,g.reloadUntil,g.effects.length,g.targets.length,g.visitors.length,g.keyboard,g.aimX,g.aimY,g.reduced].join(':');if(paintKey===g.paintKey)return;g.paintKey=paintKey;ctx.setTransform(canvas.width/g.width,0,0,canvas.height/600,0,0);ChickenShooter.draw(ctx,g,g.reduced);
    if(g.keyboard){ctx.strokeStyle='#233b50';ctx.lineWidth=3;ctx.beginPath();ctx.arc(g.aimX,g.aimY,15,0,7);ctx.moveTo(g.aimX-23,g.aimY);ctx.lineTo(g.aimX+23,g.aimY);ctx.moveTo(g.aimX,g.aimY-23);ctx.lineTo(g.aimX,g.aimY+23);ctx.stroke();}
  }
  function chickenStep(now){
    var g=chickenGame;if(!g)return;var dt=Math.max(0,(now-g.lastFrame)/1000);g.lastFrame=now;
    if(ChickenShooter.advance(g,dt)){
      if(!g.isDemo){var hadResult=state.reward.chickenLeaderboard.length>0||state.reward.bestChickenScore!==0,at=Date.now();g.leaderboardId='chicken-'+at+'-'+(++chickenSerial)+'-'+Math.random().toString(36).slice(2);state.reward.chickenLeaderboard=ChickenShooter.topFive([{id:g.leaderboardId,at:at,score:g.score}].concat(state.reward.chickenLeaderboard));state.reward.bestChickenScore=hadResult?Math.max(state.reward.bestChickenScore,g.score):g.score;saveState();}
      text('chickenTitle','Gack-tastisch!');text('chickenIntro',g.score+' Punkte gesammelt! Alle Hühner fliegen fröhlich weiter.');el('chickenStartBtn').hidden=true;el('chickenAgainBtn').hidden=false;el('chickenOverlay').hidden=false;chickenLeaders();el('chickenAgainBtn').focus();
    }
  }
  function runChickenGame(now){if(!chickenGame||!chickenGame.active)return;chickenStep(now);chickenDraw();chickenGame.frame=requestAnimationFrame(runChickenGame);}
  function startChickenGame(demo){
    if(!demo&&state.reward.availablePlays<1)return;stopChickenGame();chickenGame=ChickenShooter.create();chickenGame.isDemo=demo===true;chickenGame.lastFrame=performance.now();chickenGame.aimX=180;chickenGame.aimY=200;
    text('chickenTitle','Bereit für Chicken Shooter?');text('chickenIntro','Tippe die Hühner an: Konfetti und ein fröhliches Gack! Kleine und schnelle Hühner geben mehr Punkte. Jeder Fehlschuss kostet 100 Punkte. Sechs Schüsse, eine Sekunde nachladen. Du hast 90 Sekunden.');el('chickenOverlay').hidden=false;el('chickenStartBtn').hidden=false;el('chickenAgainBtn').hidden=true;showScreen(el('screen-chicken'));chickenLeaders();chickenDraw();el('chickenStartBtn').focus();chickenGame.frame=requestAnimationFrame(runChickenGame);
  }
  el('chooseChickenBtn').addEventListener('click',function(){startChickenGame(false);});
  el('chickenStartBtn').addEventListener('click',function(){var g=chickenGame;if(!g||g.running||g.elapsed||g.pausedAt!==null)return;if(!g.isDemo&&!consumeRewardPlay(g))return;g.running=true;g.lastFrame=performance.now();el('chickenOverlay').hidden=true;el('chickenCanvas').focus();});
  el('chickenHomeBtn').addEventListener('click',function(){leaveGame('chicken',function(){exitGameFullscreen();stopChickenGame();renderHome();});});
  el('chickenAgainBtn').addEventListener('click',function(){var demo=chickenGame&&chickenGame.isDemo;exitGameFullscreen();stopChickenGame();if(demo)startChickenGame(true);else openRewardGameChoice();});
  el('chickenReloadBtn').addEventListener('click',function(){chickenStep(performance.now());if(chickenGame)ChickenShooter.reload(chickenGame);chickenDraw();el('chickenCanvas').focus();});
  el('chickenCanvas').addEventListener('pointerdown',function(e){if(e.button!==0)return;var g=chickenGame;if(!g)return;chickenStep(performance.now());var r=this.getBoundingClientRect();g.keyboard=false;ChickenShooter.shoot(g,(e.clientX-r.left)*g.width/r.width,(e.clientY-r.top)*600/r.height);chickenDraw();});
  el('chickenCanvas').addEventListener('keydown',function(e){var g=chickenGame;if(!g||!g.running||g.pausedAt!==null)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','r','R'].indexOf(e.key)<0)return;e.preventDefault();chickenStep(performance.now());g.keyboard=true;if(e.key==='ArrowLeft')g.aimX-=18;if(e.key==='ArrowRight')g.aimX+=18;if(e.key==='ArrowUp')g.aimY-=18;if(e.key==='ArrowDown')g.aimY+=18;g.aimX=Math.max(0,Math.min(g.width,g.aimX));g.aimY=Math.max(0,Math.min(600,g.aimY));if(e.key===' '&&!e.repeat)ChickenShooter.shoot(g,g.aimX,g.aimY);if(e.key.toLowerCase()==='r')ChickenShooter.reload(g);chickenDraw();});

  // ---------- Tierische Leckerbude: three short attempts per credit, one prize a day ----------
  var kioskGame=null,kioskArt=null,kioskAvatar=null;
  function kioskToday(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function kioskWonToday(){return state.reward.kioskWonDay===kioskToday();}
  // The child's own avatar stands behind the counter.
  function kioskLoadAvatar(){
    kioskAvatar=null;if(!arcadeHost.look.avatar||typeof XMLSerializer==='undefined')return;
    var svg=arcadeHost.look.avatar(),image=new Image();svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('width','480');svg.setAttribute('height','640');
    image.onload=function(){kioskAvatar=image;};image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
  }
  function kioskSave(){
    var g=kioskGame;if(!g||g.isDemo||!g.best)return;
    if(g.best>state.reward.bestKioskScore){state.reward.bestKioskScore=g.best;saveState();}
    arcadeSaveResult('kiosk',g,g.best);
  }
  function stopKioskGame(){if(!kioskGame)return;kioskSave();kioskGame.active=false;kioskGame.running=false;if(kioskGame.frame)cancelAnimationFrame(kioskGame.frame);kioskGame=null;}
  function kioskHud(){
    var g=kioskGame;if(!g)return;
    var values={kioskTime:formatGameTime((g.rules.duration-g.elapsed)*1000),kioskAttempts:'Versuch: '+Math.max(1,g.attempt)+'/'+Kiosk.ATTEMPTS,kioskGuests:'Gäste: '+g.served+'/'+g.rules.goal,kioskScore:'Punkte: '+g.score};
    Object.keys(values).forEach(function(id){var node=el(id);if(node.textContent!==values[id])node.textContent=values[id];});
  }
  function kioskDraw(now){if(kioskGame&&kioskArt)kioskArt.draw(kioskGame,now/1000);}
  function kioskEvents(){
    var g=kioskGame;if(!g)return;
    g.events.splice(0).forEach(function(e){
      kioskArt.event(g,e);
      if(e.type==='serve'){if(e.complete)playCorrectSound();else playPinballSound('coin');}
      else if(e.type==='wrong'||e.type==='angry')playWrongSound();
      else if(e.type==='win')playFanfareSound();
      if(g.result&&!g.running&&!g.resultAt)g.resultAt=g.clock+.9; // let the last animation finish
    });
    kioskPay();
  }
  // Book prize and result at once: the player may leave before the end card appears.
  function kioskPay(){
    var g=kioskGame;if(!g.result||g.running||g.active||g.paid)return;g.paid=true;
    g.won=g.isDemo?0:Kiosk.prize(g,kioskWonToday());
    if(g.won){state.reward.kioskWonDay=kioskToday();arcadeHost.credits.win(state.reward.kioskWonDay,g.won);saveState();}
    kioskSave();
  }
  function kioskCard(title,message,mode){
    text('kioskOverlayTitle',title);text('kioskOverlayText',message);
    el('kioskLevels').hidden=mode!=='levels';el('kioskAgainBtn').hidden=mode!=='end';
    el('kioskOverlay').hidden=false;
  }
  function kioskResult(){
    var g=kioskGame;if(!g)return;g.resultAt=0;
    if(g.active){
      var left=Kiosk.ATTEMPTS-g.attempt;
      kioskCard(g.result==='flawed'?'Alle satt, aber nicht fehlerfrei':g.result==='lose'?'Zu viele Gäste gegangen':'Zeit um!',g.served+' von '+g.rules.goal+' Gästen bedient · '+g.score+' Punkte. Noch '+left+(left===1?' Versuch':' Versuche')+': Nimm dieselbe Stufe oder wechsle.','levels');
      el('kiosk'+g.level.charAt(0).toUpperCase()+g.level.slice(1)+'Btn').focus();return;
    }
    kioskPay();var won=g.won,note='';
    if(won){note=' Fehlerfrei! Du gewinnst '+won+' Spiele. Der nächste Gewinn wartet morgen.';}
    else if(g.result==='win'&&g.rules.prize)note=g.isDemo?' Fehlerfrei! Im Probespiel gibt es keinen Gewinn.':' Fehlerfrei! Deinen Gewinn für heute hast du schon.';
    arcadeLeaders('kiosk',g);
    kioskCard(g.result==='win'?'Alle satt!':'Feierabend!','Bestes Ergebnis: '+g.bestServed+(g.bestServed===1?' Gast · ':' Gäste · ')+g.best+' Punkte.'+note,'end');
    text('kioskAgainBtn',g.isDemo?'Nochmal spielen':'Zur Spielübersicht');
    if(g.result==='win'&&!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches))launchConfetti(el('screen-kiosk'));
    el('kioskAgainBtn').focus();
  }
  function kioskStep(now){
    var g=kioskGame;if(!g)return;var dt=Math.min(.25,Math.max(0,(now-g.lastFrame)/1000));g.lastFrame=now;
    if(g.pausedAt!==null)return;
    g.clock+=dt;Kiosk.advance(g,dt);kioskEvents();
    if(g.resultAt&&g.clock>=g.resultAt)kioskResult();
  }
  function runKioskGame(now){if(!kioskGame)return;kioskStep(now);if(!kioskGame)return;
    // A paused picture stands still: redraw rarely, only so that turning the phone stays correct.
    if(kioskGame.pausedAt===null||!(now-kioskGame.drawnAt<500)){kioskGame.drawnAt=now;kioskHud();kioskDraw(now);}
    kioskGame.frame=requestAnimationFrame(runKioskGame);}
  function kioskPrepare(level,demo){
    var frame=kioskGame&&kioskGame.frame;kioskGame=Kiosk.create(level);kioskGame.isDemo=demo;kioskGame.rewardConsumed=false;kioskGame.clock=0;kioskGame.resultAt=0;kioskGame.lastFrame=performance.now();kioskGame.frame=frame;
  }
  function startKioskGame(demo){
    if(demo!==true&&state.reward.availablePlays<1)return;
    stopKioskGame();kioskPrepare('easy',demo===true);kioskLoadAvatar();
    kioskArt=KioskArt.create(el('kioskCanvas'),{frame:el('kioskWrap'),avatar:function(){return kioskAvatar;},season:currentGameSeason,
      reduced:!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches),keys:!!(window.matchMedia&&window.matchMedia('(hover: hover)').matches)});
    ['easy','medium','hard'].forEach(function(level){var L=Kiosk.LEVELS[level];text('kiosk-'+level+'-goal',L.goal+' Gäste in '+L.duration+' Sekunden'+(L.flawless?' · ohne Fehler':''));});
    text('kioskPrize',kioskWonToday()?'Gewinn: morgen wieder':'Gewinn: '+Kiosk.LEVELS.hard.prize+' Spiele');
    kioskCard('Bereit für die Leckerbude?','Tippe an, was das Tier an der Theke bestellt. Die Gedankenblase verrät, was das nächste möchte. Du hast drei Versuche. Bei „Schwer“ wird es immer schneller, die Bestellungen verdecken sich, und am Anfang überlegen es sich manche Tiere noch anders!','levels');
    showScreen(el('screen-kiosk'));arcadeLeaders('kiosk',kioskGame);kioskHud();kioskDraw(performance.now());el('kioskEasyBtn').focus();
    kioskGame.frame=requestAnimationFrame(runKioskGame);
  }
  function kioskBegin(){
    var g=kioskGame;if(!g||!g.active||g.running||g.pausedAt!==null)return;
    if(!g.isDemo&&!consumeRewardPlay(g))return;
    clearConfetti();kioskArt.reset();if(!Kiosk.start(g))return;
    g.resultAt=0;g.lastFrame=performance.now();el('kioskOverlay').hidden=true;kioskHud();el('kioskWrap').focus();
  }
  function kioskServe(dish){var g=kioskGame;if(!g||!dish||!g.running||g.pausedAt!==null)return;kioskStep(performance.now());Kiosk.serve(g,dish);kioskEvents();}
  el('chooseKioskBtn').addEventListener('click',function(){startKioskGame(false);});
  ['Easy','Medium','Hard'].forEach(function(name){el('kiosk'+name+'Btn').addEventListener('click',function(){
    var g=kioskGame;if(!g||g.resultAt||g.pausedAt!==null)return;if(Kiosk.setLevel(g,name.toLowerCase()))kioskBegin();
  });});
  el('kioskHomeBtn').addEventListener('click',function(){leaveGame('kiosk',function(){exitGameFullscreen();stopKioskGame();renderHome();});});
  el('kioskAgainBtn').addEventListener('click',function(){
    var demo=kioskGame&&kioskGame.isDemo;exitGameFullscreen();stopKioskGame();clearConfetti();
    if(demo)startKioskGame(true);else if(state.reward.availablePlays>0)openRewardGameChoice();else renderHome();
  });
  // Several fingers may serve at once, so two children can play together.
  el('kioskWrap').addEventListener('pointerdown',function(e){if(e.button>0||!kioskGame||!kioskGame.running||!kioskArt)return;e.preventDefault();kioskServe(kioskArt.hit(e.clientX,e.clientY));});
  el('kioskWrap').addEventListener('keydown',function(e){if(e.repeat||!/^[1-9]$/.test(e.key)||!kioskGame||!kioskGame.running)return;e.preventDefault();kioskServe(Kiosk.DISHES[e.key-1]);});

  // Layout immersion works without native fullscreen on iPhone/iPad.
  var fullscreenScreen=null;
  function gameControlKey(e){return e.target&&e.target.closest&&e.target.closest('.game-immersive button');}
  function gameForScreen(screen){var kind=screen.id.replace('screen-','');return kind==='kiosk'?kioskGame:kind==='chicken'?chickenGame:kind==='frog'?frogGame:kind==='game'?rewardGame:kind==='flappy'?flappyGame:kind==='tower'?towerGame:kind==='gravity'?gravityGame:arcadeGames[kind];}
  function enterGameFullscreen(screen){
    fullscreenScreen=screen;screen.classList.add('game-immersive');document.body.classList.add('game-immersive-open');
    if(arcadeGames.brick)arcadeGames.brick.inputRect=null;
    resizeFixedCanvases();if(screen.id==='screen-snow')resizeSnowCanvas();if(screen.id==='screen-runner')resizeRunnerCanvas();if(extraArcade.definitions[screen.id.replace('screen-','')])resizeExtraCanvases();
  }
  function resumeGame(screen){
    var g=gameForScreen(screen);if(!g||g.pausedAt==null)return;
    g.pausedAt=null;g.lastFrame=performance.now();screen.classList.remove('is-paused');
    el(screen.id.replace('screen-','')+'PauseBtn').textContent='Ⅱ';el(screen.id.replace('screen-','')+'PauseBtn').setAttribute('aria-label','Spiel pausieren');
  }
  function pauseGame(screen){
    var g=gameForScreen(screen);if(!g||!g.active)return;
    if(g.pausedAt!=null){resumeGame(screen);return;}
    g.pausedAt=Date.now();if(g.drag)g.drag=null;if(g.touchTarget!==undefined)g.touchTarget=null;if(extraPointers)Object.keys(extraPointers).forEach(function(k){delete extraPointers[k];});if(g.held!==undefined)g.held=false;if(g.axis!==undefined){g.axis=0;g.pointerX=null;}if(g.keys)Object.keys(g.keys).forEach(function(k){g.keys[k]=false;});screen.classList.add('is-paused');
    var button=el(screen.id.replace('screen-','')+'PauseBtn');button.textContent='▶';button.setAttribute('aria-label','Spiel fortsetzen');
  }
  function exitGameFullscreen(){
    if(fullscreenScreen){resumeGame(fullscreenScreen);fullscreenScreen.classList.remove('game-immersive');fullscreenScreen.classList.remove('is-paused');var pauseButton=el(fullscreenScreen.id.replace('screen-','')+'PauseBtn');pauseButton.textContent='Ⅱ';pauseButton.setAttribute('aria-label','Spiel pausieren');fullscreenScreen=null;document.body.classList.remove('game-immersive-open');}
    if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(function(){});
    if(arcadeGames.brick)arcadeGames.brick.inputRect=null;
  }
  ['game','flappy','tower','gravity','brick','snake','snow','runner','doodle','tiles','maze','asteroid','golf','grab','pinball','merge','harbor','frog','chicken','kiosk'].forEach(function(kind){
    var screen=el('screen-'+kind),button=el(kind+'FullscreenBtn');
    button.setAttribute('aria-label','Browser-Vollbild umschalten');
    el(kind+'PauseBtn').addEventListener('click',function(){pauseGame(screen);});
    // iPhone Safari has no fullscreen API for pages; the game view already fills the screen there.
    button.hidden=!screen.requestFullscreen;
    // While paused, a tap anywhere on the field resumes. It must not reach the game itself.
    var field=el(kind+'Wrap');
    ['pointerdown','click'].forEach(function(name){screen.addEventListener(name,function(e){
      var g=gameForScreen(screen);if(!g||g.pausedAt==null||leaveDialog||gameTimeChoice||!field.contains(e.target))return;
      e.stopPropagation();e.preventDefault();
      if(name==='click')resumeGame(screen);
    },true);});
    button.addEventListener('click',function(){if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(function(){});else if(screen.requestFullscreen)screen.requestFullscreen().catch(function(){});});
  });
  document.addEventListener('fullscreenchange',function(){if(arcadeGames.brick)arcadeGames.brick.inputRect=null;requestAnimationFrame(function(){resizeExtraCanvases();resizeFixedCanvases();resizeSnowCanvas();resizeRunnerCanvas();});});

  // Turning the device changes the field: pause until the player is ready again.
  window.addEventListener('orientationchange',function(){var g=fullscreenScreen&&gameForScreen(fullscreenScreen);if(g&&g.running&&g.pausedAt==null)pauseGame(fullscreenScreen);});
  // Switching apps, locking the phone or a call: the game waits instead of running on.
  document.addEventListener('visibilitychange',function(){if(!document.hidden)return;savePendingResult();var g=fullscreenScreen&&gameForScreen(fullscreenScreen);if(g&&g.running&&g.pausedAt==null)pauseGame(fullscreenScreen);});

  function timedGameKind(g){return g===rewardGame?'game':g===flappyGame?'flappy':g===towerGame?'tower':g===gravityGame?'gravity':g.kind;}
  function clearGameTimeChoice(){
    var choice=gameTimeChoice;gameTimeChoice=null;
    if(choice)choice.game.waitingForTimeChoice=false;
    closeModal(el('gameTimeOverlay'));return choice;
  }
  function canExtendGame(g){return arcadeHost.policy.timeExtension&&!g.isDemo&&g.rewardConsumed&&state.reward.availablePlays>0&&g.attempts<(g.maxAttempts||GAME_MAX_ATTEMPTS);}
  function offerGameTimeChoice(g,wasRunning){
    if(!canExtendGame(g))return;
    var kind=timedGameKind(g),screen=el('screen-'+kind);g.running=false;g.waitingForTimeChoice=true;
    gameTimeChoice={game:g,kind:kind,screen:screen,wasRunning:wasRunning,profileId:arcadeHost.profile.id()};
    if(g.touchTarget!==undefined)g.touchTarget=null;if(g.held!==undefined)g.held=false;
    if(g.keys)Object.keys(g.keys).forEach(function(key){g.keys[key]=false;});pinPointers={};if(g.axis!==undefined){g.axis=0;g.pointerX=null;}
    if(extraPointers)Object.keys(extraPointers).forEach(function(key){delete extraPointers[key];});brickPointer=null;runnerPointer=null;snakeSwipe=null;
    text('gameTimeTitle','Zeit geschafft! Wie möchtest du weiterspielen?');
    var remaining=state.reward.availablePlays;
    text('gameTimeText','Du hast noch '+remaining+' '+(remaining===1?'Spielkontingent':'Spielkontingente')+'. Weiterspielen oder ein neuer Durchlauf kostet jeweils 1 Kontingent für weitere '+(GAME_DURATION_MS/60000)+' Minuten.');
    screen.appendChild(el('gameTimeOverlay'));openModal(el('gameTimeOverlay'));
    // The player was tapping a moment ago: ignore the buttons briefly and leave
    // no button focused that a Space press would trigger.
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    gameTimeChoice.readyAt=performance.now()+TIME_CHOICE_DELAY_MS;
    armTimeChoice(true);setTimeout(function(){armTimeChoice(false);},TIME_CHOICE_DELAY_MS);
  }
  var TIME_CHOICE_DELAY_MS=1000;
  function armTimeChoice(locked){['continueTimedGameBtn','restartTimedGameBtn','endTimedGameBtn'].forEach(function(id){el(id).disabled=locked;});}
  function timeChoiceReady(){return !!gameTimeChoice&&performance.now()>=gameTimeChoice.readyAt;}
  function continueTimedGame(){
    var choice=gameTimeChoice;if(!timeChoiceReady()||choice.profileId!==arcadeHost.profile.id()||state.reward.availablePlays<1)return;
    var g=choice.game;g.rewardConsumed=false;
    if(!consumeRewardPlay(g))return;
    dropPendingResult(choice);
    clearGameTimeChoice();g.timeBudgetStartMs=gameElapsedMs(g)-(g.bonusMs||0);g.timeExpired=false;if(extraArcade.definitions[choice.kind]&&extraArcade.definitions[choice.kind].extend)extraArcade.definitions[choice.kind].extend(g,GAME_DURATION_MS/1000);g.resultPending=false;g.active=true;
    g.running=choice.wasRunning;g.lastFrame=performance.now();if(g.pausedAt!=null)resumeGame(choice.screen);
    if(g.running)el(choice.kind+'Overlay').hidden=true;
    el(choice.kind+'AgainBtn').style.display='none';
    if(choice.kind==='game'){updateGameHud();if(rewardGameFrame)cancelAnimationFrame(rewardGameFrame);rewardGameFrame=requestAnimationFrame(runRewardGame);}
    else if(choice.kind==='flappy'){updateFlappyHud();if(flappyGameFrame)cancelAnimationFrame(flappyGameFrame);flappyGameFrame=requestAnimationFrame(runFlappyGame);}
    else if(choice.kind==='tower'){updateTowerHud();if(towerGameFrame)cancelAnimationFrame(towerGameFrame);towerGameFrame=requestAnimationFrame(runTowerGame);}
    else if(choice.kind==='gravity'){updateGravityHud();if(gravityFrame)cancelAnimationFrame(gravityFrame);gravityFrame=requestAnimationFrame(runGravityGame);}
    else {arcadeHud(choice.kind);if(g.frame)cancelAnimationFrame(g.frame);g.frame=requestAnimationFrame(function(now){runArcadeGame(choice.kind,now);});}
    if(!g.running){el(choice.kind+'OverlayTitle').textContent='Bereit zum Weiterspielen?';el(choice.kind+'OverlayText').textContent='Dein Spielstand bleibt erhalten. Tippe, wenn du bereit bist!';g.awaitingStart=true;}
  }
  function restartTimedGame(){
    var choice=gameTimeChoice;if(!timeChoiceReady()||choice.profileId!==arcadeHost.profile.id()||state.reward.availablePlays<1)return;
    clearGameTimeChoice();var kind=choice.kind;
    if(kind==='game'){stopRewardGame();startRewardGame();}
    else if(kind==='flappy'){stopFlappyGame();startFlappyGame(false);}
    else if(kind==='tower'){stopTowerGame();startTowerGame(false);}
    else if(kind==='gravity'){stopGravityGame();startGravityGame(false);}
    else {stopArcadeGame(kind);startArcadeGame(kind,false);}
    // Like every new run, the next credit is charged on the first game action.
  }
  // Closing the app while the time question is open must not lose the result. If the
  // player comes back and plays on, the early entry makes room for the final one.
  var PENDING_SCORES={game:rewardGameScore,flappy:flappyGameScore,tower:towerGameScore,gravity:gravityScore};
  function pendingKind(choice){return choice.kind==='game'?'dino':choice.kind;}
  function savePendingResult(){
    var choice=gameTimeChoice,g=choice&&choice.game;if(!g||!g.resultPending||choice.profileId!==arcadeHost.profile.id())return;
    arcadeSaveResult(pendingKind(choice),g,PENDING_SCORES[choice.kind]?PENDING_SCORES[choice.kind]():undefined);
  }
  function dropPendingResult(choice){
    var g=choice.game,key=arcadeLeaderKey(pendingKind(choice));if(!g.leaderboardId)return;
    state.reward[key]=(state.reward[key]||[]).filter(function(e){return e.id!==g.leaderboardId;});g.leaderboardId=null;saveState();
  }
  window.addEventListener('pagehide',savePendingResult);
  function endGameTimeChoice(){var choice=clearGameTimeChoice();if(choice){forceLeave=true;try{el(choice.kind+'HomeBtn').click();}finally{forceLeave=false;}}}
  // Leaving a started, paid run with the back arrow asks first; the credit is already spent.
  var leaveDialog=null,forceLeave=false;
  function leaveNeedsConfirm(kind){var g=gameForScreen(el('screen-'+kind));return !!g&&g.active===true&&!g.isDemo&&!!g.rewardConsumed;}
  function closeLeave(resume){
    var d=leaveDialog;if(!d)return;leaveDialog=null;
    d.node.remove();
    if(resume&&d.pausedHere)resumeGame(d.screen);
    if(resume&&d.opener&&d.opener.focus)d.opener.focus();
  }
  function leaveGame(kind,exit){
    if(forceLeave||!leaveNeedsConfirm(kind)){closeLeave(false);exit();return;}
    if(leaveDialog)return;
    var screen=el('screen-'+kind),g=gameForScreen(screen),pausedHere=g.pausedAt==null;
    if(pausedHere)pauseGame(screen);
    var node=document.createElement('div');node.className='game-leave-overlay';node.setAttribute('role','presentation');
    var box=document.createElement('div');box.className='modal game-time-dialog';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','gameLeaveTitle');box.setAttribute('aria-describedby','gameLeaveText');
    var title=document.createElement('h2');title.id='gameLeaveTitle';title.textContent='Spiel beenden?';
    var note=document.createElement('p');note.id='gameLeaveText';note.textContent='Das Spielkontingent ist schon benutzt. Wenn du jetzt gehst, ist diese Runde vorbei.';
    var stay=document.createElement('button');stay.type='button';stay.className='primary-btn';stay.id='gameLeaveStayBtn';stay.textContent='Weiterspielen';
    var leave=document.createElement('button');leave.type='button';leave.className='secondary-btn';leave.id='gameLeaveEndBtn';leave.textContent='Beenden';
    box.appendChild(title);box.appendChild(note);box.appendChild(stay);box.appendChild(leave);node.appendChild(box);
    function onKey(e){
      if(e.key==='Escape'){e.preventDefault();closeLeave(true);}
      else if(e.key==='Tab'){e.preventDefault();(document.activeElement===stay?leave:stay).focus();}
      e.stopPropagation();
    }
    leaveDialog={node:node,screen:screen,pausedHere:pausedHere,onKey:onKey,opener:document.activeElement};
    node.addEventListener('keydown',onKey);
    stay.addEventListener('click',function(){closeLeave(true);});
    leave.addEventListener('click',function(){closeLeave(false);exit();});
    screen.appendChild(node);stay.focus();
  }
  // Only apps with a time extension have the dialog.
  if(arcadeHost.policy.timeExtension){
    el('continueTimedGameBtn').addEventListener('click',continueTimedGame);
    el('restartTimedGameBtn').addEventListener('click',restartTimedGame);
    el('endTimedGameBtn').addEventListener('click',function(){if(timeChoiceReady())endGameTimeChoice();});
  }

  el('chooseDinoBtn').addEventListener('click',startRewardGame);
  el('chooseFlappyBtn').addEventListener('click',startFlappyGame);
  el('chooseTowerBtn').addEventListener('click',startTowerGame);

  // ---------- Interface for the app ----------
  function beforeScreen(screen){
    if(screen===el('screen-game-choice'))renderGameBadges();
    closeLeave(false);
    if(frogGame&&screen!==el('screen-frog'))stopFrogGame();
    if(chickenGame&&screen!==el('screen-chicken'))stopChickenGame();
    if(kioskGame&&screen!==el('screen-kiosk'))stopKioskGame();
    if(gameTimeChoice&&screen!==gameTimeChoice.screen)clearGameTimeChoice();
    if(fullscreenScreen&&fullscreenScreen!==screen)exitGameFullscreen();
  }
  // True while a game is running and not paused.
  function isPlaying(){var g=fullscreenScreen&&gameForScreen(fullscreenScreen);return !!g&&g.pausedAt==null;}
  function resize(){
    resizeFixedCanvases();resizeSnowCanvas();resizeRunnerCanvas();resizeExtraCanvases();
    if(arcadeGames.brick)arcadeGames.brick.inputRect=null;
  }
  function startDemo(kind){
    if(kind==='kiosk')startKioskGame(true);else if(kind==='chicken')startChickenGame(true);else if(kind==='frog')startFrogGame(true);
    else if(kind==='flappy')startFlappyGame(true);else if(kind==='gravity')startGravityGame(true);
    else if(kind==='brick'||kind==='snake'||kind==='snow'||kind==='runner'||extraArcade.definitions[kind])startArcadeGame(kind,true);
    else startTowerGame(true);
  }
  /*TEST-HOOK*/
  return {beforeScreen:beforeScreen,enterFullscreen:enterGameFullscreen,isFullscreen:function(){return !!fullscreenScreen;},isPlaying:isPlaying,
    hasTimeChoice:function(){return !!gameTimeChoice;},endTimeChoice:endGameTimeChoice,startDemo:startDemo,resize:resize,
    resizeSnow:resizeSnowCanvas,resizeRunner:resizeRunnerCanvas,resizeExtra:resizeExtraCanvases,extraKinds:extraArcade.kinds};
  }
  // iPadOS offers "undo typing" when the tablet is shaken, also long after the typing, in the middle of a game,
  // and a web page can neither switch that off nor empty the undo history. So typed text never gets into it:
  // the edit is cancelled and written into the field by hand.
  function typeWithoutUndo(doc){
    var changed=new WeakSet();
    function send(input,event){input.dispatchEvent(event);}
    doc.addEventListener('beforeinput',function(e){
      var input=e.target,type=e.inputType||'';
      if(e.defaultPrevented||!e.cancelable||e.isComposing||!input||input.tagName!=='INPUT'||!/^(text|search)$/.test(input.type)||input.readOnly)return;
      var value=input.value,from=input.selectionStart,to=input.selectionEnd,add='';
      if(type==='insertText'||type==='insertReplacementText'||type==='insertFromPaste'){
        add=e.data||(e.dataTransfer&&e.dataTransfer.getData('text/plain'))||'';
        add=add.replace(/[\r\n]+/g,' ');
        if(input.maxLength>=0)add=add.slice(0,Math.max(0,input.maxLength-value.length+to-from));
      }else if(/^delete/.test(type)){
        if(from===to){
          var before=value.slice(0,from),after=value.slice(to);
          if(type==='deleteContentBackward')from-=(Array.from(before).pop()||'').length;
          else if(type==='deleteContentForward')to+=(Array.from(after)[0]||'').length;
          else if(type==='deleteWordBackward')from-=before.match(/\S*\s*$/)[0].length;
          else if(type==='deleteSoftLineBackward'||type==='deleteHardLineBackward')from=0;
          else return;
        }
      }else return;
      e.preventDefault();
      if(!add&&from===to)return;
      input.setRangeText(add,from,to,'end');changed.add(input);
      send(input,new InputEvent('input',{bubbles:true,inputType:type,data:add||null}));
    });
    // A value written by hand fires no "change" of its own.
    doc.addEventListener('focusout',function(e){
      if(!changed.has(e.target))return;
      changed.delete(e.target);send(e.target,new Event('change',{bubbles:true}));
    });
  }
  if(global.document&&global.document.addEventListener)typeWithoutUndo(global.document);
  global.ArcadeRuntime={create:create,typeWithoutUndo:typeWithoutUndo};
})(typeof window!=='undefined'?window:this);
