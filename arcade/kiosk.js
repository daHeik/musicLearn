/* Tierische Leckerbude, MIT: rules only, no drawing. The host owns pause, frames and credits. */
(function(global){
  'use strict';
  var DISHES=['donut','cake','burger','fries','ice','berry','choco','pizza','lime'];
  var NAMES={donut:'Erdbeer-Donut',cake:'Torte',burger:'Burger',fries:'Pommes',ice:'Eis',berry:'Beerenlimo',choco:'Schoko-Donut',pizza:'Pizza',lime:'Limettenlimo'};
  var SPECIES=['dog','bunny','bear','cat','frog','penguin','chick','fox','pig'];
  // The animals queue up and only the first one is served. The second one always
  // has its order in mind already. No dish is wanted twice at the same time.
  // flawless: the goal only counts without a wrong dish or a lost guest. prize: credits for reaching the goal.
  // memory: the order bubble closes after a moment. unsure: share of guests who change their mind at the last moment.
  // ramp: seconds until full difficulty; the time at the counter then is only rush, and nobody changes their mind.
  var LEVELS={
    easy:{title:'Leicht',duration:30,goal:12,dishes:6,maxOrder:2,patience:7,perDish:2,memory:0,unsure:0,prize:0},
    medium:{title:'Mittel',duration:30,goal:15,dishes:9,maxOrder:3,patience:4.5,perDish:1.5,memory:0,unsure:0,prize:0},
    hard:{title:'Schwer',duration:40,ramp:20,rush:1,goal:24,dishes:9,maxOrder:3,patience:2.2,perDish:1,memory:1,unsure:.3,flawless:true,prize:3}
  };
  var LIVES=3,ATTEMPTS=3,QUEUE=3,STEP=.35,LEAVE=.7,DOUBT=.8;
  function create(level,random){
    if(!LEVELS[level])throw new Error('unknown level '+level);
    var g={kind:'kiosk',level:level,rules:LEVELS[level],random:random||Math.random,running:false,active:true,pausedAt:null,attempt:0,best:0,bestServed:0,events:[],serial:0,lastSpecies:null};
    prepare(g);return g;
  }
  // One credit buys up to three short attempts. Each one starts fresh; the best score counts.
  function prepare(g){
    g.elapsed=0;g.score=0;g.served=0;g.lives=LIVES;g.combo=0;g.bestCombo=0;g.mistakes=0;g.result=null;g.line=[];g.leaving=[];
  }
  // Between two attempts the child may switch to another level.
  function setLevel(g,level){if(g.running||!g.active||!LEVELS[level])return false;g.level=level;g.rules=LEVELS[level];prepare(g);return true;}
  function start(g){
    if(g.running||!g.active)return false;if(g.result)prepare(g);g.attempt++;g.running=true;
    while(g.line.length<QUEUE)join(g);callNext(g);return true;
  }
  function emit(g,type,data){var e=data||{};e.type=type;g.events.push(e);}
  function pick(g,list){return list[Math.floor(g.random()*list.length)];}
  // Dishes that nobody in the line has in mind.
  function freeDishes(g){
    var taken=[];g.line.forEach(function(q){q.order.forEach(function(o){taken.push(o.dish);});});
    return DISHES.slice(0,g.rules.dishes).filter(function(d){return taken.indexOf(d)<0;});
  }
  function join(g){
    var here=g.line.map(function(q){return q.species;}),species=pick(g,SPECIES.filter(function(s){return here.indexOf(s)<0&&s!==g.lastSpecies;}));
    g.lastSpecies=species;
    g.line.push({id:++g.serial,species:species,look:Math.floor(g.random()*4),order:[],state:'queue',age:0,patience:1,left:1,hideIn:Infinity,bite:0,thinking:0,unsure:false,changed:0});
  }
  // 0 at the start, 1 at full difficulty. With a ramp only the clock counts.
  function progress(g){var L=g.rules;return Math.min(1,L.ramp?g.elapsed/L.ramp:Math.max(g.elapsed/L.duration,g.served/L.goal));}
  // Time at the counter, fixed when the guest steps up.
  function patience(g,q){var L=g.rules,p=progress(g),full=L.patience+L.perDish*q.order.length;return L.ramp?full+(L.rush-full)*p:full*(1-.15*p);}
  function think(g,q){
    if(q.order.length)return;
    var L=g.rules,menu=freeDishes(g);
    var most=Math.min(L.maxOrder,1+Math.floor(progress(g)*L.maxOrder+.5)),n=1+Math.floor(g.random()*most);
    while(q.order.length<n)q.order.push({dish:menu.splice(Math.floor(g.random()*menu.length),1)[0],done:false});
    q.hideIn=L.memory?L.memory+.5*n:Infinity;q.unsure=g.random()<L.unsure;q.thinking=0;
  }
  function changeMind(g,q){
    q.unsure=false;if(g.rules.ramp&&progress(g)>=1)return;q.changed=.9;
    var item=pick(g,q.order),free=freeDishes(g);if(!free.length)return;
    var old=item.dish;item.dish=pick(g,free);emit(g,'change',{id:q.id,from:old,to:item.dish});
  }
  // The first in line steps up to the counter; by then the decision is final.
  function callNext(g){
    var q=g.line[0];if(!q)return;think(g,q);
    // Without a thought bubble before there is nothing to change.
    if(q.unsure&&q.thinking>.25)changeMind(g,q);q.unsure=false;
    q.patience=q.left=patience(g,q);q.state='step';q.age=0;emit(g,'arrive',{id:q.id});
    if(g.line.length<QUEUE)join(g);
    if(g.line[1])think(g,g.line[1]);
  }
  function dismiss(g,state){var q=g.line.shift();q.state=state;q.age=0;g.leaving.push(q);}
  function finish(g,result){g.running=false;g.result=result;if(result==='win')g.score+=Math.round((g.rules.duration-g.elapsed)*50);
    g.best=Math.max(g.best,g.score);g.bestServed=Math.max(g.bestServed,g.served);g.active=result!=='win'&&g.attempt<ATTEMPTS;emit(g,result);}
  function advance(g,dt){
    if(!g.running||g.pausedAt!==null||!(dt>0)||!isFinite(dt))return;
    for(var left=dt;left>1e-9&&g.running;left-=1/60)step(g,Math.min(left,1/60));
  }
  function step(g,dt){
    g.elapsed=Math.min(g.rules.duration,g.elapsed+dt);
    g.line.concat(g.leaving).forEach(function(q){q.age+=dt;q.bite=Math.max(0,q.bite-dt);q.changed=Math.max(0,q.changed-dt);});
    g.leaving=g.leaving.filter(function(q){return q.age<LEAVE;});
    var q=g.line[0],next=g.line[1];
    if(q.state==='step'&&q.age>=STEP){q.state='wait';q.age=0;}
    if(q.state==='wait'){
      q.left-=dt;q.hideIn-=dt;
      if(q.left<=0){
        q.left=0;g.lives--;g.mistakes++;g.combo=0;dismiss(g,'angry');emit(g,'angry',{id:q.id});
        if(g.lives<=0)finish(g,'lose');else callNext(g);
        next=null;
      }
    }
    // The second guest shows its thought the whole time.
    if(g.running&&next){
      if(g.rules.ramp&&progress(g)>=1)next.unsure=false;
      next.thinking+=dt;if(next.unsure&&next.thinking>=DOUBT)changeMind(g,next);
    }
    if(g.running&&g.elapsed>=g.rules.duration)finish(g,'timeup');
  }
  function openItems(q){return q.order.filter(function(o){return !o.done;}).length;}
  function orderVisible(g,q){return q.state==='step'||q.state==='wait'&&(q.hideIn>0||q.left<q.patience*.3);}
  // Every tap goes to the guest at the counter.
  function serve(g,dish){
    if(!g.running||g.pausedAt!==null||DISHES.indexOf(dish)<0||DISHES.indexOf(dish)>=g.rules.dishes)return null;
    var q=g.line[0],item=q.order.filter(function(o){return !o.done&&o.dish===dish;})[0];
    if(!item){
      if(q.state!=='wait')return null; // a late tap for the guest before
      g.combo=0;g.mistakes++;q.left=Math.max(.4,q.left-1);q.hideIn=Math.max(q.hideIn,1.2);
      emit(g,'wrong',{dish:dish});return {ok:false};
    }
    item.done=true;q.bite=.3;g.combo++;g.bestCombo=Math.max(g.bestCombo,g.combo);
    var gain=100*multiplier(g),complete=!openItems(q);
    if(complete){gain+=Math.round(100*q.left/q.patience);g.served++;dismiss(g,'happy');}
    g.score+=gain;emit(g,'serve',{id:q.id,dish:dish,gain:gain,complete:complete});
    if(g.served>=g.rules.goal)finish(g,g.rules.flawless&&g.mistakes?'flawed':'win');
    else if(complete)callNext(g);
    return {ok:true,complete:complete};
  }
  function multiplier(g){return Math.min(4,1+Math.floor(g.combo/8));}
  // wonToday: the host remembers per child whether today's prize is already paid.
  function prize(g,wonToday){return g.result==='win'&&!wonToday?g.rules.prize:0;}
  var api={DISHES:DISHES,NAMES:NAMES,SPECIES:SPECIES,LEVELS:LEVELS,LIVES:LIVES,ATTEMPTS:ATTEMPTS,STEP:STEP,LEAVE:LEAVE,create:create,setLevel:setLevel,start:start,advance:advance,serve:serve,orderVisible:orderVisible,multiplier:multiplier,prize:prize};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.Kiosk=api;
})(typeof window!=='undefined'?window:this);
