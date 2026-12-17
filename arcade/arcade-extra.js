/* Original Canvas implementations. No assets, dependencies or network. */
(function(global){
  'use strict';
  var KINDS=['doodle','tiles','maze','asteroid','golf','grab','pinball','merge','harbor'];
  function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
  function delta(a,b,size){var d=a-b;return d>size/2?d-size:d<-size/2?d+size:d;}
  function mergeLine(values){
    var compact=values.filter(function(v){return v>0;}),line=[],score=0;
    for(var i=0;i<compact.length;i++){var v=compact[i];if(compact[i+1]===v){v*=2;score+=v;i++;}line.push(v);}
    while(line.length<4)line.push(0);return {line:line,score:score};
  }
  function slideBoard(board,action){
    var next=board.slice(),score=0,motions=[];
    for(var row=0;row<4;row++){
      var ids=[];for(var j=0;j<4;j++)ids.push(action==='left'?row*4+j:action==='right'?row*4+3-j:action==='up'?j*4+row:(3-j)*4+row);
      var values=ids.map(function(id){return board[id];}),merged=mergeLine(values);score+=merged.score;
      ids.forEach(function(id,j){next[id]=merged.line[j];});
      var target=0,previous=0,justMerged=false;
      ids.forEach(function(id){var value=board[id];if(!value)return;
        if(previous===value&&!justMerged){motions.push({from:id,to:ids[target-1],value:value});justMerged=true;previous=0;}
        else{motions.push({from:id,to:ids[target],value:value});target++;previous=value;justMerged=false;}
      });
    }
    return {board:next,score:score,motions:motions,changed:next.some(function(v,i){return v!==board[i];})};
  }
  function canMove(board){return board.some(function(v){return !v;})||['left','up'].some(function(a){return slideBoard(board,a).changed;});}

  // CHRISTMAS PAINT KIT, also used by runtime.js. Paint only: no Math.random, hitboxes,
  // timers or game state. Reduced motion freezes every animated decoration.
  var XC={night:'#10213f',dusk:'#2b3f73',pine:'#22705a',pineDark:'#164a3d',berry:'#d23c4b',berryDark:'#9e2537',gold:'#ffd27a',goldDark:'#d59a35',cream:'#fff6e3',ice:'#d7f0f7',snow:'#f7fbff',shade:'#c9dbea',ginger:'#b9733f',gingerDark:'#8a4f2a',icing:'#fffaf0'};
  var XLIGHTS=['#ff5d6c','#ffd45c','#5fe0a8','#6cc4ff','#ff9a4d','#e98bff'];
  function xmReduced(){return typeof window!=='undefined'&&!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);}
  function xmTime(t){return xmReduced()?0:t||0;}
  function xmHash(n){var x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);}
  function xmPoly(c,points,color){c.fillStyle=color;c.beginPath();points.forEach(function(p,i){if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);});c.closePath();c.fill();}
  function xmDot(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,Math.max(0,r),0,Math.PI*2);c.fill();}
  function xmStar(c,x,y,r,color,inner,points){points=points||5;c.fillStyle=color;c.beginPath();for(var i=0;i<points*2;i++){var a=-Math.PI/2+i*Math.PI/points,d=i%2?r*(inner||.45):r;if(i)c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);else c.moveTo(x+Math.cos(a)*d,y+Math.sin(a)*d);}c.closePath();c.fill();}
  // A six-armed ice crystal with little side twigs.
  function xmFlake(c,x,y,r,color,width){
    c.save();c.strokeStyle=color;c.lineWidth=width||1;c.lineCap='round';c.beginPath();
    for(var i=0;i<6;i++){var a=i*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a);c.moveTo(x,y);c.lineTo(x+dx*r,y+dy*r);
      var bx=x+dx*r*.55,by=y+dy*r*.55;c.moveTo(bx,by);c.lineTo(bx+Math.cos(a+.7)*r*.3,by+Math.sin(a+.7)*r*.3);c.moveTo(bx,by);c.lineTo(bx+Math.cos(a-.7)*r*.3,by+Math.sin(a-.7)*r*.3);}
    c.stroke();c.restore();
  }
  // Soft falling snow in three depths. Deterministic: position = f(index, time).
  function xmSnow(c,w,h,time,count,o){
    o=o||{};time=xmTime(time);var speed=o.speed||24,size=o.size||1,seed=o.seed||0;
    c.save();c.fillStyle=o.color||'#ffffff';
    for(var i=0;i<count;i++){
      var depth=.4+xmHash(i+seed)*.8,y=((xmHash(i*3.1+seed)*(h+20)+time*speed*depth)%(h+20))-10;
      var x=((xmHash(i*7.7+seed)*w+Math.sin(time*.7+i)*9*depth+(o.wind||0)*time*depth)%w+w)%w;
      c.globalAlpha=(o.alpha||.85)*(.4+depth*.5);c.beginPath();c.arc(x,y,(.8+depth*1.7)*size,0,Math.PI*2);c.fill();
    }
    c.restore();
  }
  // Points along a hanging wire, for xmLights.
  function xmSag(x0,y0,x1,y1,sag,n){var p=[];for(var i=0;i<=n;i++){var t=i/n;p.push([x0+(x1-x0)*t,y0+(y1-y0)*t+Math.sin(Math.PI*t)*sag]);}return p;}
  // A fairy-light string: dark wire, little sockets, glass bulbs with a soft glow that breathes.
  function xmLights(c,points,time,o){
    o=o||{};time=xmTime(time);var colors=o.colors||XLIGHTS,r=o.r||3.2;
    c.save();c.strokeStyle=o.wire||'#24413a';c.lineWidth=o.wireWidth||1.3;c.lineJoin='round';c.beginPath();
    points.forEach(function(p,i){if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);});c.stroke();
    points.forEach(function(p,i){
      if(o.every&&i%o.every)return;var glow=.55+.45*Math.sin(time*(o.speed||2.6)+i*1.9),color=colors[(i+(o.offset||0))%colors.length];
      c.globalAlpha=(o.glow||.28)*glow;xmDot(c,p[0],p[1]+r*.7,r*2.7,color);
      c.globalAlpha=1;c.fillStyle=o.cap||'#3b4b45';c.fillRect(p[0]-r*.45,p[1]-r*.6,r*.9,r*.8);
      c.fillStyle=color;c.beginPath();c.ellipse(p[0],p[1]+r*.75,r*.78,r*1.08,0,0,Math.PI*2);c.fill();
      c.globalAlpha=.75;xmDot(c,p[0]-r*.25,p[1]+r*.4,r*.26,'#ffffff');c.globalAlpha=1;
    });
    c.restore();
  }
  // Northern lights: soft vertical curtains that sway slowly.
  function xmAurora(c,w,h,time,o){
    o=o||{};time=xmTime(time);var top=o.top!==undefined?o.top:h*.04,depth=o.depth||h*.34,alpha=o.alpha||.26;
    c.save();
    [['98,255,190',0],['110,196,255',1.7],['196,140,255',3.1]].forEach(function(band,b){
      if(o.bands&&b>=o.bands)return;
      var grad=c.createLinearGradient(0,top,0,top+depth);grad.addColorStop(0,'rgba('+band[0]+',0)');grad.addColorStop(.45,'rgba('+band[0]+','+alpha+')');grad.addColorStop(1,'rgba('+band[0]+',0)');c.fillStyle=grad;
      for(var x=0;x<w;x+=3){
        var wave=Math.sin(x/w*Math.PI*(2.2+b*.7)+time*(.18+b*.07)+band[1]),fold=Math.sin(x*.045+time*.5+b);
        var y0=top+depth*(.12+.18*(wave*.5+.5)+b*.06),len=depth*(.28+.22*(fold*.5+.5));
        c.fillRect(x,y0,3,len);
      }
    });
    c.restore();
  }
  // Snowy fir: three tiers, snow resting on each tier, optional lights and top star.
  function xmFir(c,x,y,h,o){
    o=o||{};var w=h*.64;
    c.fillStyle=o.trunk||'#5c3f2e';c.fillRect(x-h*.05,y-h*.13,h*.1,h*.13);
    for(var t=0;t<3;t++){
      var apex=y-h+t*h*.24,base=apex+h*.44,half=w*(.3+t*.16);
      xmPoly(c,[[x,apex],[x-half,base],[x+half,base]],o.color||(t%2?XC.pine:'#2a7d63'));
      if(o.snow!==false){c.fillStyle=o.snowColor||'#f4fbff';c.beginPath();c.moveTo(x-half,base);
        for(var k=0;k<=4;k++){var px=x-half+half*2*k/4;c.quadraticCurveTo(px-half/4,base-h*.06-(k%2)*h*.02,px,base-h*.015);}
        c.lineTo(x+half*.6,base-h*.14);c.lineTo(x,apex+h*.08);c.lineTo(x-half*.6,base-h*.14);c.closePath();c.globalAlpha=.88;c.fill();c.globalAlpha=1;}
    }
    if(o.lights){for(var i=0;i<7;i++){var ly=y-h*.25-i*h*.1,lx=x+Math.sin(i*2.3)*w*(.32-i*.035);var on=.5+.5*Math.sin(xmTime(o.time)*3+i*2);c.globalAlpha=.3*on;xmDot(c,lx,ly,h*.05,XLIGHTS[i%XLIGHTS.length]);c.globalAlpha=1;xmDot(c,lx,ly,Math.max(1,h*.022),XLIGHTS[i%XLIGHTS.length]);}}
    if(o.star)xmStar(c,x,y-h-h*.02,h*.09,XC.gold,.45);
  }
  function xmBauble(c,x,y,r,color,o){
    o=o||{};c.save();xmDot(c,x,y,r,color);
    if(o.band||o.dots||o.stripes){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip();
      if(o.band){c.fillStyle=o.band;c.fillRect(x-r,y-r*.16,r*2,r*.32);c.fillStyle=o.band;for(var i=-2;i<=2;i++)xmStar(c,x+i*r*.5,y+r*.42,r*.12,o.band);}
      if(o.dots){for(var d=0;d<7;d++)xmDot(c,x+Math.cos(d*2.4)*r*.6,y+Math.sin(d*2.4)*r*.6,r*.1,o.dots);}
      if(o.stripes){c.strokeStyle=o.stripes;c.lineWidth=r*.18;c.beginPath();for(var k=-3;k<=3;k++){c.moveTo(x+k*r*.45-r,y-r);c.lineTo(x+k*r*.45+r,y+r);}c.stroke();}
    }
    c.restore();
    c.fillStyle='rgba(0,0,0,.16)';c.beginPath();c.arc(x,y,r,.2,Math.PI-.2);c.arc(x,y-r*.25,r*.9,Math.PI-.3,.3,true);c.closePath();c.fill();
    c.fillStyle='rgba(255,255,255,.6)';c.beginPath();c.ellipse(x-r*.38,y-r*.38,r*.26,r*.15,-.7,0,Math.PI*2);c.fill();
    if(o.cap!==false){c.fillStyle=o.capColor||'#e7c46e';c.fillRect(x-r*.26,y-r*1.12,r*.52,r*.26);c.strokeStyle=o.capColor||'#e7c46e';c.lineWidth=Math.max(1,r*.09);c.beginPath();c.arc(x,y-r*1.22,r*.15,Math.PI,0);c.stroke();}
  }
  // Diagonal candy-cane stripes inside a rectangle.
  function xmStripes(c,x,y,w,h,base,stripe,width){
    width=width||6;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.fillStyle=base;c.fillRect(x,y,w,h);
    c.strokeStyle=stripe;c.lineWidth=width;c.beginPath();for(var k=-h-width;k<w+h;k+=width*2.4){c.moveTo(x+k,y+h+width);c.lineTo(x+k+h+width*2,y-width);}c.stroke();c.restore();
  }
  // Piped icing: a wavy line, as on gingerbread.
  function xmIcing(c,x,y,w,amp,color,width,waves){
    waves=waves||Math.max(1,Math.round(w/16));c.save();c.strokeStyle=color||XC.icing;c.lineWidth=width||2;c.lineCap='round';c.lineJoin='round';c.beginPath();
    for(var i=0;i<=24;i++){var t=i/24,yy=y+Math.sin(t*Math.PI*2*waves)*amp;if(i)c.lineTo(x+w*t,yy);else c.moveTo(x,yy);}c.stroke();c.restore();
  }
  // Snow lying on a flat top edge, with round lumps and a few drips over the front.
  function xmSnowCap(c,x,y,w,t,color){
    var n=Math.max(2,Math.round(w/(t*2.4)));c.fillStyle=color||XC.snow;c.beginPath();c.moveTo(x-t*.25,y+t*.25);
    for(var i=0;i<=n;i++){var px=x+w*i/n;c.quadraticCurveTo(px-w/n/2,y-t*(.85+.35*(i%3)/2),px,y-t*.1);}
    c.lineTo(x+w+t*.25,y+t*.25);
    for(var j=n;j>=0;j--){var qx=x+w*j/n,drip=(j*5+2)%4===0?t*1.15:t*.4;c.lineTo(qx+w/n*.25,y+t*.35);c.quadraticCurveTo(qx,y+drip*1.3,qx-w/n*.25,y+t*.35);}
    c.closePath();c.fill();
  }
  // A wrapped present; x,y is the top-left corner.
  function xmGift(c,x,y,w,h,color,ribbon,o){
    o=o||{};c.fillStyle=color;c.fillRect(x,y,w,h);c.fillStyle='rgba(0,0,0,.13)';c.fillRect(x+w*.64,y,w*.36,h);
    if(o.pattern){c.fillStyle=o.pattern;for(var i=0;i<6;i++)xmDot(c,x+w*((i*.37)%1*.8+.1),y+h*((i*.61)%1*.8+.1),Math.max(1,w*.045),o.pattern);}
    c.fillStyle=ribbon;c.fillRect(x+w*.42,y,w*.16,h);c.fillRect(x,y+h*.4,w,h*.16);
    if(o.bow!==false){c.strokeStyle=ribbon;c.lineWidth=Math.max(1.4,w*.08);c.beginPath();c.ellipse(x+w*.36,y-h*.08,w*.15,h*.09,-.45,0,Math.PI*2);c.ellipse(x+w*.64,y-h*.08,w*.15,h*.09,.45,0,Math.PI*2);c.stroke();}
  }
  // Santa hat with a pompom; x,y is the middle of the brim.
  function xmHat(c,x,y,r,color,trim){
    c.save();c.translate(x,y);xmPoly(c,[[-r,0],[r*.15,-r*1.25],[r*1.3,-r*.2],[r,0]],color||XC.berry);
    c.fillStyle=trim||XC.cream;c.beginPath();c.ellipse(0,0,r*1.08,r*.3,0,0,Math.PI*2);c.fill();xmDot(c,r*1.3,-r*.2,r*.3,trim||XC.cream);c.restore();
  }
  var xmas={colors:XC,lights:XLIGHTS,reduced:xmReduced,time:xmTime,hash:xmHash,poly:xmPoly,dot:xmDot,star:xmStar,flake:xmFlake,snow:xmSnow,sag:xmSag,string:xmLights,aurora:xmAurora,fir:xmFir,bauble:xmBauble,stripes:xmStripes,icing:xmIcing,snowCap:xmSnowCap,gift:xmGift,hat:xmHat};
  function create(host){
    var xm=xmas;
    function viewHeight(s){return s.viewHeight||s.canvas.viewHeight||s.canvas.height;}
    function g(kind){return host.get(kind);}
    function begin(kind){var s=g(kind);return s&&s.active&&s.pausedAt==null&&(!s.awaitingStart||host.begin(kind));}
    function tick(s,dt){dt=host.advance(s,dt);if(dt)s.elapsed+=dt;return dt;}
    function text(ctx,value,x,y,size,color,align){ctx.fillStyle=color||'#fff';ctx.font='bold '+size+'px system-ui,sans-serif';ctx.textAlign=align||'center';ctx.fillText(value,x,y);}
    function round(ctx,x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();ctx.fill();}
    function sky(s,top,bottom){var c=s.ctx,h=viewHeight(s),gradient=c.createLinearGradient(0,0,0,h);gradient.addColorStop(0,top);gradient.addColorStop(1,bottom);c.fillStyle=gradient;c.fillRect(0,0,480,h);if(xmasOn())xm.snow(c,480,h,s.elapsed,26,{speed:14,alpha:.55});else if(host.decor)host.decor(c,480,h,s.elapsed,false);}
    function dot(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
    function path(c,points,color){c.fillStyle=color;c.beginPath();points.forEach(function(p,i){if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);});c.closePath();c.fill();}
    function notice(s,value){s.notice={text:value,until:s.elapsed+2};}
    function xmasOn(){return !!(host.season&&host.season()==='christmas');}
    function sound(name){if(host.sound)host.sound(name);}
    function banner(s){if(s.notice&&s.elapsed<s.notice.until)text(s.ctx,s.notice.text,240,s.table&&s.table.hud?68:32,15,'#fff4bb');}

    // DOODLE: reachable main chain, automatic bounce, scrolling world and wrap.
    function doodleGenerate(s){
      while(s.topY>s.cameraY-180){
        // Keep the next landing reachable, but require a deliberate sideways jump.
        // Only active time raises difficulty: full difficulty starts at 120 seconds.
        var difficulty=clamp(s.elapsed/120,0,1);
        s.topY-=70+difficulty*24+Math.random()*12;s.platformCount++;
        var shift=86+difficulty*16+Math.random()*(24+difficulty*10),direction=Math.random()<.5?-1:1;
        if(s.topX+shift*direction<46||s.topX+shift*direction>434)direction=-direction;
        s.topX+=shift*direction;
        var roll=Math.random(),type=s.platformCount>6&&roll<.045?'spring':s.platformCount>4&&roll<.22+difficulty*.16?'crumb':s.platformCount>3&&roll<.48+difficulty*.24?'moving':'normal';
        var width=84-difficulty*36;
        s.platforms.push({x:s.topX-width/2,y:s.topY,w:width,type:type,baseX:s.topX-width/2,phase:Math.random()*6,speed:1.8+difficulty,amplitude:14});
        if(s.platformCount%3===0)s.coins.push({x:s.topX,y:s.topY-35,taken:false});
      }
    }
    function initDoodle(s){
      var y=viewHeight(s)-80;s.cameraY=0;s.baseY=y;s.height=0;s.coinCount=0;s.topY=y;s.topX=240;s.platformCount=0;s.axis=0;s.pointerX=null;s.grace=0;
      s.player={x:240,y:y-34,vy:-510};s.platforms=[{x:160,y:y,w:160,type:'normal',baseX:160,phase:0}];s.coins=[];doodleGenerate(s);
    }
    function recoverDoodle(s){
      var bottom=s.cameraY+viewHeight(s)-55,candidates=s.platforms.filter(function(p){return !p.broken&&p.y<s.cameraY+viewHeight(s)-40&&p.y>s.cameraY+80;}).sort(function(a,b){return b.y-a.y;});
      var p=candidates[0];if(!p){p={x:170,y:bottom,w:140,type:'normal',baseX:170,phase:0};s.platforms.push(p);}
      s.player={x:p.x+p.w/2,y:p.y-34,vy:-510};s.axis=0;s.pointerX=null;s.grace=s.elapsed+1.5;
    }
    function updateDoodle(s,dt){
      dt=tick(s,dt);if(!dt)return;var p=s.player,old=p.y+34;
      if(s.pointerX!==null)p.x+=clamp(s.pointerX-p.x,-260*dt,260*dt);else p.x+=s.axis*245*dt;
      p.x=(p.x+480)%480;p.vy+=1100*dt;p.y+=p.vy*dt;
      s.platforms.forEach(function(platform){
        if(platform.broken){if(s.elapsed<platform.respawnAt)return;platform.broken=false;platform.respawnAt=null;}
        if(platform.type==='moving')platform.x=platform.baseX+Math.sin(s.elapsed*(platform.speed||1.8)+platform.phase)*(platform.amplitude||14);
        if(p.vy>0&&old<=platform.y&&p.y+34>=platform.y&&Math.abs(delta(p.x,platform.x+platform.w/2,480))<platform.w/2+11){
          p.y=platform.y-34;p.vy=platform.type==='spring'?-760:-510;platform.bounceAt=s.elapsed;
          if(platform.type==='crumb'){platform.broken=true;platform.respawnAt=s.elapsed+4;}if(platform.type==='spring')notice(s,'Boing!');}
      });
      s.height=Math.max(s.height,s.baseY-p.y-34);s.cameraY=Math.min(s.cameraY,p.y-viewHeight(s)*.42);
      s.coins.forEach(function(c){if(!c.taken&&Math.abs(delta(p.x,c.x,480))<23&&Math.abs(p.y+15-c.y)<28){c.taken=true;s.coinCount++;}});
      s.score=Math.floor(s.height/6)+s.coinCount*25;
      s.platforms=s.platforms.filter(function(a){return a.y<s.cameraY+viewHeight(s)+100;});s.coins=s.coins.filter(function(a){return !a.taken&&a.y<s.cameraY+viewHeight(s)+50;});doodleGenerate(s);
      if(p.y>s.cameraY+viewHeight(s)+30)host.lose('doodle','Daneben gesprungen');
    }
    // Christmas: "Himmelsleiter". Night sky with parallax stars and hanging baubles; snowy
    // planks, little sleighs (moving), gingerbread (crumbling) and jack-in-the-box gifts.
    function drawDoodleXmasPlatform(c,p,y,t){
      if(p.type==='moving'){
        c.strokeStyle='#ffd27a';c.lineWidth=2.5;c.beginPath();c.moveTo(p.x+2,y+15);c.lineTo(p.x+p.w-4,y+15);c.quadraticCurveTo(p.x+p.w+4,y+15,p.x+p.w+2,y+7);c.stroke();
        round(c,p.x,y,p.w,12,5,'#d23c4b');round(c,p.x+3,y+2,p.w-6,3,1,'#ffd27a');return;
      }
      if(p.type==='crumb'){
        round(c,p.x,y,p.w,13,5,'#b9733f');xm.icing(c,p.x+5,y+4,p.w-10,1.5,'#fffaf0',1.6);
        c.strokeStyle='#5a2f17';c.lineWidth=1.6;c.beginPath();c.moveTo(p.x+p.w*.45,y);c.lineTo(p.x+p.w*.52,y+6);c.lineTo(p.x+p.w*.46,y+13);c.stroke();return;
      }
      round(c,p.x,y+2,p.w,11,4,'#7a4e2f');round(c,p.x+2,y+4,p.w-4,3,1,'#9b6a45');xm.snowCap(c,p.x,y+2,p.w,4);
      if(p.type==='spring'){var bx=p.x+p.w/2-9,pop=Math.max(0,.3-(t-(p.bounceAt||-9)))*30;c.strokeStyle='#c9ced8';c.lineWidth=2;c.beginPath();c.moveTo(bx+9,y);for(var k=0;k<5;k++)c.lineTo(bx+9+(k%2?5:-5),y-2-k*(2+pop/8));c.stroke();xm.gift(c,bx,y-16-pop,18,14,'#2f8a5f','#ffd27a');}
    }
    function drawDoodleXmasSky(s,c,h){
      var t=s.elapsed,up=-s.cameraY,grad=c.createLinearGradient(0,0,0,h),deep=clamp(up/6000,0,1);
      grad.addColorStop(0,deep>.5?'#070d26':'#0f1b45');grad.addColorStop(1,deep>.5?'#1d2a5c':'#3c4f8c');c.fillStyle=grad;c.fillRect(0,0,480,h);
      for(var i=0;i<70;i++){var sy=((i*97+up*.15)%h+h)%h;c.globalAlpha=.3+.4*Math.sin(xm.time(t)*2+i);c.fillStyle=i%5?'#e6edff':'#ffe2a0';c.fillRect((i*71+13)%480,sy,i%9?1.4:2.4,i%9?1.4:2.4);}c.globalAlpha=1;
      for(var b=0;b<5;b++){var bx=50+b*95,len=40+(b*37)%60,by=((len+up*.35+b*140)%(h+200)+h+200)%(h+200)-120,sway=Math.sin(xm.time(t)*.8+b)*4;
        var thread=c.createLinearGradient(0,by-len,0,by);thread.addColorStop(0,'rgba(255,233,170,0)');thread.addColorStop(1,'rgba(255,233,170,.4)');c.strokeStyle=thread;c.lineWidth=1;c.beginPath();c.moveTo(bx,by-len);c.lineTo(bx+sway,by);c.stroke();c.globalAlpha=.55;xm.bauble(c,bx+sway,by+9,8+b%2*3,['#d23c4b','#ffd27a','#6cc4ff','#2f8a5f','#e98bff'][b]);c.globalAlpha=1;}
      xm.snow(c,480,h,t,30,{speed:16,alpha:.7});
    }
    function drawDoodle(s){
      var c=s.ctx,h=viewHeight(s),xmas=xmasOn();
      if(xmas)drawDoodleXmasSky(s,c,h);else{sky(s,'#4f8fd6','#cdeafd');
      // Clouds drift past more slowly than the platforms.
      for(var n=0;n<6;n++){var cx=(n*173+40)%480,cy=((n*211-s.cameraY*.35)%(h+80)+h+80)%(h+80)-40,z=.7+n%3*.22;c.globalAlpha=.75;oval(c,cx,cy,38*z,15*z,'#fff');dot(c,cx-14*z,cy-8*z,14*z,'#fff');dot(c,cx+10*z,cy-12*z,18*z,'#fff');c.globalAlpha=1;}}
      s.platforms.forEach(function(p){if(p.broken)return;var y=p.y-s.cameraY;if(y<-20||y>h)return;if(xmas){drawDoodleXmasPlatform(c,p,y,s.elapsed);return;}round(c,p.x,y,p.w,13,5,p.type==='crumb'?'#b28169':p.type==='moving'?'#64bfda':'#8ecd8b');round(c,p.x+3,y+2,p.w-6,3,1,'#e9f4bd');
        if(p.type==='spring'){c.strokeStyle='#f1ca7c';c.lineWidth=3;c.beginPath();c.moveTo(p.x+25,y);for(var k=0;k<5;k++)c.lineTo(p.x+25+(k%2?14:0),y-3-k*3);c.stroke();}if(p.type==='crumb'){c.strokeStyle='#644761';c.beginPath();c.moveTo(p.x+20,y);c.lineTo(p.x+27,y+7);c.lineTo(p.x+22,y+13);c.stroke();}});
      s.coins.forEach(function(p){if(xmas){xm.star(c,p.x,p.y-s.cameraY,11,'#e8b65a',.32,8);xm.star(c,p.x,p.y-s.cameraY,7,'#ffe3a1',.3,4);dot(c,p.x,p.y-s.cameraY,2,'#d23c4b');return;}dot(c,p.x,p.y-s.cameraY,8,'#ffd266');text(c,'★',p.x,p.y-s.cameraY+4,11,'#a36b35');});
      var p=s.player,y=p.y-s.cameraY,bob=s.running?Math.sin(s.elapsed*12)*2:0;
      [-480,0,480].forEach(function(offset){var x=p.x+offset;if(x<-30||x>510)return;c.save();c.translate(x,y);var lift=p.vy<0?3:-1;
        oval(c,-9,33,8,4,'#f4e9e1');oval(c,9,33,8,4,'#f4e9e1');dot(c,-15,23,6,'#fff');
        [-1,1].forEach(function(side){c.save();c.translate(side*8,4);c.rotate(side*(.16+lift*.04)-s.axis*.12);oval(c,0,-12+bob*.5,5.5,14,'#f4e9e1');oval(c,0,-11+bob*.5,2.6,9,'#f0a9b8');c.restore();});
        oval(c,0,17,16,17,'#f4e9e1');oval(c,0,24,9,8,'#fff');dot(c,-6+s.axis,12,2.6,'#343749');dot(c,6+s.axis,12,2.6,'#343749');dot(c,s.axis,18,2.4,'#e5758c');
        c.strokeStyle='#8d6f66';c.lineWidth=1.3;c.beginPath();c.moveTo(s.axis-4,22);c.quadraticCurveTo(s.axis,25,s.axis+4,22);c.stroke();
        var season=host.season?host.season():null;if(season==='halloween'){path(c,[[-16,4],[0,-20+bob],[13,4]],'#674979');round(c,-19,2,36,4,2,'#efa957');}else if(season==='christmas'){path(c,[[-13,5],[1,-14+bob],[17,0]],'#cf4e63');round(c,-15,2,30,6,3,'#fff4df');dot(c,17,0,4.5,'#fff4df');}c.restore();});
      text(c,Math.floor(s.height/10)+' m · '+s.coinCount+(xmas?' Sterne':' Münzen'),240,h-15,13,xmas?'#e6edff':'#46384f');banner(s);
    }

    // 2048: one merge per original tile, no spawn on unchanged input.
    function addTile(s){var free=[];s.board.forEach(function(v,i){if(!v)free.push(i);});if(!free.length)return;s.spawn=free[Math.floor(Math.random()*free.length)];s.board[s.spawn]=Math.random()<.9?2:4;}
    function initTiles(s){s.board=Array(16).fill(0);s.moves=0;s.anim=0;s.pending=null;s.won=false;addTile(s);addTile(s);}
    function tilesAction(s,a){
      if(!begin('tiles')||['left','right','up','down'].indexOf(a)===-1)return;
      if(s.anim>0){s.pending=a;return;}
      var result=slideBoard(s.board,a);if(!result.changed){if(!canMove(s.board))host.lose('tiles','Kein Zug mehr möglich');return;}
      s.board=result.board;s.motions=result.motions;s.score+=result.score;s.moves++;s.anim=.13;addTile(s);
      if(!s.won&&s.board.some(function(n){return n>=2048;})){s.won=true;notice(s,'2048! Du kannst weiterspielen.');}
    }
    function recoverTiles(s){
      var sorted=s.board.map(function(v,i){return {v:v,i:i};}).filter(function(a){return a.v>0;}).sort(function(a,b){return a.v-b.v;});
      sorted.slice(0,2).forEach(function(a){s.board[a.i]=0;});s.anim=0;s.pending=null;notice(s,'Zwei kleine Steine freigeräumt');
    }
    function updateTiles(s,dt){
      dt=tick(s,dt);if(!dt)return;s.anim=Math.max(0,s.anim-dt);
      if(!s.anim){if(!canMove(s.board)){host.lose('tiles','Kein Zug mehr möglich');return;}if(s.pending){var a=s.pending;s.pending=null;tilesAction(s,a);}}
    }
    // Christmas: "Adventskalender". Closed doors for empty cells, opened doors in winter
    // colours with a small motif for numbers; 2048 glows gold.
    var ADVENT=['#f4f8fb','#d9edf6','#a9d8ea','#7cc9c2','#3e9a72','#22705a','#d23c4b','#a52634','#f0a03c','#e8b65a','#ffd27a'];
    function adventMotif(c,kind,x,y,r,color){
      if(kind===0)xm.flake(c,x,y,r,color,1.4);else if(kind===1)xm.star(c,x,y,r,color,.45);
      else if(kind===2){xm.dot(c,x,y+r*.15,r*.75,color);c.fillStyle=color;c.fillRect(x-r*.25,y-r*.8,r*.5,r*.3);}
      else xm.poly(c,[[x,y-r],[x-r*.8,y+r*.7],[x+r*.8,y+r*.7]],color);
    }
    function drawTilesXmas(s){
      var c=s.ctx,h=viewHeight(s),t=s.elapsed;
      var wall=c.createLinearGradient(0,0,0,h);wall.addColorStop(0,'#4a1820');wall.addColorStop(1,'#2a0f16');c.fillStyle=wall;c.fillRect(0,0,480,h);
      c.strokeStyle='rgba(255,255,255,.04)';c.lineWidth=1;for(var px=0;px<480;px+=30){c.beginPath();c.moveTo(px,0);c.lineTo(px,h);c.stroke();}
      var size=Math.min(438,h-104),cell=size/4,gap=8,left=(480-size)/2,top=(h-size)/2+14;
      xm.string(c,xm.sag(-10,10,490,10,18,20),t,{r:3,wire:'#1a0c10'});
      round(c,left-14,top-14,size+28,size+28,16,'#6b3f24');round(c,left-9,top-9,size+18,size+18,12,'#8a5a36');round(c,left-6,top-6,size+12,size+12,10,'#3a2418');
      [[left-14,top+size+14],[left+size+14,top+size+14]].forEach(function(p,i){for(var n=0;n<5;n++){var a=(i?-Math.PI*.75:-Math.PI*.25)+(n-2)*.35;c.strokeStyle=n%2?'#1f6a52':'#2a7d63';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(p[0]+Math.cos(a)*34,p[1]+Math.sin(a)*34);c.stroke();}xm.dot(c,p[0],p[1],5,'#d23c4b');xm.dot(c,p[0]+6,p[1]+4,4,'#d23c4b');});
      function tile(id,v,x,y){
        var xx=left+x*cell+gap/2,yy=top+y*cell+gap/2,w=cell-gap,index=v?Math.min(10,Math.log2(v)-1):0;
        if(!v){round(c,xx,yy,w,w,8,'#55311f');c.strokeStyle='rgba(255,214,160,.22)';if(c.setLineDash)c.setLineDash([3,3]);c.lineWidth=1.5;c.strokeRect(xx+6,yy+6,w-12,w-12);if(c.setLineDash)c.setLineDash([]);c.globalAlpha=.3;xm.star(c,xx+w/2,yy+w/2,w*.13,'#d9a865',.45);c.globalAlpha=1;return;}
        if(v>=2048){c.globalAlpha=.35+.15*Math.sin(xm.time(t)*3);round(c,xx-4,yy-4,w+8,w+8,12,'#fff1b8');c.globalAlpha=1;}
        round(c,xx,yy,w,w,8,'#2a1a12');round(c,xx+5,yy,w-5,w,8,ADVENT[index]);
        c.fillStyle='rgba(0,0,0,.12)';c.fillRect(xx+5,yy+w-6,w-5,4);
        var dark=index<=3||index>=8;adventMotif(c,index%4,xx+15,yy+14,6,dark?'rgba(60,40,30,.45)':'rgba(255,255,255,.6)');
        text(c,String(v),xx+w/2+2,yy+w/2+cell*.12,Math.min(35,cell*(v>=1024?.28:.36)),dark?'#4a2a22':'#fffaf0');
      }
      s.board.forEach(function(v,i){tile(i,0,i%4,Math.floor(i/4));});
      if(s.anim>0&&s.motions){var k=1-s.anim/.13;s.motions.forEach(function(m){tile(m.to,m.value,(m.from%4)*(1-k)+(m.to%4)*k,Math.floor(m.from/4)*(1-k)+Math.floor(m.to/4)*k);});}
      else s.board.forEach(function(v,i){if(v)tile(i,v,i%4,Math.floor(i/4));});
      text(c,'Türchen gleicher Zahl zusammenschieben',240,Math.max(60,top-26),16,'#ffe9c4');text(c,s.moves+(s.moves===1?' Zug':' Züge')+' · Höchste Zahl: '+Math.max.apply(null,s.board),240,h-17,14,'#ffe9c4');banner(s);
    }
    function drawTiles(s){
      if(xmasOn()){drawTilesXmas(s);return;}
      var c=s.ctx,h=viewHeight(s);sky(s,'#6c5684','#eacdb0');
      var size=Math.min(438,h-104),cell=size/4,gap=8,left=(480-size)/2,top=(h-size)/2+14;
      round(c,left-8,top-8,size+16,size+16,14,'#73647c');
      function tile(id,v,x,y,scale){
        var xx=left+x*cell,yy=top+y*cell,palette=['#f1e5d3','#e9d8ae','#f7b783','#f29b75','#ed806c','#e96865','#f3d181','#f0c164','#e8af54','#e59c47','#edcc67'],index=v?Math.min(10,Math.log2(v)-1):0;
        round(c,xx+gap/2,yy+gap/2,cell-gap,cell-gap,9,v?palette[index]:'#968698');
        if(v){text(c,String(v),xx+cell/2,yy+cell/2+cell*.12,Math.min(35,cell*(v>=1024?.28:.36)),v<=4?'#5a4b57':'#fffaf0');}
      }
      s.board.forEach(function(v,i){tile(i,0,i%4,Math.floor(i/4));});
      if(s.anim>0&&s.motions){var t=1-s.anim/.13;s.motions.forEach(function(m){tile(m.to,m.value,(m.from%4)*(1-t)+(m.to%4)*t,Math.floor(m.from/4)*(1-t)+Math.floor(m.to/4)*t);});}
      else s.board.forEach(function(v,i){if(v)tile(i,v,i%4,Math.floor(i/4));});
      text(c,'Gleiche Zahlen zusammenschieben',240,Math.max(60,top-24),16,'#fff3d2');text(c,s.moves+(s.moves===1?' Zug':' Züge')+' · Höchste Zahl: '+Math.max.apply(null,s.board),240,h-17,14,'#49364f');banner(s);
    }

    // MAZE: connected procedural corridors, power pellets and individual ghost routes.
    var MW=19,MH=21,DIRS=[{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}];
    function mazeGrid(){
      var grid=Array(MW*MH).fill(1),stack=[{x:1,y:1}];grid[MW+1]=0;
      while(stack.length){var p=stack[stack.length-1],choices=DIRS.filter(function(d){var x=p.x+d.x*2,y=p.y+d.y*2;return x>0&&x<MW-1&&y>0&&y<MH-1&&grid[y*MW+x];});if(!choices.length){stack.pop();continue;}var d=choices[Math.floor(Math.random()*choices.length)],q={x:p.x+d.x*2,y:p.y+d.y*2};grid[(p.y+d.y)*MW+p.x+d.x]=0;grid[q.y*MW+q.x]=0;stack.push(q);}
      for(var y=2;y<MH-2;y++)for(var x=2;x<MW-2;x++)if(grid[y*MW+x]&&((!grid[y*MW+x-1]&&!grid[y*MW+x+1])||(!grid[(y-1)*MW+x]&&!grid[(y+1)*MW+x]))&&Math.random()<.23)grid[y*MW+x]=0;
      for(var x=0;x<MW;x++)grid[11*MW+x]=0;return grid;
    }
    function mazeCell(s,x,y){x=(x+MW)%MW;return y<0||y>=MH?1:s.grid[y*MW+x];}
    function mazeDistances(s,tx,ty){
      var distances=Array(MW*MH).fill(9999),q=[{x:tx,y:ty}];distances[ty*MW+tx]=0;
      for(var at=0;at<q.length;at++){var p=q[at];DIRS.forEach(function(d){var x=(p.x+d.x+MW)%MW,y=p.y+d.y;if(!mazeCell(s,x,y)&&distances[y*MW+x]===9999){distances[y*MW+x]=distances[p.y*MW+p.x]+1;q.push({x:x,y:y});}});}return distances;
    }
    function newMaze(s){
      s.grid=mazeGrid();s.pellets=s.grid.map(function(w){return w?0:1;});[[1,1],[17,1],[1,19],[17,19]].forEach(function(p){s.pellets[p[1]*MW+p[0]]=2;});
      s.player={x:9,y:19,dx:0,dy:0,t:0};s.wanted={x:0,y:0};s.powerUntil=0;s.grace=s.elapsed+2;
      var distances=mazeDistances(s,9,19),cells=s.grid.map(function(v,i){return {i:i,d:distances[i]};}).filter(function(p){return p.d<9999&&p.d>9;}).sort(function(a,b){return b.d-a.d;});
      s.ghosts=[0,1,2,3].map(function(i){var p=cells[Math.min(cells.length-1,i*3)]||{i:9*MW+9};return {x:p.i%MW,y:Math.floor(p.i/MW),home:p.i,dx:0,dy:0,t:0,wait:s.elapsed+i*1.2};});
      s.pellets[19*MW+9]=0;
    }
    function initMaze(s){s.level=1;s.eaten=0;s.ghostChain=0;newMaze(s);}
    function recoverMaze(s){s.player={x:9,y:19,dx:0,dy:0,t:0};s.wanted={x:0,y:0};s.powerUntil=0;s.grace=s.elapsed+2;s.ghosts.forEach(function(p,i){p.x=p.home%MW;p.y=Math.floor(p.home/MW);p.t=0;p.dx=0;p.dy=0;p.wait=s.elapsed+1+i*.7;});}
    function mazePos(p){return {x:(p.x+p.dx*p.t+MW)%MW,y:p.y+p.dy*p.t};}
    function mazeMove(s,p,amount,choose){
      for(var left=amount;left>1e-8;){if(p.t===0)choose(p);if(!p.dx&&!p.dy)break;var step=Math.min(left,1-p.t);p.t+=step;left-=step;if(p.t>=1-1e-8){p.x=(p.x+p.dx+MW)%MW;p.y+=p.dy;p.t=0;}}
    }
    function updateMaze(s,dt){
      dt=tick(s,dt);if(!dt)return;
      mazeMove(s,s.player,dt*(5+Math.min(.8,s.level*.12)),function(p){
        if(!mazeCell(s,p.x+s.wanted.x,p.y+s.wanted.y)&&(s.wanted.x||s.wanted.y)){p.dx=s.wanted.x;p.dy=s.wanted.y;}
        if(mazeCell(s,p.x+p.dx,p.y+p.dy)){p.dx=0;p.dy=0;}
      });
      var p=s.player,index=p.y*MW+p.x;
      if(s.pellets[index]){var power=s.pellets[index]===2;s.pellets[index]=0;s.eaten++;s.score+=power?50:10;if(power){s.powerUntil=s.elapsed+8;s.ghostChain=0;notice(s,'Katzen fangen!');}}
      var distances=mazeDistances(s,p.x,p.y),fright=s.elapsed<s.powerUntil;
      s.ghosts.forEach(function(ghost,i){
        if(s.elapsed<ghost.wait)return;
        mazeMove(s,ghost,dt*(fright?2.5:Math.min(4.8,3.3+s.level*.16)),function(q){
          var choices=DIRS.filter(function(d){return !mazeCell(s,q.x+d.x,q.y+d.y);}),forward=choices.filter(function(d){return d.x!==-q.dx||d.y!==-q.dy;});if(forward.length)choices=forward;
          choices.sort(function(a,b){var aa=distances[(q.y+a.y)*MW+(q.x+a.x+MW)%MW],bb=distances[(q.y+b.y)*MW+(q.x+b.x+MW)%MW];return fright?bb-aa:aa-bb;});
          var choice=choices[(i===2&&Math.random()<.35||Math.floor(s.elapsed/9)%3===2)&&choices.length>1?Math.floor(Math.random()*choices.length):0];if(choice){q.dx=choice.x;q.dy=choice.y;}
        });
      });
      var pos=mazePos(p);
      for(var i=0;i<s.ghosts.length;i++){var ghost=s.ghosts[i],q=mazePos(ghost);if(s.elapsed<ghost.wait||Math.hypot(delta(pos.x,q.x,MW),pos.y-q.y)>.65)continue;
        if(fright){s.ghostChain++;s.score+=200*Math.min(4,s.ghostChain);ghost.x=ghost.home%MW;ghost.y=Math.floor(ghost.home/MW);ghost.t=0;ghost.dx=0;ghost.dy=0;ghost.wait=s.elapsed+2;}
        else if(s.elapsed>=s.grace){host.lose('maze','Eine Katze hat dich erwischt');return;}
      }
      if(!s.pellets.some(function(v){return v>0;})){s.level++;s.score+=500;newMaze(s);notice(s,'Labyrinth '+s.level);}
    }
    // Christmas: "Lebkuchen-Labyrinth". Gingerbread walls piped with icing along every corridor
    // edge, sugar pearls, peppermint power candies, cats in bobble hats.
    function drawMazeXmasWalls(s,c,cell,left,top){
      s.grid.forEach(function(w,i){
        var gx=i%MW,gy=Math.floor(i/MW),x=left+gx*cell,y=top+gy*cell;
        if(!w){if(s.pellets[i]===2){var r=cell*(.3+Math.sin(xm.time(s.elapsed)*6)*.04);dot(c,x+cell/2,y+cell/2,r,'#ffffff');c.save();c.translate(x+cell/2,y+cell/2);c.rotate(xm.time(s.elapsed)*2);for(var k=0;k<3;k++){c.rotate(Math.PI*2/3);c.fillStyle='#e0303f';c.beginPath();c.moveTo(0,0);c.arc(0,0,r*.92,0,.6);c.closePath();c.fill();}c.restore();}
          else if(s.pellets[i])dot(c,x+cell/2,y+cell/2,2.3,['#fff6e3','#ffc7d3','#c9ecff'][(gx+gy)%3]);return;}
        c.fillStyle=(gx+gy)%2?'#b9733f':'#b26c39';c.fillRect(x,y,cell+.5,cell+.5);
      });
      c.strokeStyle='#fffaf0';c.lineWidth=2;c.lineCap='round';c.beginPath();
      s.grid.forEach(function(w,i){if(!w)return;var gx=i%MW,gy=Math.floor(i/MW),x=left+gx*cell,y=top+gy*cell,inset=2.5;
        function open(nx,ny){return nx>=0&&nx<MW&&ny>=0&&ny<MH&&!s.grid[ny*MW+nx];}
        if(open(gx,gy-1)){c.moveTo(x,y+inset);c.lineTo(x+cell,y+inset);}if(open(gx,gy+1)){c.moveTo(x,y+cell-inset);c.lineTo(x+cell,y+cell-inset);}
        if(open(gx-1,gy)){c.moveTo(x+inset,y);c.lineTo(x+inset,y+cell);}if(open(gx+1,gy)){c.moveTo(x+cell-inset,y);c.lineTo(x+cell-inset,y+cell);}
      });c.stroke();
    }
    function drawMaze(s){
      var c=s.ctx,h=viewHeight(s),xmas=xmasOn();if(xmas){c.fillStyle='#2a160c';c.fillRect(0,0,480,h);}else sky(s,'#151d3c','#2d234b');var cell=Math.min(23,(h-70)/MH),left=(480-MW*cell)/2,top=(h-MH*cell)/2+10;
      if(xmas)drawMazeXmasWalls(s,c,cell,left,top);else s.grid.forEach(function(w,i){var x=left+i%MW*cell,y=top+Math.floor(i/MW)*cell;if(w){round(c,x+1,y+1,cell-2,cell-2,4,'#465da7');round(c,x+3,y+3,cell-6,Math.max(1,cell*.17),2,'#819ce0');}else if(s.pellets[i])dot(c,x+cell/2,y+cell/2,s.pellets[i]===2?cell*(.22+Math.sin(s.elapsed*6)*.04):2,'#ffe6ac');});
      // The big pieces are cheese wedges.
      if(!xmas)s.grid.forEach(function(w,i){if(w||s.pellets[i]!==2)return;var x=left+(i%MW+.5)*cell,y=top+(Math.floor(i/MW)+.5)*cell,r=cell*(.36+Math.sin(s.elapsed*6)*.03);dot(c,x,y,r,'#151d3c');path(c,[[x-r,y+r*.6],[x+r,y+r*.6],[x+r,y-r*.15],[x-r,y+r*.2]],'#ffd34d');path(c,[[x-r,y+r*.2],[x+r,y-r*.15],[x+r*.35,y-r*.7]],'#ffe58a');dot(c,x+r*.35,y+r*.25,r*.16,'#d69b1f');dot(c,x-r*.3,y+r*.35,r*.11,'#d69b1f');});
      function at(p,draw){var q=mazePos(p);[-MW,0,MW].forEach(function(wrap){var x=left+(q.x+wrap+.5)*cell;if(x<left-cell||x>left+MW*cell+cell)return;c.save();c.translate(x,top+(q.y+.5)*cell);draw();c.restore();});}
      at(s.player,function(){var r=cell*.44,p=s.player,angle=Math.atan2(p.dy,p.dx),left=p.dx<0,wag=Math.sin(s.elapsed*12)*r*.25;
        c.rotate(left?angle-Math.PI:angle);if(left)c.scale(-1,1);
        c.strokeStyle='#e79aa8';c.lineWidth=1.8;c.lineCap='round';c.beginPath();c.moveTo(-r*.7,r*.1);c.quadraticCurveTo(-r*1.1,r*.1+wag,-r*1.35,-r*.2);c.stroke();
        oval(c,-r*.08,r*.08,r*.82,r*.6,'#c9cfdc');path(c,[[r*.3,-r*.42],[r*1.15,r*.12],[r*.35,r*.58]],'#c9cfdc');
        dot(c,-r*.12,-r*.52,r*.4,'#c9cfdc');dot(c,-r*.12,-r*.52,r*.22,'#f0a9b8');dot(c,r*.46,-r*.06,r*.13,'#26324d');dot(c,r*1.13,r*.12,r*.15,'#f0788c');
        if(xmas)xm.hat(c,r*.2,-r*.55,cell*.24);});
      s.ghosts.forEach(function(p,i){at(p,function(){var r=cell*.43,fright=s.elapsed<s.powerUntil,fur=fright?(s.powerUntil-s.elapsed<2&&Math.floor(s.elapsed*6)%2?'#ede7ce':'#496ec3'):['#e8934a','#9aa3b5','#8a6248','#e9dcc3'][i];
        path(c,[[-r,-r*.05],[-r*.88,-r*1.05],[-r*.22,-r*.62]],fur);path(c,[[r,-r*.05],[r*.88,-r*1.05],[r*.22,-r*.62]],fur);oval(c,0,r*.1,r,r*.86,fur);
        if(fright){dot(c,-r*.36,0,r*.13,'#fff');dot(c,r*.36,0,r*.13,'#fff');line(c,-r*.4,r*.55,0,r*.4,1.4,'#fff');line(c,0,r*.4,r*.4,r*.55,1.4,'#fff');}
        else{[-1,1].forEach(function(side){oval(c,side*r*.38,-r*.04,r*.24,r*.28,'#c9f06a');dot(c,side*r*.38+p.dx*r*.08,-r*.04+p.dy*r*.08,r*.11,'#26324d');line(c,side*r*.35,r*.42,side*r*1.15,r*.28,1,'#fff6e3');line(c,side*r*.35,r*.52,side*r*1.1,r*.62,1,'#fff6e3');});path(c,[[-r*.14,r*.28],[r*.14,r*.28],[0,r*.46]],'#f0788c');}
        if(xmas&&!fright)xm.hat(c,0,-r*.72,r*.62);});});
      text(c,'Labyrinth '+s.level+(s.elapsed<s.powerUntil?' · Kraft '+Math.ceil(s.powerUntil-s.elapsed)+' s':''),240,h-12,13,'#f9ddb4');banner(s);
    }

    // METEORS: wrapped inertial flight, auto fire, splitting rocks and safe respawn.
    function spawnRock(s,x,y,r,speed){
      var angle=Math.random()*Math.PI*2;s.rocks.push({x:x,y:y,r:r,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,angle:Math.random()*6,spin:(Math.random()-.5)*1.2,points:Array.from({length:10},function(){return .78+Math.random()*.22;})});
    }
    function asteroidWave(s){var h=viewHeight(s);for(var i=0;i<Math.min(10,3+s.wave);i++){var x=i%2?Math.random()*480:Math.random()<.5?15:465,y=i%2?Math.random()<.5?15:h-15:Math.random()*h;if(Math.hypot(delta(x,s.ship.x,480),delta(y,s.ship.y,h))<100)x=(x+240)%480;spawnRock(s,x,y,38,35+s.wave*5);}notice(s,'Welle '+s.wave);}
    function initAsteroid(s){s.wave=1;s.touchTarget=null;s.ship={x:240,y:viewHeight(s)/2,vx:0,vy:0,angle:-Math.PI/2};s.keys={left:false,right:false,up:false,fire:false};s.rocks=[];s.shots=[];s.sparks=[];s.shotIn=0;s.grace=2.5;asteroidWave(s);}
    function recoverAsteroid(s){
      var h=viewHeight(s),best={x:240,y:h/2,d:-1};for(var y=h*.2;y<h*.9;y+=h*.2)for(var x=80;x<450;x+=100){var d=Math.min.apply(null,s.rocks.map(function(r){return Math.hypot(delta(x,r.x,480),delta(y,r.y,h))-r.r;}).concat([999]));if(d>best.d)best={x:x,y:y,d:d};}
      s.touchTarget=null;s.ship={x:best.x,y:best.y,vx:0,vy:0,angle:-Math.PI/2};s.grace=s.elapsed+2.5;s.keys={left:false,right:false,up:false,fire:false};s.shots=[];
    }
    function updateAsteroid(s,dt){
      dt=tick(s,dt);if(!dt)return;var h=viewHeight(s),p=s.ship;
      if(s.touchTarget){var dx=s.touchTarget.x-p.x,dy=s.touchTarget.y-p.y;if(Math.hypot(dx,dy)>.5)p.angle=Math.atan2(dy,dx);}
      else p.angle+=((s.keys.right?1:0)-(s.keys.left?1:0))*3.6*dt;
      // Aim changes only the nose: thrust accelerates the existing velocity vector.
      if(s.touchTarget||s.keys.up){p.vx+=Math.cos(p.angle)*180*dt;p.vy+=Math.sin(p.angle)*180*dt;s.sparks.push({x:p.x-Math.cos(p.angle)*13,y:p.y-Math.sin(p.angle)*13,vx:-p.vx*.3,vy:-p.vy*.3,life:.25});}
      var speed=Math.hypot(p.vx,p.vy);if(speed>240){p.vx*=240/speed;p.vy*=240/speed;}p.vx*=Math.exp(-.12*dt);p.vy*=Math.exp(-.12*dt);p.x=(p.x+p.vx*dt+480)%480;p.y=(p.y+p.vy*dt+h)%h;
      s.shotIn-=dt;if(s.shotIn<=0){s.shotIn=s.keys.fire?.13:.25;s.shots.push({x:p.x+Math.cos(p.angle)*17,y:p.y+Math.sin(p.angle)*17,vx:Math.cos(p.angle)*440+p.vx,vy:Math.sin(p.angle)*440+p.vy,life:.95});}
      s.rocks.forEach(function(r){r.x=(r.x+r.vx*dt+480)%480;r.y=(r.y+r.vy*dt+h)%h;r.angle+=r.spin*dt;});
      s.shots.forEach(function(b){b.x=(b.x+b.vx*dt+480)%480;b.y=(b.y+b.vy*dt+h)%h;b.life-=dt;});
      for(var i=s.rocks.length-1;i>=0;i--){var r=s.rocks[i],shot=s.shots.find(function(b){return b.life>0&&Math.hypot(delta(b.x,r.x,480),delta(b.y,r.y,h))<r.r;});
        if(shot){shot.life=0;s.rocks.splice(i,1);s.score+=r.r>30?20:r.r>20?50:100;
          for(var j=0;j<8;j++){var angle=j*Math.PI/4;s.sparks.push({x:r.x,y:r.y,vx:Math.cos(angle)*65,vy:Math.sin(angle)*65,life:.45});}
          if(r.r>16){spawnRock(s,r.x,r.y,r.r*.6,Math.hypot(r.vx,r.vy)*1.25);spawnRock(s,r.x,r.y,r.r*.6,Math.hypot(r.vx,r.vy)*1.25);}
        }else if(s.elapsed>=s.grace&&Math.hypot(delta(p.x,r.x,480),delta(p.y,r.y,h))<r.r*.85+8){host.lose('asteroid','Meteor getroffen');return;}
      }
      s.shots=s.shots.filter(function(b){return b.life>0;});s.sparks.forEach(function(b){b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;});s.sparks=s.sparks.filter(function(b){return b.life>0;}).slice(-80);
      if(!s.rocks.length){s.wave++;asteroidWave(s);}
    }
    // Christmas: "Schneeball-Sturm im All". Icy snowballs instead of rocks, Santa's sleigh as
    // the ship (same pivot and size), little stars as shots and a bauble planet far away.
    // Rocks drift behind the line, so it needs its own dark strip.
    function caption(c,label,x,y,size,color){round(c,x-125,y-size-5,250,size+12,9,'rgba(10,16,40,.62)');text(c,label,x,y,size,color);}
    function drawAsteroidXmas(s){
      var c=s.ctx,h=viewHeight(s),t=s.elapsed,grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#0a1030');grad.addColorStop(1,'#1d1240');c.fillStyle=grad;c.fillRect(0,0,480,h);
      [[110,h*.3,140,'rgba(210,60,75,.10)'],[360,h*.7,170,'rgba(47,138,95,.12)'],[300,h*.2,120,'rgba(255,210,122,.07)']].forEach(function(n){var r=c.createRadialGradient(n[0],n[1],0,n[0],n[1],n[2]);r.addColorStop(0,n[3]);r.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=r;c.fillRect(n[0]-n[2],n[1]-n[2],n[2]*2,n[2]*2);});
      for(var i=0;i<80;i++){c.globalAlpha=.4+.4*Math.sin(xm.time(t)*1.5+i);dot(c,(i*137+19)%480,(i*193+47)%h,i%8===0?1.8:.8,i%3?'#cfe0ff':'#ffe2a0');}c.globalAlpha=.5;
      xm.bauble(c,396,h*.16,26,'#7c3a8a',{band:'#ffd27a'});c.strokeStyle='rgba(255,210,122,.6)';c.lineWidth=3;c.beginPath();c.ellipse(396,h*.16+2,44,9,-.25,-.3,Math.PI+.3);c.stroke();c.globalAlpha=1;
      s.rocks.forEach(function(r){[-480,0,480].forEach(function(xx){[-h,0,h].forEach(function(yy){var x=r.x+xx,y=r.y+yy;if(x+r.r<0||x-r.r>480||y+r.r<0||y-r.r>h)return;c.save();c.translate(x,y);c.rotate(r.angle);
        var points=r.points.map(function(v,i){var a=i/10*Math.PI*2;return [Math.cos(a)*r.r*v,Math.sin(a)*r.r*v];});
        var snow=c.createRadialGradient(-r.r*.3,-r.r*.3,r.r*.1,0,0,r.r);snow.addColorStop(0,'#ffffff');snow.addColorStop(.6,'#dbe9f7');snow.addColorStop(1,'#9fbfdf');
        c.fillStyle=snow;c.beginPath();points.forEach(function(p,i){var n=points[(i+1)%points.length],mx=(p[0]+n[0])/2*1.06,my=(p[1]+n[1])/2*1.06;if(!i)c.moveTo(p[0],p[1]);c.quadraticCurveTo(p[0],p[1],mx,my);});c.closePath();c.fill();
        c.strokeStyle='#7fa6cc';c.lineWidth=1.5;c.stroke();
        xm.flake(c,r.r*.25,r.r*.2,r.r*.22,'rgba(120,170,215,.7)',1.2);dot(c,-r.r*.3,r.r*.25,r.r*.08,'#ffffff');c.restore();});});});
      s.shots.forEach(function(b){xm.star(c,b.x,b.y,4.5,'#ffe08a',.45);});s.sparks.forEach(function(b){c.globalAlpha=Math.max(0,b.life/.45);dot(c,b.x,b.y,2,'#ffffff');c.globalAlpha=1;});
      if(s.touchTarget){c.strokeStyle='rgba(255,226,160,.65)';c.lineWidth=1.5;c.beginPath();c.arc(s.touchTarget.x,s.touchTarget.y,12,0,Math.PI*2);c.stroke();dot(c,s.touchTarget.x,s.touchTarget.y,2,'#ffe2a0');}
      var p=s.ship;c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.scale(1.15,1.15);
      if(s.touchTarget||s.keys.up){for(var k=0;k<5;k++){var back=-14-k*5-Math.sin(t*35+k)*2;c.globalAlpha=1-k*.18;xm.star(c,back,Math.sin(t*20+k)*3,3.5-k*.4,k%2?'#ffd27a':'#ffffff',.45);}c.globalAlpha=1;}
      // A reindeer in front shows the heading; the sleigh with presents follows.
      var gallop=Math.sin(xm.time(t)*14)*2;c.strokeStyle='#ffd27a';c.lineWidth=1;c.beginPath();c.moveTo(1,-1);c.lineTo(10,0);c.stroke();
      c.fillStyle='#9a6a45';c.beginPath();c.ellipse(14,0,6,3.6,0,0,Math.PI*2);c.fill();c.fillRect(9,2,1.6,4+gallop);c.fillRect(17,2,1.6,4-gallop);c.fillRect(9,-6-gallop,1.6,4+gallop);c.fillRect(17,-6+gallop,1.6,4-gallop);
      c.beginPath();c.ellipse(21,0,3.6,2.8,0,0,Math.PI*2);c.fill();c.strokeStyle='#6b4a2f';c.lineWidth=1.2;c.beginPath();c.moveTo(20,-2);c.lineTo(18,-7);c.lineTo(15,-8);c.moveTo(20,2);c.lineTo(18,7);c.lineTo(15,8);c.stroke();
      dot(c,24.5,0,1.9,'#ff3048');
      c.strokeStyle='#ffd27a';c.lineWidth=1.6;c.beginPath();c.moveTo(-14,7);c.lineTo(1,7);c.quadraticCurveTo(6,7,5,2);c.stroke();
      path(c,[[-14,-6],[-1,-6],[3,0],[0,5],[-14,5]],'#d23c4b');c.fillStyle='#ffd27a';c.fillRect(-14,-1,15,1.6);
      xm.gift(c,-13,-12,7,7,'#2f8a5f','#ffd27a',{bow:false});xm.gift(c,-6,-10,5,5,'#6cc4ff','#ffffff',{bow:false});
      if(s.elapsed<s.grace){c.strokeStyle='#ffe2a0';c.lineWidth=1.5;c.beginPath();c.arc(0,0,24,0,Math.PI*2);c.stroke();}c.restore();
      caption(c,'Welle '+s.wave+' · Automatisches Feuer',240,h-15,13,'#e6edff');banner(s);
    }
    function drawAsteroid(s){
      if(xmasOn()){drawAsteroidXmas(s);return;}
      var c=s.ctx,h=viewHeight(s);sky(s,'#111a36','#30203e');for(var i=0;i<80;i++)dot(c,(i*137+19)%480,(i*193+47)%h,i%8===0?1.8:.8,i%3?'#a5c2d8':'#f0d39c');
      s.rocks.forEach(function(r){[-480,0,480].forEach(function(xx){[-h,0,h].forEach(function(yy){var x=r.x+xx,y=r.y+yy;if(x+r.r<0||x-r.r>480||y+r.r<0||y-r.r>h)return;c.save();c.translate(x,y);c.rotate(r.angle);var points=r.points.map(function(v,i){var a=i/10*Math.PI*2;return [Math.cos(a)*r.r*v,Math.sin(a)*r.r*v];});c.globalAlpha=.28;dot(c,0,0,r.r*1.18,'#ff9a3d');c.globalAlpha=1;path(c,points,'#8a4b36');c.strokeStyle='#ffb45c';c.lineWidth=2.5;c.stroke();dot(c,-r.r*.25,-r.r*.17,r.r*.2,'#5f2f25');dot(c,r.r*.3,r.r*.26,r.r*.15,'#5f2f25');dot(c,r.r*.22,-r.r*.34,r.r*.09,'#ffd27a');c.restore();});});});
      s.shots.forEach(function(b){dot(c,b.x,b.y,3,'#ffe6a0');});s.sparks.forEach(function(b){c.globalAlpha=Math.max(0,b.life/.45);dot(c,b.x,b.y,2,'#f2b76b');});c.globalAlpha=1;
      if(s.touchTarget){c.strokeStyle='rgba(144,226,229,.65)';c.lineWidth=1.5;c.beginPath();c.arc(s.touchTarget.x,s.touchTarget.y,12,0,Math.PI*2);c.stroke();dot(c,s.touchTarget.x,s.touchTarget.y,2,'#b7eee8');}
      var p=s.ship;c.save();c.translate(p.x,p.y);c.rotate(p.angle);if(s.touchTarget||s.keys.up)path(c,[[-13,-5],[-25-Math.sin(s.elapsed*35)*6,0],[-13,5]],'#ffb347');path(c,[[-6,-7],[-16,-14],[-13,-4]],'#e0525f');path(c,[[-6,7],[-16,14],[-13,4]],'#e0525f');round(c,-14,-7,23,14,6,'#f4f6fb');path(c,[[7,-7],[19,0],[7,7]],'#e0525f');dot(c,1,0,4.2,'#3d6fb4');dot(c,.2,-1,1.4,'#cfe8ff');if(s.elapsed<s.grace){c.strokeStyle='#76d6dc';c.lineWidth=1.5;c.beginPath();c.arc(0,0,24,0,Math.PI*2);c.stroke();}c.restore();
      caption(c,'Welle '+s.wave+' · Automatisches Feuer',240,h-15,13,'#d5d6e7');banner(s);
    }
    // The three tabletop games share a fixed 480 × 640 world.
    function line(c,x,y,xx,yy,width,color){
      c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';
      c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
    }
    function wallBounce(ball,x,y,xx,yy,radius,restitution){
      var dx=xx-x,dy=yy-y;
      var t=clamp(((ball.x-x)*dx+(ball.y-y)*dy)/(dx*dx+dy*dy||1),0,1);
      var nx=ball.x-x-t*dx,ny=ball.y-y-t*dy,d=Math.hypot(nx,ny);
      if(d>=radius)return false;
      if(d<.0001){nx=0;ny=-1;}else{nx/=d;ny/=d;}
      ball.x+=nx*(radius-d);ball.y+=ny*(radius-d);
      var speed=ball.vx*nx+ball.vy*ny;
      if(speed>=0)return false;
      ball.vx-=(1+restitution)*speed*nx;ball.vy-=(1+restitution)*speed*ny;return true;
    }
    function sideRails(b,margin,top){
      if(b.x<margin){b.x=margin;b.vx=Math.abs(b.vx)*.84;}
      if(b.x>480-margin){b.x=480-margin;b.vx=-Math.abs(b.vx)*.84;}
      if(b.y<top){b.y=top;b.vy=Math.abs(b.vy)*.84;}
    }

    // The same outlines and obstacles drive ball collisions and course artwork.
    var courses=[
      {name:'Mühlenhof',tee:[205,520],cup:[345,150],outline:[[80,560],[52,480],[62,330],[122,275],[95,180],[160,102],[369,102],[427,164],[420,262],[323,306],[356,492],[310,560]],rails:[[126,314,192,317],[278,306,324,301]],mill:[236,307],sand:[296,405],route:[[75,355,1]]},
      {name:'Die Sprungschanze',tee:[236,518],cup:[242,146],outline:[[135,567],[92,484],[132,338],[86,265],[124,119],[231,94],[371,130],[391,242],[340,347],[384,483],[324,567]],rails:[],jump:[236,363],bar:[119,307,356,307],sand:[329,475]},
      {name:'Burg Falkenstein',tee:[114,507],cup:[336,152],outline:[[52,558],[48,295],[165,263],[165,126],[402,101],[431,310],[298,336],[308,537],[203,574]],rails:[[173,272,246,273],[297,299,415,277]],tunnel:[[110,335],[327,229]],sand:[204,474]},
      {name:'Die Steilkurve',tee:[110,521],cup:[359,503],outline:[[50,566],[43,237],[73,149],[148,99],[333,98],[406,152],[438,233],[429,563],[303,565],[306,265],[270,216],[202,214],[160,260],[172,565]],rails:[],sand:[350,322],route:[[85,160],[395,185]]},
      {name:'Glockenspiel',tee:[240,522],cup:[234,143],outline:[[151,564],[60,449],[95,334],[56,231],[135,114],[337,110],[426,223],[380,345],[419,449],[320,564]],rails:[],pins:[[170,264],[305,264],[240,341],[156,418],[322,418]],sand:[104,337]},
      {name:'Der Brückensteg',tee:[130,524],cup:[330,159],outline:[[52,562],[50,390],[168,355],[170,284],[61,258],[73,142],[166,98],[370,104],[423,174],[401,253],[276,286],[275,355],[417,399],[421,535],[331,570]],rails:[[86,437,167,419],[282,208,360,227]],bridge:true,sand:[315,467]}
    ];
    // A forgiving cup: it catches a ball within 20 units when it is not faster than 400.
    var CUP_CAPTURE=20;
    function golfCourse(s){
      var course=courses[(s.hole-1)%courses.length];
      s.ball={x:course.tee[0],y:course.tee[1],vx:0,vy:0};
      // A course with a route starts aimed along it.
      s.strokes=0;s.power=360;s.aim=Math.atan2(course.cup[1]-s.ball.y,course.cup[0]-s.ball.x);
      if(course.route)aimAlongRoute(s,course);
      s.drag=null;s.rolling=false;s.air=0;s.portalLock=false;
    }
    function legDistance(p,a,b){
      var dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((p.x-a[0])*dx+(p.y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
      return Math.hypot(p.x-a[0]-t*dx,p.y-a[1]-t*dy);
    }
    // The route guide: the points still ahead of the ball on its way tee, route, cup.
    // It ends (one point left, the cup) once the ball is past the last route point.
    function routeAhead(course,b){
      var pts=[course.tee].concat(course.route,[course.cup]),leg=0,best=1e9;
      for(var i=0;i<pts.length-1;i++){var d=legDistance(b,pts[i],pts[i+1]);if(d<best-1e-6){best=d;leg=i;}}
      return pts.slice(leg+1);
    }
    // At rest on a course with a route, aim and power are offered for the next leg (the cup after the last point) (the player may change them).
    // A route point flagged 1 is a bank: the ball has to go on past it, so the power covers the way beyond.
    function aimAlongRoute(s,course){
      var ahead=routeAhead(course,s.ball);
      var to=ahead[0],dx=to[0]-s.ball.x,dy=to[1]-s.ball.y,reach=Math.hypot(dx,dy);
      if(ahead.length<2){s.aim=Math.atan2(dy,dx);s.power=clamp(Math.sqrt(380*reach+40000),80,720);return;}
      if(to[2])reach+=.6*Math.hypot(ahead[1][0]-to[0],ahead[1][1]-to[1]);
      s.aim=Math.atan2(dy,dx);s.power=clamp(Math.sqrt(380*reach*1.1),80,720);
    }
    function drawRoute(c,course,b,xmas){
      var ahead=routeAhead(course,b);
      if(ahead.length<2)return;
      var from=[b.x,b.y];
      ahead.forEach(function(to,leg){
        var dx=to[0]-from[0],dy=to[1]-from[1],len=Math.hypot(dx,dy),ux=dx/(len||1),uy=dy/(len||1);
        var fill=leg?'rgba(255,255,255,.55)':'#fff',edge=xmas?(leg?'rgba(40,80,130,.45)':'#284f80'):leg?'rgba(31,90,61,.4)':'#1f5a3d';
        for(var d=24;d<len-14;d+=15){dot(c,from[0]+ux*d,from[1]+uy*d,3.8,edge);dot(c,from[0]+ux*d,from[1]+uy*d,2.5,fill);}
        if(leg<ahead.length-1&&len>20){
          var tx=to[0],ty=to[1],nx=-uy,ny=ux;
          path(c,[[tx+ux*13,ty+uy*13],[tx-ux*8+nx*10,ty-uy*8+ny*10],[tx-ux*8-nx*10,ty-uy*8-ny*10]],edge);
          path(c,[[tx+ux*9,ty+uy*9],[tx-ux*6+nx*7,ty-uy*6+ny*7],[tx-ux*6-nx*7,ty-uy*6-ny*7]],fill);
        }
        from=to;
      });
    }
    function millBar(s,m){
      var dx=46*Math.cos(s.elapsed*1.8),dy=46*Math.sin(s.elapsed*1.8);
      return [m[0]-dx,m[1]-dy,m[0]+dx,m[1]+dy];
    }
    function golfShot(s){
      if(s.rolling||!begin('golf'))return;
      s.ball.vx=Math.cos(s.aim)*s.power;s.ball.vy=Math.sin(s.aim)*s.power;
      s.rolling=true;s.strokes++;s.drag=null;
    }
    function golfAction(s,a){
      if(s.rolling)return;
      if(a==='fire')golfShot(s);
      if(a==='left'||a==='right')s.aim+=(a==='left'?-1:1)*Math.PI/36;
      if(a==='up'||a==='down')s.power=clamp(s.power+(a==='up'?45:-45),80,720);
    }
    function golfPointer(s,phase,p){
      if(s.rolling)return;
      if(phase==='down'){s.drag=p;return;}
      if(!s.drag)return;
      if(phase==='cancel'){s.drag=null;return;}
      var dx=s.drag.x-p.x,dy=s.drag.y-p.y,d=Math.hypot(dx,dy);
      if(d>=5){s.aim=Math.atan2(dy,dx);s.power=clamp(d*5,80,720);}
      if(phase==='up'){s.drag=null;if(d>=5)golfShot(s);}
    }
    function updateGolf(s,dt){
      dt=tick(s,dt);if(!dt||!s.rolling)return;
      var course=courses[(s.hole-1)%courses.length],b=s.ball;
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      course.outline.forEach(function(p,i,points){
        var q=points[(i+1)%points.length];wallBounce(b,p[0],p[1],q[0],q[1],9,.84);
      });
      function collide(r){wallBounce(b,r[0],r[1],r[2],r[3],11,.85);}
      course.rails.forEach(collide);
      if(course.mill){
        var arm=millBar(s,course.mill),mx=course.mill[0],my=course.mill[1];
        collide(arm);collide([mx+my-arm[1],my+arm[0]-mx,mx+my-arm[3],my+arm[2]-mx]);
      }
      if(course.pins)course.pins.forEach(function(p){wallBounce(b,p[0],p[1],p[0],p[1],22,.92);});
      s.air=Math.max(0,s.air-dt);
      if(course.jump&&Math.abs(b.x-course.jump[0])<34&&Math.abs(b.y-course.jump[1])<15&&b.vy<-150)s.air=.52;
      if(course.bar&&!s.air)collide(course.bar);
      if(course.tunnel){
        var inlet=course.tunnel[0],out=course.tunnel[1];
        if(!s.portalLock&&Math.hypot(b.x-inlet[0],b.y-inlet[1])<20){
          b.x=out[0];b.y=out[1]-8;b.vx=12;b.vy=-135;s.portalLock=true;notice(s,'Burgtunnel!');
        }else if(s.portalLock&&Math.hypot(b.x-out[0],b.y-out[1])>40)s.portalLock=false;
      }
      var sand=Math.hypot((b.x-course.sand[0])/57,(b.y-course.sand[1])/37)<1;
      var speed=Math.hypot(b.vx,b.vy),factor=Math.max(0,1-(sand?550:190)*dt/(speed||1));
      b.vx*=factor;b.vy*=factor;
      if(Math.hypot(b.x-course.cup[0],b.y-course.cup[1])<CUP_CAPTURE&&speed<400){
        s.score+=Math.max(25,175-25*s.strokes);s.hole++;golfCourse(s);notice(s,'Eingelocht!');return;
      }
      if(speed*factor<6){
        b.vx=b.vy=0;s.rolling=false;
        if(course.route)aimAlongRoute(s,course);
        if(s.strokes>=6)host.lose('golf','Sechs Schläge gespielt');
      }
    }
    function drawGolf(s){
      var c=s.ctx,course=courses[(s.hole-1)%courses.length],b=s.ball,xmas=xmasOn();
      if(xmas){
        // Christmas: "Eisbahn-Golf bei Nacht". Same geometry; ice, powder snow and candy rails.
        var night=c.createLinearGradient(0,0,0,640);night.addColorStop(0,'#13234a');night.addColorStop(1,'#1f3558');c.fillStyle=night;c.fillRect(0,0,480,640);
        for(var i=0;i<68;i++){var tx=(i*163+21)%480,ty=80+(i*137)%510;dot(c,tx+3,ty+5,12+i%9,'#0f1d3a');dot(c,tx,ty,11+i%9,i%2?'#1f4f52':'#255c5c');dot(c,tx-3,ty-4,6+i%6,'#e8f1fb');}
        path(c,course.outline,'#cfeaf5');c.strokeStyle='#ffffff';c.lineWidth=12;c.lineJoin='round';c.stroke();c.strokeStyle='#a7c4dc';c.lineWidth=2;c.stroke();
        c.save();c.clip();for(var k=-560;k<500;k+=66)path(c,[[k,90],[k+18,90],[k+466,575],[k+448,575]],'rgba(255,255,255,.35)');
        for(var sc=0;sc<26;sc++){c.strokeStyle='rgba(120,170,210,.35)';c.lineWidth=1;c.beginPath();var sx=(sc*97)%480,sy=100+(sc*61)%460;c.arc(sx,sy,18+sc%5*9,.3+sc,1.4+sc);c.stroke();}
        c.save();c.translate(course.sand[0],course.sand[1]);c.scale(1,.64);dot(c,0,3,49,'#b8cde0');dot(c,0,-3,46,'#fbfdff');
        for(var j=0;j<30;j++){var ang=j*2.4,rad=Math.sqrt(j)*7;dot(c,Math.cos(ang)*rad,Math.sin(ang)*rad,1.2,j%3?'#dce8f4':'#ffffff');}c.restore();c.restore();
      }else{
      sky(s,'#143835','#214b42');
      // Tree crowns, stone edging and fairway stripes are anchored to the landscape.
      for(var i=0;i<68;i++){
        var tx=(i*163+21)%480,ty=80+(i*137)%510;
        dot(c,tx+3,ty+5,13+i%9,'#173d34');dot(c,tx,ty,12+i%9,i%2?'#306a52':'#42755a');
        dot(c,tx-4,ty-5,6+i%6,'#548164');
      }
      path(c,course.outline,'#81bf80');c.strokeStyle='#e2ca98';c.lineWidth=10;c.lineJoin='round';c.stroke();
      c.save();c.clip();for(var k=-560;k<500;k+=66)path(c,[[k,90],[k+32,90],[k+480,575],[k+448,575]],'#88c686');
      c.save();c.translate(course.sand[0],course.sand[1]);c.scale(1,.64);dot(c,0,0,49,'#bfad70');dot(c,0,-3,46,'#ead593');
      for(var j=0;j<42;j++){var ang=j*2.4,rad=Math.sqrt(j)*6;dot(c,Math.cos(ang)*rad,Math.sin(ang)*rad,1.4,'#cfb879');}c.restore();c.restore();
      }
      function rail(r){if(xmas){line(c,r[0],r[1]+4,r[2],r[3]+4,11,'#5a6f8c');line(c,r[0],r[1],r[2],r[3],9,'#fff6e3');if(c.setLineDash){c.setLineDash([5,6]);line(c,r[0],r[1],r[2],r[3],9,'#d23c4b');c.setLineDash([]);}return;}line(c,r[0],r[1]+4,r[2],r[3]+4,11,'#536a4c');line(c,r[0],r[1],r[2],r[3],9,'#e7dcc0');}
      course.rails.forEach(rail);
      if(course.mill){
        var m=course.mill;
        path(c,[[m[0]-19,m[1]+15],[m[0]-12,m[1]-35],[m[0]+12,m[1]-35],[m[0]+19,m[1]+15]],'#f1cc96');
        path(c,[[m[0]-22,m[1]-29],[m[0],m[1]-54],[m[0]+22,m[1]-29]],'#9e5046');if(xmas)path(c,[[m[0]-20,m[1]-33],[m[0],m[1]-54],[m[0]+20,m[1]-33],[m[0]+8,m[1]-37],[m[0],m[1]-33],[m[0]-9,m[1]-38]],'#f7fbff');
        c.save();c.translate(m[0],m[1]);c.rotate(s.elapsed*1.8);
        for(var sail=0;sail<4;sail++){
          line(c,0,0,46,0,3,'#855e43');path(c,[[13,0],[44,0],[41,-8],[16,-7]],'#ffedb7');
          for(var slat=20;slat<=39;slat+=6)line(c,slat,-6,slat,0,1,'#b68b59');
          c.rotate(Math.PI/2);
        }
        dot(c,0,0,6,'#86523a');c.restore();
      }
      if(course.jump){
        var jx=course.jump[0],jy=course.jump[1];path(c,[[jx-35,jy+25],[jx+35,jy+25],[jx+28,jy-17],[jx-28,jy-17]],'#cb905d');
        for(var n=0;n<4;n++)line(c,jx-21,jy+17-n*8,jx+21,jy+17-n*8,3,'#f5d596');
        rail(course.bar);text(c,'↑',jx,jy+8,23,'#fff');
      }
      if(course.tunnel)course.tunnel.forEach(function(p){
        round(c,p[0]-29,p[1]-28,58,40,5,xmas?'#e6eff8':'#827e80');dot(c,p[0],p[1],18,xmas?'#1d3150':'#26373a');
        for(var i=0;i<4;i++)round(c,p[0]-30+i*16,p[1]-37,12,14,2,'#c9bdb0');
      });
      if(course.bridge)for(var plank=0;plank<9;plank++)line(c,173,279+plank*10,272,279+plank*10,9,plank%2?'#ba895f':'#ce9e6e');
      if(course.pins)course.pins.forEach(function(p,i){if(xmas){dot(c,p[0]+2,p[1]+3,15,'rgba(40,60,90,.35)');xm.bauble(c,p[0],p[1],14,['#d23c4b','#2f8a5f','#f0a03c','#7c3a8a'][i%4],{band:'#ffd27a',cap:false});return;}dot(c,p[0]+2,p[1]+3,16,'#587957');dot(c,p[0],p[1],14,'#a77238');dot(c,p[0]-2,p[1]-3,10,'#f1c962');dot(c,p[0]-4,p[1]-6,4,'#fff1ad');});
      if(course.route&&!s.rolling)drawRoute(c,course,b,xmas);
      var x=course.cup[0],y=course.cup[1];dot(c,x,y,CUP_CAPTURE-2,xmas?'#1d3150':'#284b3b');
      if(xmas){line(c,x,y,x,y-47,4,'#fff6e3');if(c.setLineDash){c.setLineDash([4,4]);line(c,x,y,x,y-47,4,'#d23c4b');c.setLineDash([]);}path(c,[[x,y-47],[x+27,y-39],[x,y-32]],'#2f8a5f');xm.star(c,x+9,y-40,4,'#ffd27a',.45);}
      else{line(c,x,y,x,y-47,3,'#fff8db');path(c,[[x,y-47],[x+27,y-39],[x,y-32]],'#df574e');}
      if(!s.rolling){
        var reach=s.power/6;
        line(c,b.x,b.y,b.x+Math.cos(s.aim)*reach,b.y+Math.sin(s.aim)*reach,3,xmas?'#d23c4b':'#fffbce');
      }
      var lift=s.air?12*Math.sin(Math.PI*s.air/.52):0;
      if(xmas){dot(c,b.x+2,b.y+3,8,'rgba(40,70,110,.4)');dot(c,b.x,b.y-lift,8,'#d1202f');dot(c,b.x-2.5,b.y-lift-3,2.6,'#ff9aa4');}
      else{dot(c,b.x+2,b.y+3,8,'#547d59');dot(c,b.x,b.y-lift,8,'#fffdf3');}
      text(c,course.name,240,53,25,'#fff2cc');
      text(c,'Bahn '+s.hole+' · Schlag '+Math.min(6,s.strokes+1)+'/6 · Kraft '+Math.round(s.power/720*100)+' %',240,612,17,'#e0edce');banner(s);
    }

    var catchTypes={
      pearl:{value:30,r:14,weight:275},chest:{value:100,r:20,weight:137},
      crown:{value:200,r:18,weight:145},
      // Rubbish: every junk spot on the sea floor refills with another of these.
      boot:{value:-500,r:18,weight:180,name:'Ein alter Stiefel'},can:{value:-500,r:13,weight:235,name:'Eine leere Dose'},
      sneaker:{value:-500,r:17,weight:200,name:'Ein löchriger Turnschuh'},bike:{value:-500,r:25,weight:110,name:'Ein altes Fahrrad'},
      tire:{value:-500,r:19,weight:135,name:'Ein Autoreifen'},toilet:{value:-500,r:18,weight:140,name:'Eine Kloschüssel'},
      sock:{value:-500,r:15,weight:260,name:'Eine stinkige Socke'},undies:{value:-500,r:16,weight:255,name:'Eine Unterhose'},
      gnome:{value:-500,r:16,weight:170,name:'Ein Gartenzwerg'},tv:{value:-500,r:20,weight:120,name:'Ein alter Fernseher'}
    };
    var junkKinds=Object.keys(catchTypes).filter(function(k){return catchTypes[k].value<0;});
    // A kind that is not lying around yet, so the floor stays varied.
    function junkKind(s,except){
      var used=s.treasures.map(function(t){return t.type;}).concat(except||[]);
      var free=junkKinds.filter(function(k){return used.indexOf(k)<0;});
      return free[Math.floor(Math.random()*free.length)];
    }
    function junkAt(s,type,x,y){s.treasures.push({type:type,junk:true,x:x,y:y,home:x,r:catchTypes[type].r,readyAt:0,facing:1});}
    // The depth sets the largest possible size, not the size itself: small fish swim everywhere.
    // size scales the drawing, factor the lane's points, weight is the reel-in speed.
    var fishSizes={
      S:{size:1,factor:1,weight:285,pace:1},M:{size:1.45,factor:2,weight:215,pace:1},
      L:{size:2,factor:3,weight:150,pace:1.4},XL:{size:2.8,factor:5,weight:105,pace:1.8}
    };
    // One fish per lane. glide is its speed on screen (slower when deeper),
    // sizes the order in which it returns after being caught.
    var fishLanes=[
      {depth:152,points:10,glide:140,sizes:['S'],body:'#ffb35c',fin:'#e47138'},
      {depth:220,points:20,glide:108,sizes:['M','S'],body:'#f2d45c',fin:'#d99a2b'},
      {depth:288,points:30,glide:82,sizes:['S','M'],body:'#67cfc1',fin:'#e9a661'},
      {depth:356,points:40,glide:66,sizes:['M','S'],body:'#7fb2f0',fin:'#4d7fd0'},
      {depth:424,points:50,glide:54,sizes:['L','S','M','XL'],body:'#b99af0',fin:'#8662c9'},
      {depth:492,points:60,glide:42,sizes:['XL','M','XL','S'],body:'#f08a86',fin:'#c24f62'}
    ];
    function grow(fish){
      var kind=fish.sizes[fish.turn%fish.sizes.length],form=fishSizes[kind];
      fish.kind=kind;fish.pace=form.pace;fish.size=form.size;fish.weight=form.weight;fish.value=fish.points*form.factor;
    }
    var HOOK_REST=24; // line length of the reeled-in hook below the rod tip
    function fillSeabed(s){
      s.treasures=fishLanes.map(function(lane,i){
        var fish={type:'fish',x:240,y:lane.depth,seed:i*1.7,turn:0,readyAt:0,facing:Math.cos(i*1.7)>=0?1:-1};
        Object.keys(lane).forEach(function(key){fish[key]=lane[key];});
        grow(fish);
        return fish;
      });
      ['pearl','boot','chest','can','pearl'].forEach(function(type,i){
        var x=55+i*92,y=538+i%2*20;
        if(catchTypes[type].value<0)junkAt(s,type,x,y);
        else s.treasures.push({type:type,x:x,y:y,home:x,r:catchTypes[type].r,readyAt:0,facing:1});
      });
      // A second, higher row of rubbish.
      [101,193,285,377].forEach(function(x,i){junkAt(s,junkKind(s),x,505+i%2*5);});
      // At the start the fish are already spread across the water.
      s.treasures.forEach(function(t){if(t.type==='fish')t.x=240+(236-30*t.size)*Math.sin(t.seed);});
      s.crab={x:240,y:550,readyAt:0};s.delivered=0;
      s.streak=0;s.swarm=false;s.bonusMs=0;s.timeEnd=180;
      s.shark=null;s.sharkAt=30;s.sharks=0;s.gold=null;s.goldAt=18;s.golds=0;
      s.wish=null;s.wishAt=wishPause();
    }
    // Wish fish: the card top right shows a lane fish (colour and its points). 1 to 5 seconds later
    // that fish crosses the water once, glowing; caught it brings 1000 points. The crossing takes
    // 2.5 s in the top lane and 5 s in the bottom lane, linearly in between.
    // When it has left the picture or was hooked the card goes, and a new one comes 10 to 20 seconds later.
    var WISH_VALUE=1000,WISH_SIZE=1.2,WISH_FROM=-40,WISH_TO=530,WISH_PATH=WISH_TO-WISH_FROM;
    function wishSeconds(depth){var top=fishLanes[0].depth,bottom=fishLanes[fishLanes.length-1].depth;return (3+3*(depth-top)/(bottom-top))/1.2;}
    function wishPause(){return 10+Math.random()*10;}
    function wishEvents(s,now,dt){
      if(!s.wish){
        if(now<s.wishAt)return;
        s.wish={lane:fishLanes[Math.floor(Math.random()*fishLanes.length)],swimAt:now+1+Math.random()*4,fish:null};
        sound('coin');notice(s,'Wunschfisch oben rechts: +'+WISH_VALUE);return;
      }
      var wish=s.wish,lane=wish.lane;
      if(!wish.fish){
        if(now<wish.swimAt)return;
        var dir=Math.random()<.5?1:-1;
        wish.fish={type:'fish',wish:true,value:WISH_VALUE,label:String(lane.points),size:WISH_SIZE,weight:230,readyAt:0,
          facing:dir,x:dir>0?WISH_FROM:WISH_TO-10,depth:lane.depth,y:lane.depth,glide:WISH_PATH/wishSeconds(lane.depth),body:lane.body,fin:lane.fin};
      }
      var fish=wish.fish;fish.x+=fish.facing*fish.glide*dt;fish.y=fish.depth+8*Math.sin(now*2.2);
      if(fish.x<WISH_FROM-10||fish.x>WISH_TO)endWish(s,now);
    }
    function endWish(s,now){s.wish=null;s.wishAt=now+wishPause();}
    // Catches in a row without a miss, rubbish or shark: 3rd and 4th count double, then triple.
    function streakFactor(streak){return streak>=4?3:streak>=2?2:1;}
    function cargoDrop(cargo){return cargo.size?11*cargo.size:12;}
    // Shark, golden fish and final swarm follow a fixed schedule in active seconds.
    function grabEvents(s,dt){
      var now=s.elapsed;
      if(!s.swarm&&s.timeEnd+s.bonusMs/1000-now<=30){
        s.swarm=true;sound('jackpot');notice(s,'Fischschwarm! Alles zählt doppelt');
        [170,232,294,348,402,455,508].forEach(function(depth,i){
          var fish={type:'fish',x:240,y:depth,depth:depth,seed:i*2.3+.8,turn:0,readyAt:0,facing:1,
            swarmFish:true,points:15+i*6,glide:190-i*20,sizes:i%3===2?['M','S']:['S'],body:fishLanes[i%fishLanes.length].body,fin:fishLanes[i%fishLanes.length].fin};
          grow(fish);enterFrom(fish,i%2?-1:1,i*12);s.treasures.push(fish);
        });
      }
      wishEvents(s,now,dt);
      if(now>=s.goldAt&&!s.gold){
        var dir=s.golds%2?-1:1;
        s.gold={type:'fish',gold:true,label:'+10s',value:50,size:1.2,weight:230,readyAt:0,facing:dir,
          x:dir>0?-30:510,depth:[330,420,270,380][s.golds%4],body:'#ffd23f',fin:'#f59e1b'};
        s.gold.y=s.gold.depth;s.golds++;s.goldAt=now+40;sound('coin');notice(s,'Ein Goldfisch!');
      }
      if(s.gold){
        var gold=s.gold;gold.x+=gold.facing*78*dt;gold.y=gold.depth+16*Math.sin(now*3);
        if(gold.x<-40||gold.x>520)s.gold=null;
      }
      if(now>=s.sharkAt&&!s.shark&&s.phase!=='fight'){
        var way=s.sharks%2?1:-1;
        s.shark={x:way>0?-90:570,y:[300,240,380,270][s.sharks%4],dir:way,warn:1.6};
        s.sharks++;s.sharkAt=now+22;sound('shark');notice(s,'Achtung, Hai!');
      }
      var shark=s.shark;if(!shark)return;
      if(shark.warn>0){shark.warn-=dt;return;}
      if(!shark.turned&&s.cargo&&shark.dir*(hookTip(s).x-shark.x)<-60){
        shark.turned=true;shark.turn=SHARK_TURN;shark.dir=-shark.dir;sound('shark');notice(s,'Der Hai dreht um!');
      }
      shark.turn=Math.max(0,(shark.turn||0)-dt);
      shark.x+=shark.dir*140*sharkFacing(shark)*dt;
      huntPrey(s,shark,dt);
      if(shark.x<-100||shark.x>580)s.shark=null;
    }
    // 1 while swimming straight; during the turn it runs from -1 (old heading) to 1 (new one).
    var SHARK_TURN=.4;
    function sharkFacing(shark){return 1-2*(shark.turn||0)/SHARK_TURN;}
    // Besides that one turn the shark keeps its heading, but it steers up and down while it swims: straight at a hooked
    // catch, otherwise searching through the depths.
    function huntPrey(s,shark,dt){
      var p=hookTip(s),ahead=shark.dir*(p.x-shark.x)>-60,target,speed;
      if(s.cargo&&ahead){target=p.y+cargoDrop(s.cargo);speed=120;}
      else{target=330+170*Math.sin(s.elapsed*2.1);speed=75;}
      var step=clamp(target-shark.y,-speed*dt,speed*dt),y=clamp(shark.y+step,120,535);
      shark.vy=(y-shark.y)/dt;shark.y=y;
    }
    function sharkBite(s){
      var shark=s.shark,cargo=s.cargo;if(!shark||shark.warn>0||!cargo)return;
      var p=hookTip(s);
      if(Math.pow((p.x-shark.x)/70,2)+Math.pow((p.y+cargoDrop(cargo)-shark.y)/34,2)>=1)return;
      cargo.readyAt=s.elapsed+3.5;if(cargo.sizes)enterFrom(cargo,-cargo.facing,0);s.cargo=null;s.streak=0;sound('shark');notice(s,'Der Hai hat deine Beute geschnappt!');
    }
    // The hook can catch the shark itself. Then it is a fight: the shark swims off at once, the shortest way
    // out of the picture, and takes the line along. Taps at 4 Hz or faster reel it in (a fully run out line
    // takes 10 s, a shorter one proportionally less), slower ones only hold it; after 0.6 s without a tap it
    // pulls again.
    var SHARK_VALUE=2000,SHARK_LOSS=1000,SHARK_REEL=(474-HOOK_REST)/10,SHARK_PULL=70,TAP_GAP=1/4,TAP_IDLE=.6;
    function sharkHooked(shark,p){return shark.warn<=0&&shark.x>20&&shark.x<460&&Math.pow((p.x-shark.x)/58,2)+Math.pow((p.y-shark.y)/24,2)<1;}
    // Puts the hook (the shark's mouth) at a point of the water.
    function moveHook(s,x,y){s.angle=Math.atan2(x-240,y-95);s.length=Math.hypot(x-240,y-95);}
    function pictureBottom(s){var extra=Math.max(0,viewHeight(s)-640);return 640+extra-Math.round(extra/2);}
    // The nearest way out: left, right or down.
    function escapeWay(s,p){
      var left=p.x,right=480-p.x,down=pictureBottom(s)-p.y;
      return down<Math.min(left,right)?[0,1]:left<right?[-1,0]:[1,0];
    }
    function hookShark(s,p){
      s.shark=null;s.cargo={type:'shark'};s.phase='fight';moveHook(s,p.x,p.y);
      s.fight={lastTap:-9,prevTap:-9,way:escapeWay(s,p)};sound('shark');notice(s,'Hai am Haken! +'+SHARK_VALUE);
    }
    function tapFight(s){s.fight.prevTap=s.fight.lastTap;s.fight.lastTap=s.elapsed;}
    function endFight(s,points){
      s.score+=points;s.fight=null;resetHook(s);s.sharkAt=Math.max(s.sharkAt,s.elapsed+10);
      if(points>0){s.streak++;s.delivered++;sound('jackpot');notice(s,'Hai gefangen! +'+points+' Punkte');}
      else{s.streak=0;sound('shark');notice(s,'Der Hai ist weg! −'+(-points)+' Punkte');}
    }
    function fightShark(s,dt){
      var f=s.fight,p=hookTip(s),idle=s.elapsed-f.lastTap;
      f.way=escapeWay(s,p);
      if(idle>=TAP_IDLE){
        var x=p.x+f.way[0]*SHARK_PULL*dt,y=p.y+f.way[1]*SHARK_PULL*dt;moveHook(s,x,y);
        if(x<-20||x>500||y>pictureBottom(s)+20)endFight(s,-SHARK_LOSS);
      }else if(idle<=TAP_GAP&&f.lastTap-f.prevTap<=TAP_GAP+.02){
        s.length-=SHARK_REEL*dt;
        if(s.length<=HOOK_REST)endFight(s,SHARK_VALUE);
      }
    }
    // Straight lanes with a turn at the edge; a fish outside the picture keeps heading inwards.
    function swim(t,now,dt){
      var margin=4+30*t.size;
      t.x+=t.facing*t.glide*(t.pace||1)*dt;t.y=t.depth+10/t.size*Math.sin(now*1.6+t.seed);
      if((t.facing>0&&t.x>480-margin)||(t.facing<0&&t.x<margin))t.facing=-t.facing;
    }
    // Put a fish just outside one side so that it swims into the picture.
    function enterFrom(t,side,behind){
      t.facing=side;t.x=side>0?-32*t.size-behind:480+32*t.size+behind;
    }
    // Fish are hit on their drawn body (an ellipse), everything else on a circle.
    function hooked(t,p){
      if(t.type!=='fish')return Math.hypot(t.x-p.x,t.y-p.y)<t.r+8;
      return Math.pow((t.x-p.x)/(22*t.size+5),2)+Math.pow((t.y-p.y)/(11*t.size+6),2)<1;
    }
    // A bought time extension ends the swarm; it returns for the new last 30 seconds.
    function extendGrab(s,seconds){
      s.timeEnd=s.elapsed+seconds-s.bonusMs/1000;s.swarm=false;
      s.treasures=s.treasures.filter(function(t){return !t.swarmFish||t===s.cargo;});
    }
    function resetHook(s){s.phase='swing';s.length=HOOK_REST;s.cargo=null;s.fight=null;}
    function hookTip(s){return {x:240+Math.sin(s.angle)*s.length,y:89+(s.cargo?6:0)+Math.cos(s.angle)*s.length};}
    function updateGrab(s,dt){
      dt=tick(s,dt);if(!dt)return;
      var now=s.elapsed;
      s.treasures.forEach(function(t){if(t.type==='fish'&&t.readyAt<=now)swim(t,now,dt);});
      s.crab.x=240+174*Math.sin(now*.468);
      grabEvents(s,dt);
      if(s.phase==='swing'){s.angle=Math.sin(now*1.46)*1.07;return;}
      if(s.phase==='fight'){fightShark(s,dt);return;}
      if(s.phase==='out'){
        s.length+=365*dt;var p=hookTip(s);
        if(s.shark&&sharkHooked(s.shark,p)){hookShark(s,p);return;}
        var wished=s.wish&&s.wish.fish,target=wished&&hooked(wished,p)?wished:s.gold&&hooked(s.gold,p)?s.gold:s.treasures.find(function(t){return t.readyAt<=now&&hooked(t,p);});
        if(target){s.cargo=target;target.readyAt=Infinity;if(target===s.gold)s.gold=null;if(target===wished)endWish(s,now);}
        else if(now>=s.crab.readyAt&&Math.hypot(p.x-s.crab.x,p.y-(s.crab.y-26))<26){
          s.cargo={type:'crown'};s.crab.readyAt=now+13;
        }
        if(s.cargo||p.y>568||p.x<14||p.x>466)s.phase='in';
      }else{
        s.length-=dt*(s.cargo?(s.cargo.weight||catchTypes[s.cargo.type].weight):440);
        sharkBite(s);
        if(s.length<=HOOK_REST){
          var cargo=s.cargo;resetHook(s);if(!cargo){s.streak=0;return;}
          var base=cargo.type==='fish'?cargo.value:catchTypes[cargo.type].value;
          var factor=base>0&&!cargo.wish?streakFactor(s.streak)*(s.swarm?2:1):1,value=base*factor;
          s.score+=value;s.streak=base>0?s.streak+1:0;
          // Big fish take longer to come back.
          cargo.readyAt=now+Math.max(3.5,cargo.type==='fish'?base/20:0);
          if(cargo.type==='fish'){if(cargo.sizes){cargo.turn++;grow(cargo);enterFrom(cargo,-cargo.facing,0);}}
          else if(cargo.type!=='crown')cargo.x=clamp(cargo.home+Math.sin(now)*33,32,448);
          var junk=base<0&&catchTypes[cargo.type].name;
          if(cargo.junk){cargo.type=junkKind(s,cargo.type);cargo.r=catchTypes[cargo.type].r;}
          if(value>0)s.delivered++;
          notice(s,(junk?junk+': ':value>0?'+':'')+value+' Punkte'+(factor>1?' (×'+factor+')':''));
          if(cargo.wish){sound('jackpot');notice(s,'Wunschfisch gefangen! +'+value+' Punkte');}
          else if(cargo.gold&&s.bonusMs<30000){s.bonusMs+=10000;sound('jackpot');notice(s,'Goldfisch! +'+value+' Punkte · +10 Sekunden');}
          else if(value>0)sound('coin');
        }
      }
    }
    function oval(c,x,y,rx,ry,color){
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
    }
    function reefCatch(c,type,x,y,facing,time,fish,double){
      c.save();c.translate(x,y);
      if(type==='fish'){
        var k=fish.size,fin=fish.fin;
        c.save();c.scale((facing||1)*k,k);
        path(c,[[-12,0],[-30,-12+Math.sin(time*8/k)*3],[-27,12]],fin);
        path(c,[[-8,-6],[1,-16],[9,-8]],fin);
        oval(c,0,0,22,11,fish.body);oval(c,1,5,13,4,'rgba(255,255,255,.4)');
        path(c,[[2,5],[7,13],[-5,9]],fin);dot(c,13,-3,3.5,'#fffae5');dot(c,14,-3,1.7,'#26394a');
        c.restore();
        // The points sit on the body and are never mirrored.
        var size=Math.max(12,Math.round(10*k)),tx=-4*k*(facing||1),ty=size*.36;
        var label=fish.label||String(fish.value*(double?2:1));
        text(c,label,tx+1,ty+1.5,size,'#1d3049');text(c,label,tx,ty,size,'#fff');
      }else if(type==='boot'){
        path(c,[[-12,-19],[4,-17],[2,1],[17,6],[17,13],[-17,13]],'#986e4e');line(c,-16,13,17,13,5,'#443f3a');line(c,-12,-17,4,-16,5,'#d7a877');
      }else if(type==='can'){
        c.rotate(.32);round(c,-10,-15,20,30,4,'#a8bec0');round(c,-10,-7,20,13,2,'#bc6457');oval(c,0,-14,10,4,'#d5dfd4');oval(c,2,-14,5,1.6,'#46646b');
      }else if(type==='sneaker'){
        path(c,[[-19,8],[-18,-9],[-7,-9],[0,-1],[18,3],[19,10],[-19,10]],'#d9534f');line(c,-19,12,19,12,5,'#f4f1e6');
        line(c,-6,-4,2,-6,2,'#fff');line(c,-2,0,6,-2,2,'#fff');dot(c,11,6,3.5,'#402a2a');dot(c,-12,-2,3,'#fff');
      }else if(type==='bike'){
        c.rotate(-.12);c.strokeStyle='#3d3a40';c.lineWidth=4;
        [-18,19].forEach(function(px){c.beginPath();c.arc(px,7,13,0,Math.PI*2);c.stroke();line(c,px-9,-2,px+9,16,1,'#b9c2c4');line(c,px-9,16,px+9,-2,1,'#b9c2c4');});
        [[-18,7,-6,-10],[-6,-10,1,8],[1,8,-18,7],[1,8,12,-11],[-6,-10,12,-11],[12,-11,19,7]].forEach(function(r){line(c,r[0],r[1],r[2],r[3],3.5,'#c7663a');});
        line(c,-6,-10,-7,-15,3,'#c7663a');line(c,-13,-15,-2,-15,5,'#2b2a2e');line(c,12,-11,10,-19,3,'#8f979a');line(c,10,-19,18,-18,3.5,'#8f979a');
      }else if(type==='tire'){
        dot(c,0,0,20,'#2c2c31');dot(c,0,0,10,'#8b9497');dot(c,0,0,6,'#4d8a86');
        for(var t=0;t<8;t++){var a=t*Math.PI/4;line(c,Math.cos(a)*14,Math.sin(a)*14,Math.cos(a)*19,Math.sin(a)*19,3,'#55565e');}
        dot(c,-13,-13,4,'#6aa36f');
      }else if(type==='toilet'){
        round(c,-17,-20,13,24,3,'#eef3f2');round(c,-18,-22,15,5,2,'#cfdbdc');
        path(c,[[-8,-1],[18,-1],[13,10],[4,13],[6,19],[-12,19],[-8,10]],'#f7fbfa');oval(c,5,-2,15,5,'#c9d8da');oval(c,5,-2,10,2.8,'#4f8f8c');
        dot(c,-13,-14,1.8,'#8a989a');
      }else if(type==='sock'){
        c.rotate(.2);path(c,[[-9,-18],[5,-18],[4,2],[15,8],[12,16],[0,15],[-9,6]],'#7fb46b');
        [-12,-6,0].forEach(function(py){line(c,-9,py,4,py,3,'#f3e6b5');});dot(c,9,11,3,'#e8b7a0');
        c.strokeStyle='#cfe58a';c.lineWidth=1.5;[-6,3,11].forEach(function(px){c.beginPath();c.moveTo(px,-21);c.quadraticCurveTo(px+5,-26,px,-31);c.stroke();});
      }else if(type==='undies'){
        path(c,[[-19,-11],[19,-11],[15,5],[5,13],[0,4],[-5,13],[-15,5]],'#f4f1ea');line(c,-18,-9,18,-9,4,'#6c8fd4');
        [[-10,-1],[9,0],[0,-3]].forEach(function(h){dot(c,h[0]-2,h[1],2.6,'#e2556e');dot(c,h[0]+2,h[1],2.6,'#e2556e');path(c,[[h[0]-4.4,h[1]+.8],[h[0]+4.4,h[1]+.8],[h[0],h[1]+5.5]],'#e2556e');});
      }else if(type==='gnome'){
        path(c,[[-11,19],[-8,3],[8,3],[11,19]],'#3f78b5');line(c,-11,19,-3,19,5,'#4a3526');line(c,3,19,11,19,5,'#4a3526');
        dot(c,0,-3,8,'#f2c29b');path(c,[[-9,-1],[9,-1],[0,14]],'#f7f7f2');dot(c,0,-1,3,'#e0917a');dot(c,-3,-5,1.4,'#26394a');dot(c,3,-5,1.4,'#26394a');
        path(c,[[-10,-7],[10,-7],[3,-25]],'#d63b45');
      }else if(type==='tv'){
        line(c,-4,-13,-14,-25,2,'#c9ced0');line(c,4,-13,13,-24,2,'#c9ced0');
        round(c,-20,-14,40,30,6,'#8a5a3c');round(c,-16,-10,25,22,5,'#5d7d86');line(c,-11,-5,-2,3,2,'#d9f2f0');line(c,-2,3,-6,8,2,'#d9f2f0');
        dot(c,14,-5,2.5,'#f3d59a');dot(c,14,4,2.5,'#f3d59a');line(c,-12,19,-8,16,3,'#4a3526');line(c,12,19,8,16,3,'#4a3526');
      }else if(type==='pearl'){
        path(c,[[-16,3],[-11,-7],[-3,-2],[3,-10],[13,-5],[17,3],[5,12],[-6,12]],'#ca90aa');
        oval(c,0,4,14,5,'#f1c9ca');dot(c,0,0,8,'#fff1df');dot(c,-2,-3,2,'#fff');
      }else{
        if(type==='crown'){c.shadowColor='#ffc550';c.shadowBlur=10;}
        round(c,-17,-12,34,24,5,'#9d5336');round(c,-17,-10,34,8,3,'#da9153');
        [-10,9].forEach(function(px){line(c,px,-11,px,10,4,'#f3cd67');});
        round(c,-3,-3,7,8,2,'#fff09c');if(type==='crown')dot(c,1,-7,5,'#7ae3d5');
      }
      c.restore();
    }
    function paintShark(c,shark,time){
      if(shark.warn>0){
        if(Math.floor(time*6)%2)return;
        var wx=shark.dir>0?24:456;dot(c,wx,shark.y,17,'#d9534f');text(c,'!',wx,shark.y+9,26,'#fff');return;
      }
      var face=sharkFacing(shark);c.save();c.translate(shark.x,shark.y);c.scale(shark.dir*(face<0?-1:1)*Math.max(.25,Math.abs(face)),1);c.rotate(Math.atan2(shark.vy||0,220));
      sharkBody(c,time);
      c.restore();
    }
    function sharkBody(c,time){
      path(c,[[-48,0],[-78,-24+Math.sin(time*9)*4],[-66,0],[-76,18]],'#5b6b7c');
      path(c,[[-12,-16],[2,-42],[18,-15]],'#5b6b7c');
      oval(c,0,0,56,20,'#6f8193');oval(c,6,8,44,10,'#dfe6ea');
      path(c,[[-4,10],[4,32],[16,11]],'#5b6b7c');
      dot(c,35,-6,4,'#fff');dot(c,36,-6,2,'#14202c');
      path(c,[[24,7],[52,3],[40,14]],'#7d2630');
      for(var i=0;i<4;i++)path(c,[[28+i*6,7-i*.6],[31+i*6,12-i*.6],[34+i*6,6-i*.6]],'#fff');
    }
    // The hooked shark thrashes with its mouth on the hook and its head towards its way out.
    function paintHooked(c,p,way,time){
      c.save();c.translate(p.x,p.y);
      if(way[0]<0)c.scale(-1,1);else if(way[1])c.rotate(Math.PI/2);
      c.rotate(Math.sin(time*14)*.13);c.translate(-45,-8);sharkBody(c,time);c.restore();
    }
    // Top left in the water and see-through, so the shark stays visible; red while it pulls the line out.
    function paintTapHint(c,s){
      var pulling=s.elapsed-s.fight.lastTap>=TAP_IDLE,pulse=.5+.5*Math.sin(s.elapsed*14);
      c.save();c.translate(92,156);c.scale(1+.07*pulse,1+.07*pulse);
      round(c,-78,-22,156,38,13,pulling?'rgba(217,52,47,.42)':'rgba(16,57,86,.34)');
      c.globalAlpha=.7;text(c,'Tippen!!!!',0,6,26,pulse>.5?'#ffe27a':'#fff');c.restore();
    }
    // The wish fish shines: light that fades out without any edge, plus a few sparks in its wake.
    function wishGlow(c,fish,time){
      var pulse=.5+.5*Math.sin(time*6),r=(52+8*pulse)*fish.size,light=c.createRadialGradient(fish.x,fish.y,4,fish.x,fish.y,r);
      light.addColorStop(0,'rgba(255,246,180,.95)');light.addColorStop(.35,'rgba(255,208,70,.55)');light.addColorStop(1,'rgba(255,190,40,0)');
      c.save();c.globalCompositeOperation='lighter';dot(c,fish.x,fish.y,r,light);
      for(var i=1;i<=6;i++){
        var sx=fish.x-fish.facing*(24+i*13)*fish.size,sy=fish.y+Math.sin(time*9+i*2.1)*13,len=(7-i)*(.7+.3*Math.sin(time*14+i));
        line(c,sx-len,sy,sx+len,sy,1.6,'#ffe98a');line(c,sx,sy-len,sx,sy+len,1.6,'#ffe98a');
      }
      c.restore();
    }
    function paintWish(c,wish,time){
      var lane=wish.lane,card={label:String(lane.points),size:.85,body:lane.body,fin:lane.fin};
      // The card sits below the message pill; its rim pulses in the fish's colour.
      c.save();c.shadowColor=lane.body;c.shadowBlur=8+6*Math.sin(time*4);round(c,401,43,76,47,14,lane.body);c.restore();
      round(c,404,46,70,41,12,'rgba(16,57,86,.92)');
      text(c,'+'+WISH_VALUE,439,57,10,'#ffe27a');
      reefCatch(c,'fish',441,73,1,time,card);
      var fish=wish.fish;if(!fish)return;
      wishGlow(c,fish,time);
      c.save();c.shadowColor='#fff2a0';c.shadowBlur=30;
      reefCatch(c,'fish',fish.x,fish.y,fish.facing,time,fish);c.restore();
    }
    // On tall screens the 480 × 640 world sits in the middle; the sky grows above it and the sand below.
    function drawGrab(s){
      var c=s.ctx,extra=Math.max(0,viewHeight(s)-640),top=Math.round(extra/2),low=extra-top;
      c.save();c.translate(0,top);paintGrab(s,top,low);c.restore();
    }
    function paintGrab(s,top,low){
      var c=s.ctx,p=hookTip(s),time=s.elapsed,xmas=xmasOn();if(xmas){var sea=c.createLinearGradient(0,0,0,640);sea.addColorStop(0,'#3d7fa0');sea.addColorStop(1,'#0b2440');c.fillStyle=sea;c.fillRect(0,0,480,640);}else sky({ctx:c,viewHeight:640,elapsed:s.elapsed,canvas:s.canvas},'#67cbbf','#103956');
      // Sunlit shallows fade into blue silhouettes and a warmer foreground reef.
      for(var i=0;i<5;i++){
        var rx=i*132-95+Math.sin(time*.22+i)*12;
        path(c,[[rx,82],[rx+37,82],[rx+137,445],[rx+60,445]],'rgba(216,255,210,.08)');
      }
      for(var layer=0;layer<2;layer++){
        var edge=[[0,640+low]];
        for(var x=0;x<=480;x+=12)edge.push([x,523+layer*54+Math.sin(x*.018+layer)*16+Math.sin(x*.052)*5]);
        edge.push([480,640+low]);path(c,edge,layer?'#bc9972':'#327476');
      }
      for(var i=0;i<25;i++){
        var x=(i*77)%482,y=570+Math.sin(x*.018+1)*16;
        for(var j=0;j<3;j++){
          var h=13+(i*11+j*13)%31,w=Math.sin(time*.9+i+j)*4;
          c.strokeStyle=i%3===0?'#d98272':'#478b79';c.lineWidth=i%3===0?5:3;c.lineCap='round';
          c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+j*4-6,y-h*.5,x+j*5-5+w,y-h);c.stroke();
        }
      }
      for(var i=0;i<22;i++){
        var y=530-(time*(8+i%4)+i*73)%415;var x=(i*97+5*Math.sin(time*.8+i)+480)%480;
        c.strokeStyle='rgba(188,241,225,.39)';c.lineWidth=1.2;c.beginPath();c.arc(x,y,2+i%4,0,7);c.stroke();
      }
      // A sunken hull and sea fans give the middle distance its own silhouette.
      c.save();c.translate(84,512);c.rotate(-.22);
      path(c,[[-52,-5],[38,-8],[29,5],[-28,11]],'#376268');
      for(var rib=0;rib<5;rib++)line(c,-32+rib*13,3,-38+rib*14,-12-rib%2*8,4,'#477176');
      line(c,-4,1,-6,-54,4,'#436c71');line(c,-6,-46,30,-4,1,'#68908f');c.restore();
      for(var i=0;i<16;i++){
        var px=(i*101+11)%480,py=581+Math.sin(px*.018+1)*15+i%3*4;
        oval(c,px,py,5+i%5,2+i%3,'#947d65');
      }
      // The extra sand below the world: ripples, pebbles and a few shells, all fixed.
      if(low>0){
        for(var rip=0;rip*26<low;rip++){c.strokeStyle='rgba(122,92,60,.35)';c.lineWidth=2;c.beginPath();for(var rx2=0;rx2<=480;rx2+=16){var ry2=652+rip*26+Math.sin(rx2*.03+rip*1.7)*4;if(rx2)c.lineTo(rx2,ry2);else c.moveTo(rx2,ry2);}c.stroke();}
        for(var pb=0;pb<Math.round(low/6);pb++){var bx=(pb*137+29)%480,by=640+(pb*53+17)%Math.max(1,low);oval(c,bx,by,2+pb%4,1+pb%3,pb%3?'#a88a64':'#d8c09a');}
        for(var sh=0;sh*90<low-20;sh++){var hx=(sh*173+70)%440+20,hy=665+sh*90;c.save();c.translate(hx,hy);c.rotate(sh%2?.4:-.3);path(c,[[-9,4],[0,-8],[9,4]],'#f1d9c4');for(var rib2=-1;rib2<=1;rib2++)line(c,0,-7,rib2*6,3,1,'#c99f86');c.restore();}
      }
      if(xmas){
        // Sunken presents and a kelp "Christmas tree" hung with glowing pearls.
        xm.gift(c,300,560,26,20,'#a52634','#e7c46e',{bow:false});xm.gift(c,322,566,18,14,'#2a6f68','#e7c46e',{bow:false});xm.gift(c,30,572,20,16,'#7c3a8a','#e7c46e',{bow:false});
        c.strokeStyle='#2f6f5a';c.lineWidth=4;c.lineCap='round';for(var br=0;br<5;br++){var by=560-br*16,half=26-br*5,sway=Math.sin(xm.time(time)*.9+br)*3;c.beginPath();c.moveTo(420-half+sway,by);c.quadraticCurveTo(420+sway,by-10,420+half+sway,by);c.stroke();}
        line(c,420,575,420,480,3,'#2f6f5a');for(var pearl=0;pearl<8;pearl++){var gl=.5+.5*Math.sin(xm.time(time)*2.4+pearl);c.globalAlpha=.3*gl;dot(c,420+Math.sin(pearl*2.1)*18,560-pearl*10,6,xm.lights[pearl%6]);c.globalAlpha=1;dot(c,420+Math.sin(pearl*2.1)*18,560-pearl*10,2.3,xm.lights[pearl%6]);}
        xm.star(c,420,474,7,'#ffd27a',.45);
      }
      // A wooden fishing skiff, brass reel and bent rod share the line's anchor.
      var air=c.createLinearGradient(0,-top,0,91);air.addColorStop(0,xmas?'#0f1a44':'#7ccbd6');air.addColorStop(top/(top+91),xmas?'#18275a':'#95d8dc');air.addColorStop(1,xmas?'#6d7fb8':'#f8deb0');
      c.fillStyle=air;c.fillRect(0,-top,480,88+top);
      if(xmas){for(var st=0;st<24+Math.round(top/6);st++){c.globalAlpha=.4+.4*Math.sin(xm.time(time)*2+st);c.fillStyle='#eef2ff';c.fillRect((st*67+5)%480,(st*23+3)%(55+top)-top,1.4,1.4);}c.globalAlpha=1;dot(c,369,31,15,'#f6efd2');dot(c,364,27,2.5,'#e2d9b8');}
      else if(top>0)for(var cl=0;cl*70<top;cl++){var cx2=(cl*157+60)%420+30,cy2=-top+30+cl*70;c.globalAlpha=.7;oval(c,cx2,cy2,34,9,'#ffffff');oval(c,cx2+18,cy2-6,20,9,'#ffffff');c.globalAlpha=1;}
      else dot(c,369,31,18,'#ffe8a7');
      path(c,[[0,84],[40,63],[72,70],[123,44],[192,83],[280,87],[360,66],[415,74],[480,48],[480,91],[0,91]],xmas?'#dfe9f5':'#79a99e');
      if(xmas){[[230,82,28],[300,84,20],[440,70,24]].forEach(function(f){xm.fir(c,f[0],f[1],f[2],{color:'#1f5a52',snowColor:'#f4f9ff'});});c.save();c.beginPath();c.rect(0,-top,480,88+top);c.clip();c.translate(0,-top);xm.snow(c,480,88+top,time,22+Math.round(top/4),{speed:14,size:.8});c.restore();}
      line(c,0,89,480,89,5,xmas?'#eef7ff':'#c0ead5');
      if(xmas)[[210,86,30],[330,87,22],[420,86,36]].forEach(function(f){var bob=Math.sin(xm.time(time)*1.2+f[0])*1.2;path(c,[[f[0]-f[2],f[1]+bob],[f[0]-f[2]+6,f[1]-5+bob],[f[0]+f[2]-4,f[1]-6+bob],[f[0]+f[2],f[1]+bob],[f[0]+f[2]-8,f[1]+4+bob],[f[0]-f[2]+5,f[1]+4+bob]],'#f4fbff');});
      path(c,[[24,64],[191,63],[171,86],[65,89],[40,80]],'#8b5142');line(c,27,64,187,64,6,'#ebc897');
      if(xmas)xm.string(c,xm.sag(30,66,184,66,6,9),time,{r:2.6,wire:'#3b2a20'});
      round(c,66,40,46,22,4,'#ab7250');round(c,72,45,14,10,2,'#77b9b9');round(c,91,45,14,10,2,'#77b9b9');
      c.strokeStyle='#404f50';c.lineWidth=4;c.beginPath();c.moveTo(138,65);c.quadraticCurveTo(213,s.cargo?13:0,240,s.cargo?95:89);c.stroke();
      line(c,135,68,154,52,6,'#bb8556');line(c,138,65,151,54,2,'#f3d3a1');
      dot(c,147,61,9,'#514b44');dot(c,147,61,6,'#dbac68');dot(c,147,61,2,'#fff0bc');
      line(c,240,s.cargo?95:89,p.x,p.y,2,'#c4e4d4');
      c.save();c.translate(p.x,p.y);c.rotate(-s.angle*.65);line(c,0,-3,0,10,3,'#e9d4a4');
      c.strokeStyle='#f0e1be';c.lineWidth=3;c.beginPath();c.arc(-5,10,5,0,Math.PI);c.stroke();path(c,[[-12,9],[-9,3],[-7,10]],'#fff0ce');c.restore();
      [false,true].forEach(function(fish){s.treasures.forEach(function(t){if((t.type==='fish')===fish&&t.readyAt<=time)reefCatch(c,t.type,t.x,t.y,t.facing,time,t,s.swarm);});});
      if(s.gold){
        c.save();c.shadowColor='#fff3a0';c.shadowBlur=18;oval(c,s.gold.x,s.gold.y,27,15,'rgba(255,230,120,.5)');c.restore();
        reefCatch(c,'fish',s.gold.x,s.gold.y,s.gold.facing,time,s.gold);
      }
      if(s.wish)paintWish(c,s.wish,time);
      var cx=s.crab.x,cy=s.crab.y;
      for(var i=0;i<3;i++)[-1,1].forEach(function(dir){
        var foot=cy+8+Math.sin(time*7+i)*4;
        line(c,cx+dir*10,cy+2,cx+dir*(19+i*4),foot,3,'#e57850');
      });
      oval(c,cx,cy,18,10,'#e48050');[-1,1].forEach(function(dir){dot(c,cx+dir*22,cy-6,6,'#ef9161');dot(c,cx+dir*7,cy-9,3,'#443e39');});
      if(xmas)xm.hat(c,cx-2,cy-9,8);
      if(time>=s.crab.readyAt)reefCatch(c,'crown',cx,cy-25,1,time);
      if(s.fight)paintHooked(c,p,s.fight.way,time);
      else if(s.cargo)reefCatch(c,s.cargo.type,p.x,p.y+cargoDrop(s.cargo),1,time,s.cargo,s.swarm);
      if(s.shark)paintShark(c,s.shark,time);
      if(s.fight)paintTapHint(c,s);
      if(streakFactor(s.streak)>1){round(c,378,98,92,28,14,'#d9534f');text(c,'SERIE ×'+streakFactor(s.streak),424,117,14,'#fff');}
      if(s.swarm){round(c,10,98,118,28,14,'#f0a63a');text(c,'SCHWARM ×2',69,117,14,'#2a2320');}
      text(c,'Tief unten: dicke Fische · Krabbe +200 · Müll −500',240,611,16,'#352f2e');
      // A dark pill keeps messages readable against the bright sky.
      if(s.notice&&time<s.notice.until)round(c,70,13,340,28,14,'rgba(16,57,86,.88)');
      banner(s);
    }
    // A pinball table is plain data plus its artwork; the engine below reads s.table.
    // Collisions and drawing use the same coordinates (world width 480, y grows downwards).
    var orbitColors=['#ffb340','#35e0b8','#c77dff'],planetNames=['Mars','Saturn','Neptun'];
    function glowLine(c,r,color,core){
      line(c,r[0],r[1],r[2],r[3],22,color);line(c,r[0],r[1],r[2],r[3],12,'#10163a');line(c,r[0],r[1],r[2],r[3],5,core);
    }
    var pinTables={orbit:{
      help:'Triff Planeten in allen drei Farben, dann öffnet sich oben der Hyperraum. Jeder Sprung bringt dich zum nächsten Ziel; nach Mars, Saturn und Neptun gibt es den Galaxie-Jackpot. Schieß oben die Münzreihe ab: gelb 25, grün 50, lila 100 Punkte.',
      // Orbital Express: continuous world coordinates, three decks, two-way scrolling.
      name:'Orbit-Express',height:1510,drain:1470,
      spawn:[127,1240],launch:0, // launch = index of the route that serves the ball
      flippers:[{y:1350,x:106,len:124,color:'#ff4f9a'},{y:824,x:96,len:112,color:'#2fd6ff'},{y:402,x:104,len:87,color:'#ffd23f'}],
      bumpers:[[105,1050],[375,1040],[240,975],[70,610],[410,610],[405,515],[179,227],[319,195]],
      rails:[[24,1203,106,1350],[456,1203,374,1350],[24,740,96,824],[456,740,384,824],
        [24,333,104,402],[456,333,376,402],[88,1132,130,1195],[392,1132,350,1195]],
      funnel:46,
      // needsLamps: only open once all three bumper lamps are lit; riding it clears them.
      routes:[
        {name:'Startrampe',color:'#53dfce',points:[[127,1240],[18,1040],[38,732],[146,698]],time:.92,exit:[195,-340],pointsWon:90},
        {name:'Ionenröhre',color:'#9e92ff',inner:'#665c95',core:'#8a81ba',points:[[371,924],[461,761],[464,379],[327,289]],time:1.12,exit:[-245,-230],pointsWon:140},
        {name:'Sonnenorbit',color:'#fbbd60',points:[[104,487],[22,279],[42,68],[239,113]],time:.98,exit:[272,115],pointsWon:160},
        {name:'Hyperraum',color:'#fa8cad',needsLamps:true,points:[[232,170],[464,109],[450,491],[319,696]],time:1.25,exit:[-240,220],pointsWon:250}
      ],
      coinY:84,saveLamp:[240,1432],
      skin:{
        sky:['#03020c','#1b0b36'],frame:['#aebbe0','#0b0f2a'],banner:'#2a1458',ballRim:'#ffffff',side:'#1d4a8a',post:{r:13,height:18,color:'#39437c',rim:'#8f9bd6'},
        rail:function(c,r){glowLine(c,r,'rgba(47,214,255,.28)','#8ff0ff');},
        // Ringed planets in the three lamp colours; a collected colour keeps a halo.
        bumper:function(c,p,i,glow,s){
          var color=orbitColors[i%3],got=s.lamps[i%3];
          if(got||glow)dot(c,p[0],p[1],glow?39:34+2*Math.sin(s.elapsed*5),glow?'rgba(255,255,255,.55)':'rgba(255,255,255,.2)');
          dot(c,p[0],p[1],27,color);oval(c,p[0]+5,p[1]+6,18,15,'rgba(30,10,60,.28)');dot(c,p[0]-9,p[1]-9,8,'rgba(255,255,255,.5)');
          c.strokeStyle=got?'#ffffff':'#d9c9ff';c.lineWidth=4;c.beginPath();c.ellipse(p[0],p[1]+2,37,10,-.32,-.25,Math.PI+.25);c.stroke();
        },
        // Open energy tubes with travelling chevrons; the hyperspace gate swirls when open.
        route:function(c,route,open,funnel,s){
          var p=route.points,tint=open?route.color:'#59607f';
          function stroke(width,color){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(p[0][0],p[0][1]);c.bezierCurveTo(p[1][0],p[1][1],p[2][0],p[2][1],p[3][0],p[3][1]);c.stroke();}
          c.globalAlpha=open?.22:.12;stroke(36,tint);c.globalAlpha=1;
          for(var i=0;i<11;i++){
            var u=(i+(open?s.elapsed*.9%1:0))/11,pos=ridePoint(route,u),ahead=ridePoint(route,u+.01),a=Math.atan2(ahead[1]-pos[1],ahead[0]-pos[0]);
            [-1,1].forEach(function(side){line(c,pos[0],pos[1],pos[0]-13*Math.cos(a+side*.8),pos[1]-13*Math.sin(a+side*.8),4,tint);});
          }
          var e=p[0],spin=open?s.elapsed*4:0;
          dot(c,e[0],e[1],funnel*.62,'#05030f');
          for(var k=0;k<3;k++){c.strokeStyle=tint;c.lineWidth=4;c.beginPath();c.arc(e[0],e[1],funnel*.62-k*8,spin*(k+1)+k*2,spin*(k+1)+k*2+4);c.stroke();}
        }
      },
      art:function(c){
        var wash=c.createLinearGradient(0,0,0,this.height);
        wash.addColorStop(0,'#2b1160');wash.addColorStop(.5,'#0c1445');wash.addColorStop(1,'#3a0f4f');
        round(c,25,45,430,this.height-78,26,wash);
        [[110,300,95,'255,79,154'],[380,640,120,'47,214,255'],[130,1000,110,'199,125,255'],[350,1280,100,'255,179,64']].forEach(function(n){
          for(var k=0;k<4;k++)dot(c,n[0],n[1],n[2]*(1-k*.22),'rgba('+n[3]+',.05)');
        });
        for(var i=0;i<220;i++)dot(c,32+i*191%417,60+i*193%1380,i%11===0?2.4:1.1,i%4===0?'#ffffff':'#8f9bd6');
        [[60,130],[420,260],[300,860],[75,1290],[410,1080]].forEach(function(v){line(c,v[0]-9,v[1],v[0]+9,v[1],2,'#fff');line(c,v[0],v[1]-9,v[0],v[1]+9,2,'#fff');});
        // The three destinations: Neptune on top, Saturn in the middle, Mars below.
        dot(c,190,327,34,'#3f6dff');oval(c,190,316,32,6,'#6f97ff');text(c,'NEPTUN',190,380,13,'#b9ccff');
        dot(c,253,752,46,'#e8c07a');oval(c,253,742,44,6,'#c99a52');
        c.strokeStyle='#ffe2ac';c.lineWidth=7;c.beginPath();c.ellipse(253,756,76,17,-.28,-.3,Math.PI+.3);c.stroke();text(c,'SATURN',253,820,13,'#ffe2ac');
        dot(c,240,1285,40,'#e2603c');dot(c,226,1274,9,'#b8432a');dot(c,255,1298,7,'#b8432a');text(c,'MARS',240,1342,13,'#ffb199');
        round(c,150,1142,180,34,17,'#10163a');text(c,'ORBIT-EXPRESS',240,1165,17,'#8ff0ff');
      },
      reset:function(s){s.planets=0;s.cheer=0;},
      ridden:function(s,index){
        if(!this.routes[index].needsLamps)return;
        if(++s.planets<3)notice(s,'Hyperraum! Ankunft: '+planetNames[s.planets-1]);
        else{s.planets=0;s.cheer=s.elapsed+3;s.score+=1000;notice(s,'GALAXIE-JACKPOT! +1000');}
      },
      paint:function(c,s,stand){
        // Rocket between the decks, and a pointer under the open hyperspace gate.
        var x=240,y=858+4*Math.sin(s.elapsed*2),flame=8*Math.abs(Math.sin(s.elapsed*14));
        stand(x,884,15,6,function(c){
        path(c,[[x-8,y+22],[x+8,y+22],[x,y+38+flame]],'#ffb340');
        path(c,[[x-12,y+4],[x-24,y+26],[x-8,y+20]],'#ff4f9a');path(c,[[x+12,y+4],[x+24,y+26],[x+8,y+20]],'#ff4f9a');
        oval(c,x,y,13,28,'#eef2ff');dot(c,x,y-6,7,'#2fd6ff');
        });
        if(s.lamps.every(Boolean)){
          var gate=this.routes[3].points[0],up=228+gate[1]-170+4*Math.sin(s.elapsed*6);
          path(c,[[gate[0],up],[gate[0]+16,up+22],[gate[0]-16,up+22]],'#ffd23f');
        }
      },
      hud:function(c,s){
        var open=s.lamps.every(Boolean),missing=s.lamps.filter(function(v){return !v;}).length;
        round(c,80,6,320,40,20,s.cheer>s.elapsed?'#8a5a00':open?'#7a1f6a':'#10163a');
        orbitColors.forEach(function(color,i){dot(c,102+i*24,26,9,s.lamps[i]?color:'#3b4270');if(s.lamps[i])dot(c,99+i*24,23,3,'#fff');});
        text(c,s.cheer>s.elapsed?'JACKPOT!':open?'HYPERRAUM!':'NOCH '+missing+(missing===1?' FARBE':' FARBEN'),228,31,13,'#fff');
        ['#e2603c','#e8c07a','#3f6dff'].forEach(function(color,i){
          var x=308+i*32,got=s.cheer>s.elapsed||i<s.planets;
          dot(c,x,26,12,got?color:'#2a3060');if(i===1){c.strokeStyle=got?'#ffe2ac':'#4a5288';c.lineWidth=3;c.beginPath();c.ellipse(x,26,18,5,-.3,0,Math.PI*2);c.stroke();}
        });
      }
    }};
    // Jahrmarkt: two flipper pairs, two coasters, drop-target cans, number lanes, wheel and raffle booth.
    // Optional hooks: reset (per game), serve (per ball), update (free ball), paint (own elements).
    var fairCans=[150,240,330],fairLanes=[170,240,310],fairPrizes=[200,500,1000];
    // Prize shelf: one prize per can round, the teddy is the main prize.
    var fairShelf=['Luftballon','Ente','Teddy'];
    function paintPrize(c,i,x,y,won){
      function tone(color){return won?color:'#d5c6a8';}
      if(i===0){
        line(c,x,y,x-4,y+17,2,tone('#7d4a22'));oval(c,x,y-12,13,16,tone('#e0463f'));
        if(won)dot(c,x-4,y-17,3,'#ffb3ad');
      }else if(i===1){
        oval(c,x-2,y+5,18,12,tone('#ffc93c'));dot(c,x+8,y-10,11,tone('#ffc93c'));
        path(c,[[x+16,y-12],[x+27,y-8],[x+16,y-5]],tone('#f08a2e'));
        if(won)dot(c,x+10,y-13,2.5,'#33405c');
      }else{
        var fur=tone('#a8672f');
        [-14,14].forEach(function(d){dot(c,x+d,y-26,8,fur);dot(c,x+d,y+13,8,fur);});
        oval(c,x,y+4,16,15,fur);dot(c,x,y-15,16,fur);oval(c,x,y-10,8,6,tone('#f3d9ab'));
        if(won){dot(c,x-6,y-19,2.5,'#33405c');dot(c,x+6,y-19,2.5,'#33405c');dot(c,x,y-12,2.5,'#33405c');oval(c,x,y+6,8,9,'#f3d9ab');}
      }
    }
    pinTables.fair={
      name:'Jahrmarkt',height:1272,drain:1215,spawn:[335,900],launch:0,
      help:'Wirf alle drei Dosen um: Die dritte Runde bringt den Teddy. Beide Achterbahnen führen auf die oberen Flipper und füllen das Riesenrad, ein volles Rad gibt in der Losbude einen Preis. Bahnen 1-2-3 verdoppeln die Bumper und fahren unten den Rettungspfosten hoch.',
      flippers:[{y:1130,x:106,len:124,color:'#e0463f'},{y:650,x:92,len:104,color:'#2f7fd1'}],
      bumpers:[[170,230],[310,230],[240,295]],
      rails:[[24,983,106,1130],[456,983,374,1130],[24,581,92,650],[456,581,388,650],
        [28,170,60,104],[60,104,120,70],[452,170,420,104],[420,104,360,70],[205,105,205,155],[275,105,275,155]],
      slings:[[84,925,128,1005],[396,925,352,1005]],
      funnel:56,
      // Each coaster returns the ball to the upper flipper of its own side.
      routes:[
        {name:'Achterbahn',color:'#ff8f8f',points:[[335,900],[466,780],[466,520],[418,535]],time:1.15,exit:[-20,60],pointsWon:120},
        {name:'Wasserbahn',color:'#8fc8ff',water:true,points:[[145,900],[14,780],[14,520],[62,535]],time:1.15,exit:[20,60],pointsWon:120}
      ],
      booth:[84,330],spinner:[410,330],post:[240,1183],saveLamp:[240,1212],unstick:true,
      // Without this the two coasters feed each other and the ball never drains.
      playedRides:true,
      skin:{
        sky:['#8fd0f0','#cdeccf'],frame:['#b87333','#7d4a22'],banner:'#8c2f39',ballRim:'#33405c',side:'#8a5a38',post:{r:26,height:22,color:'#7d4a22',rim:'#a8672f',flat:true},
        rail:function(c,r){
          line(c,r[0],r[1]+4,r[2],r[3]+4,17,'rgba(90,45,20,.35)');line(c,r[0],r[1],r[2],r[3],14,'#fff8ea');
          var length=Math.hypot(r[2]-r[0],r[3]-r[1]);
          for(var d=6;d<length-4;d+=18){
            var x=r[0]+(r[2]-r[0])*d/length,y=r[1]+(r[3]-r[1])*d/length;
            line(c,x-4,y+4,x+4,y-4,6,'#e0463f');
          }
        },
        bumper:function(c,p,i,glow){
          var color=['#e0463f','#2f7fd1','#2f9e62'][i%3];
          dot(c,p[0]+2,p[1]+6,29,'rgba(90,45,20,.35)');dot(c,p[0],p[1],28,'#7d4a22');
          for(var k=0;k<8;k++){
            c.fillStyle=k%2?'#fff8ea':color;c.beginPath();c.moveTo(p[0],p[1]);
            c.arc(p[0],p[1],25,k*Math.PI/4,(k+1)*Math.PI/4);c.closePath();c.fill();
          }
          dot(c,p[0],p[1],9,glow?'#fffbe0':'#ffc93c');if(glow){dot(c,p[0],p[1],33,'rgba(255,236,130,.45)');}
        },
        // Wooden coaster: two thin rails on sleepers instead of a closed tube.
        route:function(c,route,open,funnel){
          var points=[];for(var i=0;i<=24;i++)points.push(ridePoint(route,i/24));
          function normal(i){var a=points[Math.max(0,i-1)],b=points[Math.min(24,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l];}
          points.forEach(function(p,i){var n=normal(i);line(c,p[0]-n[0]*14,p[1]-n[1]*14,p[0]+n[0]*14,p[1]+n[1]*14,5,'#a8672f');});
          [-9,9].forEach(function(side){
            for(var i=0;i<24;i++){
              var a=normal(i),b=normal(i+1);
              line(c,points[i][0]+a[0]*side,points[i][1]+a[1]*side,points[i+1][0]+b[0]*side,points[i+1][1]+b[1]*side,4,route.water?'#2f7fd1':'#d63b45');
            }
          });
          var entry=route.points[0];
          oval(c,entry[0],entry[1],funnel*.72,funnel*.46,'#7d4a22');text(c,'▲',entry[0],entry[1]+7,22,'#ffe27a');
        }
      },
      art:function(c){
        var wash=c.createLinearGradient(0,0,0,this.height);
        wash.addColorStop(0,'#ffe9bd');wash.addColorStop(.7,'#fff3d6');wash.addColorStop(.72,'#b9dd86');wash.addColorStop(1,'#8cc063');
        round(c,25,45,430,this.height-78,26,wash);
        // Striped circus tent with scalloped edge.
        for(var i=0;i<10;i++)path(c,[[240,46],[30+i*42,178],[72+i*42,178]],i%2?'#fff8ea':'#f08a7e');
        for(var i=0;i<10;i++)dot(c,51+i*42,178,21,i%2?'#fff8ea':'#f08a7e');
        // Bunting.
        line(c,28,330,240,352,2,'#7d4a22');line(c,240,352,452,330,2,'#7d4a22');
        for(var i=1;i<14;i++){
          var x=28+i*30.3,y=330+22*(1-Math.abs(x-240)/212);
          path(c,[[x-9,y],[x+9,y],[x,y+17]],['#e0463f','#2f7fd1','#ffc93c','#2f9e62'][i%4]);
        }
        round(c,150,1030,180,40,10,'#d63b45');round(c,155,1035,170,30,7,'#fff8ea');text(c,'JAHRMARKT',240,1057,21,'#b32d37');
        // Carousel behind the upper aiming area (decoration only).
        for(var i=0;i<6;i++){
          line(c,180+i*24,505,180+i*24,562,3,'rgba(184,115,51,.45)');
          oval(c,180+i*24,535+(i%2)*14,10,7,['rgba(224,70,63,.45)','rgba(47,127,209,.45)','rgba(47,158,98,.45)'][i%3]);
        }
        for(var i=0;i<6;i++)path(c,[[240,462],[168+i*24,505],[192+i*24,505]],i%2?'rgba(255,255,255,.7)':'rgba(240,138,126,.55)');
        round(c,166,562,148,9,4,'rgba(184,115,51,.55)');dot(c,240,458,6,'#ffc93c');
        // Balloons in the lower field.
        [[62,760,'#e0463f'],[418,760,'#ffc93c'],[190,980,'#2f9e62'],[292,968,'#2f7fd1']].forEach(function(v){
          line(c,v[0],v[1],v[0]-5,v[1]+36,2,'#7d4a22');oval(c,v[0],v[1]-13,14,18,v[2]);dot(c,v[0]-4,v[1]-19,3,'rgba(255,255,255,.6)');
        });
      },
      reset:function(s){s.cans=[true,true,true];s.banks=0;s.teddies=0;s.cheer=0;s.wheel=0;s.spinAt=0;s.boothAt=0;s.canAt=0;},
      serve:function(s){s.lanes=[false,false,false];s.boost=1;s.postUntil=0;},
      ridden:function(s){
        if(s.wheel>=8)return;
        s.wheel=Math.min(8,s.wheel+2);
        if(s.wheel===8)notice(s,'Riesenrad voll! Ab zur Losbude');
      },
      update:function(s,b){
        var table=this;
        if(s.canAt&&s.elapsed>=s.canAt){s.cans=[true,true,true];s.canAt=0;}
        fairCans.forEach(function(x,i){
          if(!s.cans[i]||!wallBounce(b,x-18,400,x+18,400,15,.7))return;
          s.cans[i]=false;s.score+=50;sound('coin');
          if(s.cans.some(Boolean))return;
          s.canAt=s.elapsed+1.2;
          if(++s.banks<3){s.score+=200;sound('ride');notice(s,fairShelf[s.banks-1]+' gewonnen! +200');}
          else{s.banks=0;s.teddies++;s.cheer=s.elapsed+3;s.score+=1000;sound('jackpot');notice(s,'HAUPTGEWINN: Teddy! +1000');}
        });
        table.slings.forEach(function(r,i){
          if(wallBounce(b,r[0],r[1],r[2],r[3],15,.78)){b.vx+=i?-220:220;b.vy-=160;s.score+=10;sound('bumper');}
        });
        fairLanes.forEach(function(x,i){
          if(s.lanes[i]||Math.hypot(b.x-x,b.y-130)>=24)return;
          s.lanes[i]=true;s.score+=25;sound('coin');
          if(s.lanes.every(Boolean)){
            s.boost=2;s.score+=100;s.postUntil=s.elapsed+12;notice(s,'1-2-3! Rettungspfosten ist oben');
            s.lanes=[false,false,false];
          }
        });
        var post=table.post;
        if(s.postUntil>s.elapsed&&wallBounce(b,post[0],post[1],post[0],post[1],24,.9)){b.vy-=260;s.postUntil=Math.min(s.postUntil,s.elapsed+.3);sound('save');}
        if(s.elapsed>=s.spinAt&&Math.hypot(b.x-table.spinner[0],b.y-table.spinner[1])<30){
          s.spinAt=s.elapsed+.4;s.score+=10;sound('flip');
          if(s.wheel<8){s.wheel=Math.min(8,s.wheel+(Math.abs(b.vy)>450?2:1));if(s.wheel===8)notice(s,'Riesenrad voll! Ab zur Losbude');}
        }
        if(s.elapsed>=s.boothAt&&Math.hypot(b.x-table.booth[0],b.y-table.booth[1])<28){
          b.x=table.booth[0];b.y=table.booth[1];b.vx=0;b.vy=0;s.hold={t:.8,exit:[260,40]};s.boothAt=s.elapsed+6;
          if(s.wheel===8){
            var prize=fairPrizes[Math.floor(Math.random()*fairPrizes.length)];
            s.wheel=0;s.score+=prize;sound('jackpot');notice(s,'Losgewinn! +'+prize);
          }else{s.score+=30;sound('ride');notice(s,'Losbude +30');}
        }
      },
      paint:function(c,s,stand){
        var wx=240,wy=815,post=this.post;
        if(s.postUntil>s.elapsed&&(s.postUntil-s.elapsed>3||Math.floor(s.elapsed*5)%2===0)){
          stand(post[0],post[1],16,12,function(c){round(c,post[0]-12,post[1],24,16,8,'#8c2f39');dot(c,post[0],post[1],14,'#fff8ea');dot(c,post[0],post[1],10,'#d63b45');dot(c,post[0],post[1],4,'#fff8ea');});
        }
        c.strokeStyle='#2f7fd1';c.lineWidth=5;c.beginPath();c.arc(wx,wy,52,0,Math.PI*2);c.stroke();
        line(c,wx,wy,wx-30,wy+68,6,'#7d4a22');line(c,wx,wy,wx+30,wy+68,6,'#7d4a22');
        for(var i=0;i<8;i++){
          var a=-Math.PI/2+i*Math.PI/4,x=wx+52*Math.cos(a),y=wy+52*Math.sin(a);
          line(c,wx,wy,x,y,2,'#2f7fd1');dot(c,x,y,10,'#2a1c38');dot(c,x,y,7,i<s.wheel?'#ffe27a':'#5e4a6c');
        }
        fairCans.forEach(function(x,i){
          if(!s.cans[i]){round(c,x-18,397,36,6,3,'#2a1c38');return;}
          stand(x,412,20,0,function(c){
            round(c,x-18,368,36,46,8,'#2a1c38');round(c,x-15,371,30,40,6,'#d9e2ee');round(c,x-15,382,30,17,1,['#ff7f7f','#72d6c9','#ffc05c'][i]);
            oval(c,x,374,14,4,'#f6fbff');round(c,x-12,380,4,28,2,'rgba(255,255,255,.6)');
          });
        });
        // Arrows point at the cans that are still standing.
        fairCans.forEach(function(x,i){
          if(!s.cans[i])return;var y=432+3*Math.sin(s.elapsed*6);
          path(c,[[x,y-13],[x+13,y+7],[x-13,y+7]],'#7d4a22');path(c,[[x,y-9],[x+9,y+5],[x-9,y+5]],'#ffc93c');
        });
        fairLanes.forEach(function(x,i){dot(c,x,130,17,'#2a1c38');dot(c,x,130,13,s.lanes[i]?'#ffe27a':'#6b5578');text(c,String(i+1),x,135,15,s.lanes[i]?'#4a2d10':'#e8dcf0');});
        var sp=this.spinner,turn=s.spinAt>s.elapsed?s.elapsed*30:0;
        dot(c,sp[0],sp[1],24,'#2a1c38');
        for(var i=0;i<4;i++){var a=turn+i*Math.PI/2;line(c,sp[0],sp[1],sp[0]+19*Math.cos(a),sp[1]+19*Math.sin(a),6,i%2?'#72d6c9':'#ffc05c');}
        var bo=this.booth;
        dot(c,bo[0],bo[1],27,s.wheel===8?'#ffe27a':'#2a1c38');dot(c,bo[0],bo[1],20,'#140f22');
        text(c,'LOSE',bo[0],bo[1]+44,15,'#b32d37');
        stand(bo[0],bo[1]-22,0,0,function(c){
          [-27,27].forEach(function(d){line(c,bo[0]+d,bo[1]-20,bo[0]+d,bo[1]-46,4,'#7d4a22');});
          for(var k=0;k<6;k++)path(c,[[bo[0],bo[1]-74],[bo[0]-36+k*12,bo[1]-44],[bo[0]-24+k*12,bo[1]-44]],k%2?'#fff8ea':'#d63b45');
        });
      },
      // Prize shelf: won prizes in colour, the next one ringed, plus what is still missing.
      hud:function(c,s){
        var cheer=s.cheer>s.elapsed,standing=s.cans.filter(Boolean).length;
        round(c,70,4,340,43,14,'#7d4a22');round(c,74,8,332,35,11,cheer?'#fff1a8':'#fff8ea');
        fairShelf.forEach(function(name,i){
          var x=104+i*46,won=cheer||i<s.banks;
          if(!cheer&&i===s.banks){c.strokeStyle='#d63b45';c.lineWidth=2.5;c.beginPath();c.arc(x,25,16+Math.sin(s.elapsed*6),0,Math.PI*2);c.stroke();}
          c.save();c.translate(x,29);c.scale(.6,.6);paintPrize(c,i,0,0,won);c.restore();
        });
        text(c,cheer?'HAUPTGEWINN!':standing?'NOCH '+standing+(standing===1?' DOSE':' DOSEN'):'GEWONNEN!',313,31,15,'#b32d37');
        if(s.teddies){dot(c,408,10,12,'#d63b45');text(c,'×'+s.teddies,408,15,12,'#fff8ea');}
      }
    };
    // Uhrturm: two staircases move the clock; at twelve the 30-second ghost hour starts.
    var ghostSeconds=30;
    function ghostLeft(s){
      if(s.ghostUntil&&s.elapsed>=s.ghostUntil){s.ghostUntil=0;s.hour=0;}
      return s.ghostUntil?s.ghostUntil-s.elapsed:0;
    }
    function paintGhost(c,x,y,happy){
      var body=happy?'#d9fff0':'#f4f1ff';
      dot(c,x,y,24,body);round(c,x-24,y,48,28,4,body);
      for(var i=0;i<3;i++)dot(c,x-16+i*16,y+28,8,body);
      dot(c,x-8,y-4,4,'#2d2438');dot(c,x+8,y-4,4,'#2d2438');
      if(happy)oval(c,x,y+10,8,6,'#2d2438');else{c.strokeStyle='#2d2438';c.lineWidth=2.5;c.beginPath();c.arc(x,y+5,7,.2,Math.PI-.2);c.stroke();}
    }
    pinTables.clock={
      name:'Uhrturm',height:1510,drain:1470,spawn:[145,1000],launch:0,
      help:'Jede Treppe stellt die Uhr zwei Stunden weiter, abwechselnd links und rechts sogar drei. Um zwölf beginnt die Geisterstunde: Treppen zählen dreifach, und die Glocke ganz oben gibt den Jackpot.',
      flippers:[{y:1350,x:106,len:124,color:'#e8892f'},{y:850,x:79,len:96,color:'#e8892f',sides:['right']},{y:402,x:92,len:112,color:'#e8892f'}],
      bumpers:[[150,215],[330,215],[240,1140],[170,775],[250,870]],
      rails:[[24,1203,106,1350],[456,1203,374,1350],[456,780,401,850],[24,333,92,402],[456,333,388,402],
        [28,170,70,96],[452,170,410,96],[70,1130,112,1195],[410,1130,368,1195]],
      funnel:48,
      routes:[
        {name:'Westtreppe',color:'#e8a33c',points:[[150,1000],[15,820],[25,330],[62,285]],time:1.1,exit:[20,60],pointsWon:100},
        {name:'Osttreppe',color:'#e8a33c',points:[[330,1000],[465,820],[455,330],[418,285]],time:1.1,exit:[-20,60],pointsWon:100}
      ],
      bell:[205,128,275,128],saveLamp:[240,1432],unstick:true,
      skin:{
        sky:['#f0915a','#5b3a63'],frame:['#d9a441','#332b33'],banner:'#332b33',ballRim:'#1f1a22',side:'#171219',post:{r:19,height:12,color:'#4a3a35',rim:'#6b5648'},
        rail:function(c,r){
          line(c,r[0],r[1]+5,r[2],r[3]+5,16,'rgba(0,0,0,.3)');line(c,r[0],r[1],r[2],r[3],13,'#2b2530');line(c,r[0],r[1]-3,r[2],r[3]-3,3,'#8d8390');
          dot(c,r[0],r[1],8,'#e0b04a');dot(c,r[2],r[3],8,'#e0b04a');
        },
        // Pumpkins that light up from inside.
        bumper:function(c,p,i,glow){
          dot(c,p[0]+2,p[1]+6,29,'rgba(0,0,0,.3)');
          [-11,11,0].forEach(function(d){oval(c,p[0]+d,p[1],d?18:16,26,d?'#d9661f':'#f08a2e');});
          line(c,p[0],p[1]-24,p[0]+5,p[1]-33,6,'#4f7a38');
          var face=glow?'#fff4a8':'#4a2410';
          [-9,9].forEach(function(d){path(c,[[p[0]+d-6,p[1]-3],[p[0]+d,p[1]-13],[p[0]+d+6,p[1]-3]],face);});
          path(c,[[p[0]-14,p[1]+6],[p[0]-5,p[1]+11],[p[0],p[1]+7],[p[0]+5,p[1]+11],[p[0]+14,p[1]+6],[p[0],p[1]+18]],face);
        },
        // Wooden staircases.
        route:function(c,route,open,funnel){
          var p=route.points;
          for(var i=1;i<22;i++){
            var u=i/22,pos=ridePoint(route,u),ahead=ridePoint(route,u+.01),a=Math.atan2(ahead[1]-pos[1],ahead[0]-pos[0])+Math.PI/2,dx=16*Math.cos(a),dy=16*Math.sin(a);
            line(c,pos[0]-dx,pos[1]-dy+6,pos[0]+dx,pos[1]+dy+6,11,'rgba(0,0,0,.28)');
            line(c,pos[0]-dx,pos[1]-dy,pos[0]+dx,pos[1]+dy,11,'#8a5a33');line(c,pos[0]-dx,pos[1]-dy-3,pos[0]+dx,pos[1]+dy-3,3,'#c58c55');
          }
          oval(c,p[0][0],p[0][1],funnel*.72,funnel*.46,'#2b2530');text(c,'▲',p[0][0],p[0][1]+7,22,'#ffd35c');
        }
      },
      art:function(c){
        var wash=c.createLinearGradient(0,0,0,this.height);
        wash.addColorStop(0,'#9b8c93');wash.addColorStop(1,'#b39a86');
        round(c,25,45,430,this.height-78,26,wash);
        // Stone masonry.
        for(var row=0;row<34;row++){
          var y=80+row*42;line(c,30,y,450,y,2,'rgba(60,40,50,.22)');
          for(var x=60+(row%2)*40;x<440;x+=80)line(c,x,y,x,y+42,2,'rgba(60,40,50,.22)');
        }
        // Lit arched windows and the moon.
        [[100,560],[380,560],[100,1060],[380,1060]].forEach(function(w){
          dot(c,w[0],w[1],22,'#3a2c40');round(c,w[0]-22,w[1],44,48,3,'#3a2c40');dot(c,w[0],w[1],16,'#ffd35c');round(c,w[0]-16,w[1],32,42,2,'#ffd35c');
          line(c,w[0],w[1]-16,w[0],w[1]+42,3,'#3a2c40');line(c,w[0]-16,w[1]+14,w[0]+16,w[1]+14,3,'#3a2c40');
        });
        dot(c,240,300,38,'#fff0bd');[[228,288,9],[254,308,7],[236,318,4]].forEach(function(m){dot(c,m[0],m[1],m[2],'#ecd99a');});
        round(c,150,1232,180,34,9,'#332b33');text(c,'UHRTURM',240,1256,20,'#ffd35c');
      },
      reset:function(s){s.hour=0;s.ghostUntil=0;s.stair=-1;s.stairAt=0;s.bellAt=0;s.swing=0;},
      ridden:function(s,index){
        var points=this.routes[index].pointsWon;
        if(ghostLeft(s)){s.score+=2*points;notice(s,'Geistertreppe +'+3*points);return;}
        var combo=s.stair>=0&&s.stair!==index&&s.elapsed-s.stairAt<=8;
        s.stair=index;s.stairAt=s.elapsed;s.hour=Math.min(12,s.hour+(combo?3:2));
        if(s.hour===12){s.ghostUntil=s.elapsed+ghostSeconds;sound('jackpot');notice(s,'GEISTERSTUNDE! Triff die Glocke');}
        else notice(s,combo?'Wechselschritt! Drei Stunden':'Die Uhr schlägt '+s.hour);
      },
      update:function(s,b){
        var r=this.bell,ghost=ghostLeft(s);
        if(wallBounce(b,r[0],r[1],r[2],r[3],16,.85)&&s.elapsed>=s.bellAt){
          s.bellAt=s.elapsed+.8;s.swing=s.elapsed+1;
          if(ghost){s.score+=1000;sound('jackpot');notice(s,'Glocken-Jackpot! +1000');}
          else{s.score+=100;sound('coin');notice(s,'Bimm! +100');}
        }
      },
      paint:function(c,s,stand){
        var ghost=ghostLeft(s),x=240,y=640;
        // Clock face: one lamp per hour reached.
        dot(c,x,y+5,118,'rgba(0,0,0,.3)');dot(c,x,y,118,'#d9a441');dot(c,x,y,108,ghost?'#c9ffe4':'#fff6dc');
        for(var i=1;i<=12;i++){
          var a=-Math.PI/2+i*Math.PI/6,lit=ghost||i<=s.hour;
          dot(c,x+88*Math.cos(a),y+88*Math.sin(a),13,lit?'#e8892f':'#e5d6b4');text(c,String(i),x+88*Math.cos(a),y+88*Math.sin(a)+5,13,lit?'#fff':'#8a7a5c');
        }
        var turn=-Math.PI/2+(ghost?s.elapsed*7:s.hour*Math.PI/6);
        line(c,x,y,x+62*Math.cos(turn),y+62*Math.sin(turn),9,'#332b33');line(c,x,y,x,y-40,6,'#332b33');dot(c,x,y,11,'#d9a441');
        var r=this.bell,sway=s.swing>s.elapsed?Math.sin(s.elapsed*22)*9:0;
        stand(240,r[1]+10,30,14,function(c){path(c,[[225+sway*.3,94],[255+sway*.3,94],[r[2]+sway,r[1]+6],[r[0]+sway,r[1]+6]],ghost?'#ffe27a':'#d9a441');dot(c,240+sway*1.4,r[1]+10,7,'#8a6420');});
        stand(352,540,20,22,function(c){paintGhost(c,352,505+6*Math.sin(s.elapsed*2.4),ghost>0);});
      },
      hud:function(c,s){
        var ghost=ghostLeft(s);
        round(c,92,6,296,40,20,ghost?'#1f5c4a':'#332b33');
        for(var i=0;i<12;i++)dot(c,114+i*23,19,7,ghost||i<s.hour?'#ffb347':'#6d6270');
        text(c,ghost?'GEISTERSTUNDE · '+Math.ceil(ghost)+' s':'NOCH '+(12-s.hour)+(s.hour===11?' STUNDE':' STUNDEN'),240,41,13,'#fff4d0');
      }
    };
    // Tiefsee: collect the five letter bubbles to open the shell, then shoot into it.
    // Scallop half fanning out from its hinge; dir -1 opens upwards.
    function paintShell(c,x,y,r,dir){
      var points=[[x-12,y]];
      for(var i=0;i<=24;i++){var a=Math.PI+i*Math.PI/24,k=r*(i%4===2?1.08:1);points.push([x+k*Math.cos(a),y-dir*k*.8*Math.sin(a)]);}
      points.push([x+12,y]);path(c,points,'#f28db4');
      for(var i=1;i<6;i++){var a=Math.PI+i*Math.PI/6;line(c,x,y,x+r*.92*Math.cos(a),y-dir*r*.74*Math.sin(a),4,'#ffc3d9');}
      dot(c,x,y,8,'#c75c88');
    }
    var pearlWord='PERLE',pearlBubbles=[[105,260],[372,405],[240,420],[140,705],[350,740]],jellies=[[175,615,0],[320,575,2.4]];
    function jellyX(s,j){return j[0]+42*Math.sin(s.elapsed*1.3+j[2]);}
    pinTables.deep={
      name:'Tiefsee',height:1100,drain:1060,spawn:[350,850],launch:0,
      help:'Sammle die fünf Blasen P-E-R-L-E. Dann öffnet sich die Muschel oben: Triff hinein und hol den Schatz. Der Aufstrom links trägt die Kugel nach oben, Quallen schubsen sie weg.',
      flippers:[{y:960,x:106,len:124,color:'#ff6f61'},{y:500,x:92,len:89,color:'#ff6f61'}],
      bumpers:[[160,330],[320,330]],
      rails:[[24,813,106,960],[456,813,374,960],[24,431,92,500],[456,431,388,500],[28,170,80,92],[452,170,400,92],
        [84,760,124,825],[396,760,356,825]],
      funnel:46,
      routes:[{name:'Strudel',color:'#7ff0e0',points:[[350,850],[490,640],[420,150],[290,260]],time:1.1,exit:[-160,90],pointsWon:120}],
      shell:[240,170],flow:[28,540,112,800],saveLamp:[240,1040],unstick:true,
      skin:{
        sky:['#35c6d6','#0b5f86'],frame:['#f2d49b','#0d6f8c'],banner:'#08465f',ballRim:'#06344a',side:'#b8463f',post:{r:13,height:16,color:'#3b1f55',rim:'#6b3f92'},
        // Coral branches.
        rail:function(c,r){
          line(c,r[0],r[1]+5,r[2],r[3]+5,16,'rgba(0,40,60,.3)');line(c,r[0],r[1],r[2],r[3],14,'#ff7f6e');
          for(var i=0;i<=4;i++){var x=r[0]+(r[2]-r[0])*i/4,y=r[1]+(r[3]-r[1])*i/4;dot(c,x,y,9,'#ff7f6e');dot(c,x-2,y-3,3,'#ffc2b3');}
        },
        // Sea urchins.
        bumper:function(c,p,i,glow){
          for(var k=0;k<14;k++){var a=k*Math.PI/7;line(c,p[0],p[1],p[0]+33*Math.cos(a),p[1]+33*Math.sin(a),4,glow?'#fff2a0':'#5b2f7d');}
          dot(c,p[0],p[1],24,glow?'#ffd35c':'#7c46a5');dot(c,p[0]-7,p[1]-8,6,'rgba(255,255,255,.45)');
        },
        // Whirlpool: a chain of bubbles.
        route:function(c,route,open,funnel){
          for(var i=1;i<=26;i++){
            var pos=ridePoint(route,i/26),r=9+4*(i%3);
            c.strokeStyle='rgba(220,255,252,.8)';c.lineWidth=2.5;c.beginPath();c.arc(pos[0]+(i%2?7:-7),pos[1],r,0,Math.PI*2);c.stroke();
          }
          var entry=route.points[0];oval(c,entry[0],entry[1],funnel*.72,funnel*.46,'#064a66');text(c,'▲',entry[0],entry[1]+7,22,'#7ff0e0');
        }
      },
      art:function(c){
        var wash=c.createLinearGradient(0,0,0,this.height);
        wash.addColorStop(0,'#5ed3de');wash.addColorStop(.55,'#1b93b4');wash.addColorStop(.86,'#0f6f93');wash.addColorStop(1,'#d9bd7f');
        round(c,25,45,430,this.height-78,26,wash);
        for(var i=0;i<5;i++)path(c,[[90+i*80,46],[118+i*80,46],[40+i*90,520],[0+i*90+30,520]],'rgba(255,255,255,.08)');
        // Seaweed.
        [[48,1050,6],[70,1060,4],[420,1055,6],[398,1062,3],[442,520,3]].forEach(function(w){
          for(var i=0;i<w[2]*3;i++)oval(c,w[0]+9*Math.sin(i*.9),w[1]-i*13,7,11,i%2?'#2fa36b':'#3dbd7c');
        });
        // Little fish.
        [[110,160,'#ffc93c'],[385,620,'#ff8f6e'],[118,872,'#ffc93c']].forEach(function(v){
          oval(c,v[0],v[1],17,10,v[2]);path(c,[[v[0]-14,v[1]],[v[0]-28,v[1]-10],[v[0]-28,v[1]+10]],v[2]);dot(c,v[0]+8,v[1]-2,2.5,'#06344a');
        });
        round(c,166,876,148,32,9,'#08465f');text(c,'TIEFSEE',240,899,19,'#bff7f0');
      },
      reset:function(s){s.letters=[false,false,false,false,false];s.pearls=0;s.shellAt=0;s.cheer=0;},
      update:function(s,b,dt){
        var f=this.flow,sh=this.shell,open=s.letters.every(Boolean);
        // Upward current, drifting the ball back into play.
        if(b.x>=f[0]&&b.x<=f[2]&&b.y>=f[1]&&b.y<=f[3]){b.vy-=1350*dt;b.vx+=220*dt;}
        jellies.forEach(function(j){
          var x=jellyX(s,j);
          if(wallBounce(b,x,j[1],x,j[1],34,.8)){b.vx+=(b.x-x)*5;b.vy+=(b.y-j[1])*5;s.score+=30;sound('bumper');}
        });
        pearlBubbles.forEach(function(p,i){
          if(s.letters[i]||Math.hypot(b.x-p[0],b.y-p[1])>=30)return;
          s.letters[i]=true;s.score+=50;sound('coin');
          notice(s,s.letters.every(Boolean)?'Die Muschel ist offen!':'Blase '+pearlWord[i]+' +50');
        });
        if(s.elapsed<s.shellAt)return;
        if(open){
          if(Math.hypot(b.x-sh[0],b.y-sh[1])<46){
            b.x=sh[0];b.y=sh[1];b.vx=0;b.vy=0;s.hold={t:1,exit:[Math.random()<.5?-150:150,120]};
            s.shellAt=s.elapsed+3;s.cheer=s.elapsed+3;s.pearls++;s.score+=1500;s.letters.fill(false);sound('jackpot');notice(s,'SCHATZPERLE! +1500');
          }
        }else if(wallBounce(b,sh[0]-22,sh[1],sh[0]+22,sh[1],30,.8)){s.score+=10;sound('bumper');}
      },
      paint:function(c,s,stand){
        var f=this.flow,sh=this.shell,open=s.letters.every(Boolean)||s.cheer>s.elapsed;
        for(var i=0;i<12;i++){
          var y=f[3]-(i*23+s.elapsed*90)%(f[3]-f[1]),x=f[0]+16+(i*31)%(f[2]-f[0]-24);
          dot(c,x,y,3+i%4,'rgba(225,255,255,.7)');
        }
        text(c,'▲',70,f[3]+4,24,'#dffffb');
        // Shell: closed fan, or both halves apart with the pearl showing.
        stand(sh[0],sh[1]+26,44,4,function(c){if(open){
          dot(c,sh[0],sh[1],52+3*Math.sin(s.elapsed*6),'rgba(255,240,160,.4)');
          paintShell(c,sh[0],sh[1]-14,46,-1);paintShell(c,sh[0],sh[1]+16,46,1);
          dot(c,sh[0],sh[1]+1,16,'#fffdf4');dot(c,sh[0]-5,sh[1]-4,5,'#fff');
        }else{paintShell(c,sh[0],sh[1]+22,54,-1);round(c,sh[0]-30,sh[1]+20,60,9,4,'#c75c88');}});
        jellies.forEach(function(j){
          var x=jellyX(s,j),y=j[1],wave=Math.sin(s.elapsed*4+j[2])*4;
          stand(x,y,24,26,function(c){for(var k=-2;k<=2;k++)line(c,x+k*9,y+6,x+k*9+wave,y+36,3,'rgba(255,190,235,.85)');
          oval(c,x,y-2,30,24,'#ff9fd6');oval(c,x,y+10,30,8,'#f27cc2');dot(c,x-9,y-6,4,'#5b1f4a');dot(c,x+9,y-6,4,'#5b1f4a');});
        });
        pearlBubbles.forEach(function(p,i){
          var got=s.letters[i],y=p[1]+(got?0:3*Math.sin(s.elapsed*2+i));
          stand(p[0],p[1],15,16,function(c){dot(c,p[0],y,23,got?'#ffe27a':'rgba(220,255,252,.9)');dot(c,p[0],y,18,got?'#ffc93c':'#0f6f93');
          text(c,pearlWord[i],p[0],y+7,21,got?'#6b3d00':'#eafffd');if(!got)dot(c,p[0]-9,y-10,4,'rgba(255,255,255,.75)');});
        });
      },
      hud:function(c,s){
        var open=s.letters.every(Boolean);
        round(c,112,6,256,40,20,open?'#a8327a':'#08465f');
        if(open)text(c,'MUSCHEL OFFEN!',240,32,18,'#fff4d0');
        else for(var i=0;i<5;i++){dot(c,168+i*36,26,15,s.letters[i]?'#ffc93c':'#1c6b88');text(c,pearlWord[i],168+i*36,32,17,s.letters[i]?'#6b3d00':'#8fc4d4');}
        if(s.pearls){dot(c,372,16,14,'#ff6f61');text(c,'×'+s.pearls,372,21,13,'#fff');}
      }
    };
    // Coin row at the top: yellow 25, green 50, purple 100 points; each cleared row brings the next colour.
    var coinTiers=[{name:'gelb',value:25,color:'#ffb340',rim:'#a8681e'},{name:'grün',value:50,color:'#35e0b8',rim:'#2f8a7a'},{name:'lila',value:100,color:'#c77dff',rim:'#7a4aa8'}];
    function fillCoins(s){s.coins=[];if(!s.table.coinY)return;for(var i=0;i<8;i++)s.coins.push({x:65+i*50,y:s.table.coinY,alive:true});}
    function hitCoins(s,b){
      var tier=coinTiers[s.coinTier];
      s.coins.forEach(function(coin){
        if(coin.alive&&Math.hypot(b.x-coin.x,b.y-coin.y)<23){
          coin.alive=false;s.score+=tier.value;sound('coin');s.coinFlash.push({x:coin.x,y:coin.y,until:s.elapsed+.35,color:tier.color});
        }
      });
      if(s.coins.length&&s.coins.every(function(coin){return !coin.alive;})){
        if(s.coinTier<coinTiers.length-1){s.coinTier++;notice(s,'Münzreihe geschafft! Jetzt '+coinTiers[s.coinTier].name+': je '+coinTiers[s.coinTier].value);}
        else{s.score+=500;sound('jackpot');notice(s,'Lila Reihe geräumt! +500');}
        fillCoins(s);
      }
    }
    function ridePoint(route,t){
      var p=route.points,u=1-t;
      return [0,1].map(function(i){return u*u*u*p[0][i]+3*u*u*t*p[1][i]+3*u*t*t*p[2][i]+t*t*t*p[3][i];});
    }
    function startRide(s,index,launch){
      s.ride={index:index,t:0};
      if(!launch){
        var route=s.table.routes[index];s.score+=route.pointsWon;
        notice(s,route.name+' +'+route.pointsWon);sound(route.needsLamps?'jackpot':'ride');if(route.needsLamps)s.lamps.fill(false);
        if(s.table.ridden)s.table.ridden(s,index);
      }
    }
    // Perspective: the table is tilted away from the player. Physics stays on the flat table, as in a
    // real machine; only drawing goes through pinPoint(). Distances: d = world units above the lower screen
    // edge, z = height above the table. slant/rise are sine and cosine of the viewing angle, eye the distance.
    var pinView={slant:.9,rise:.436,eye:1745,head:118}; // head = room above the table for the back wall and the HUD
    function pinSpan(s){var h=viewHeight(s);return h/(pinView.slant-h*pinView.rise/pinView.eye);}
    function pinPoint(s,x,y,z){
      var d=s.camera+pinSpan(s)-y,k=1/(1+(d*pinView.rise-(z||0)*pinView.slant)/pinView.eye);
      return [240+(x-240)*k,viewHeight(s)-(d*pinView.slant+(z||0)*pinView.rise)*k,k];
    }
    // camera = world position of the upper screen edge. A view taller than the table keeps it centred.
    function cameraAt(s,target){var low=-pinView.head,bottom=s.table.height-pinSpan(s);return bottom<low?(bottom+low)/2:clamp(target,low,bottom);}
    function servePin(s){
      s.ball={x:s.table.spawn[0],y:s.table.spawn[1],vx:0,vy:0};s.flips={left:0,right:0};s.keys={left:false,right:false};s.lift={left:0,right:0};s.hold=null;s.still=0;if(s.table.serve)s.table.serve(s);
      s.camera=cameraAt(s,s.table.height);
      s.trail=[];s.safeUntil=s.elapsed+6;startRide(s,s.table.launch,true);
    }
    var bothSides=['left','right'];
    function paddle(s,side,deck){
      var left=side==='left',x=left?deck.x:480-deck.x;
      var angle=.37-.91*s.lift[side];
      return [x,deck.y,x+(left?1:-1)*deck.len*Math.cos(angle),deck.y+deck.len*Math.sin(angle)];
    }
    function movePinCamera(s,dt){
      var height=pinSpan(s),target=cameraAt(s,s.ball.y-height*.55);
      s.camera+=(target-s.camera)*(1-Math.exp(-12*dt));
      s.camera=clamp(s.camera,s.ball.y-height*.87,s.ball.y-height*.12);
      s.camera=cameraAt(s,s.camera);
      s.trail.push([s.ball.x,s.ball.y]);if(s.trail.length>9)s.trail.shift();
    }
    function updatePin(s,dt){
      dt=tick(s,dt);if(!dt)return;
      var b=s.ball,table=s.table;
      if(s.hold){
        s.hold.t-=dt;if(s.hold.t<=0){b.vx=s.hold.exit[0];b.vy=s.hold.exit[1];s.hold=null;}
      }else if(s.ride){
        var route=table.routes[s.ride.index];s.ride.t=Math.min(1,s.ride.t+dt/route.time);
        var pos=ridePoint(route,s.ride.t);b.x=pos[0];b.y=pos[1];
        if(s.ride.t>=1){s.ride=null;b.vx=route.exit[0];b.vy=route.exit[1];}
      }else{
        b.vy+=700*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;sideRails(b,28,64);
        for(var i=0;i<table.routes.length;i++){
          var entry=table.routes[i].points[0];
          if(b.vy<-45&&Math.hypot(b.x-entry[0],b.y-entry[1])<table.funnel&&routeOpen(s,table.routes[i])&&(!table.playedRides||s.played)){
            s.played=false; // The next ride needs a new flipper press.
            startRide(s,i,false);break;
          }
        }
        if(!s.ride){
          table.bumpers.forEach(function(p,i){
            if(wallBounce(b,p[0],p[1],p[0],p[1],32,.88)){
              b.vx+=(b.x-p[0])*4;b.vy+=(b.y-p[1])*4;s.score+=20*(s.boost||1);s.lamps[i%3]=true;s.flash[i]=s.elapsed+.24;sound('bumper');
            }
          });
          hitCoins(s,b);
          table.rails.forEach(function(r){wallBounce(b,r[0],r[1],r[2],r[3],15,.78);});
          if(table.update)table.update(s,b,dt);
          table.flippers.forEach(function(deck){
            (deck.sides||bothSides).forEach(function(side){
              var r=paddle(s,side,deck);
              if(wallBounce(b,r[0],r[1],r[2],r[3],18,.7)&&s.flips[side]>0&&b.y<Math.max(r[1],r[3])){
                // Aim like a real flipper: near the pivot the ball goes to the flipper's own side,
                // near the tip across the table. tip = contact position along the paddle (0..1).
                var tip=clamp(((b.x-r[0])*(r[2]-r[0])+(b.y-r[1])*(r[3]-r[1]))/(deck.len*deck.len),0,1);
                var aim=(-18+44*tip)*Math.PI/180; // angle from straight up, positive = across
                b.vy=-935-115*tip;b.vx=(side==='left'?1:-1)*-b.vy*Math.tan(aim);
              }
            });
          });
          sideRails(b,28,64); // rails and obstacles must not push the ball through the cabinet
          var speed=Math.hypot(b.vx,b.vy);if(speed>1150){b.vx*=1150/speed;b.vy*=1150/speed;}
          // Kick a ball that came to rest anywhere but on a held flipper.
          if(table.unstick){
            s.still=speed<30&&!s.keys.left&&!s.keys.right&&!s.hold?s.still+dt:0;
            if(s.still>1.5){s.still=0;b.vx=b.x<240?180:-180;b.vy=-320;}
          }
          if(b.y>table.drain){
            if(s.elapsed<s.safeUntil){var until=s.safeUntil;servePin(s);s.safeUntil=until;notice(s,'Ball gerettet');sound('save');}
            else{host.lose('pinball','Kugel verloren');return;}
          }
        }
      }
      // flips = stroke window in which contact shoots the ball; a held key keeps the paddle up afterwards.
      ['left','right'].forEach(function(side){
        var up=s.keys[side]||s.flips[side]>0;
        s.lift[side]=clamp(s.lift[side]+(up?dt/.048:-dt/.105),0,1);
        s.flips[side]=Math.max(0,s.flips[side]-dt);
      });
      movePinCamera(s,dt);
    }
    function routeOpen(s,route){return !route.needsLamps||s.lamps.every(Boolean);}
    // Two layers: the playfield (art, lamps, shadows) is painted flat and then laid into perspective in thin
    // strips; everything with height is drawn on top, sorted from far to near.
    var pinArt={},pinFloor=null;
    function pinLayer(width,height,old){
      if(typeof document==='undefined')return null;
      var layer=old||document.createElement('canvas');if(layer.width!==width)layer.width=width;if(layer.height!==height)layer.height=height;return layer;
    }
    function pinQuad(s,c,points,color){path(c,points.map(function(p){return pinPoint(s,p[0],p[1],p[2]);}),color);}
    // Draws a bar (rail, flipper, sling) at height z; paint gets the end points in a context scaled for its distance.
    function pinBar(s,c,r,z,paint){
      var a=pinPoint(s,r[0],r[1],z),b=pinPoint(s,r[2],r[3],z),k=(a[2]+b[2])/2;
      c.save();c.scale(k,k);paint([a[0]/k,a[1]/k,b[0]/k,b[1]/k]);c.restore();
    }
    function pinBlock(s,c,r,height,width,side,paint){
      for(var z=2;z<height;z+=3)pinBar(s,c,r,z,function(q){line(c,q[0],q[1],q[2],q[3],width,side);});
      pinBar(s,c,r,height,paint);
    }
    // Depth of a slanted bar where the ball is, so the ball passes correctly in front of or behind it.
    function barDepth(r,x){var t=r[2]===r[0]?0:clamp((x-r[0])/(r[2]-r[0]),0,1);return r[1]+(r[3]-r[1])*t;}
    var routeLift=[0,62,62,0];
    function liftedRoute(s,route){
      var k=0,points=route.points.map(function(p,i){var q=pinPoint(s,p[0],p[1],routeLift[i]);k+=q[2]/4;return q;});
      return {scale:k,route:Object.assign({},route,{points:points.map(function(q){return [q[0]/k,q[1]/k];})})};
    }
    function paintPinFloor(s,c,stand){
      var table=s.table,xmas=xmasOn();
      c.lineCap='round';
      table.routes.forEach(function(route){
        var p=route.points;c.strokeStyle='rgba(8,8,26,.2)';c.lineWidth=26;c.beginPath();c.moveTo(p[0][0]+5,p[0][1]+10);c.bezierCurveTo(p[1][0]+5,p[1][1]+10,p[2][0]+5,p[2][1]+10,p[3][0]+5,p[3][1]+10);c.stroke();
      });
      table.rails.concat(table.slings||[]).forEach(function(r){line(c,r[0]+5,r[1]+10,r[2]+5,r[3]+10,19,'rgba(8,8,26,.3)');});
      table.bumpers.forEach(function(p,i){
        if(s.flash[i]>s.elapsed)[74,56,40].forEach(function(size){dot(c,p[0],p[1],size,'rgba(255,240,180,.22)');});
        oval(c,p[0]+7,p[1]+12,31,27,'rgba(8,8,26,.34)');
      });
      s.coins.forEach(function(coin){
        if(!coin.alive)return;var tier=coinTiers[s.coinTier];
        stand(coin.x,coin.y+10,10,0,function(c){
          dot(c,coin.x+2,coin.y+1,13,'#141a2f');dot(c,coin.x,coin.y,13,tier.rim);dot(c,coin.x,coin.y,10.5,tier.color);
          text(c,String(tier.value),coin.x,coin.y+4,10,tier.rim);
        });
      });
      s.coinFlash=s.coinFlash.filter(function(f){return f.until>s.elapsed;});
      s.coinFlash.forEach(function(f){var k=(f.until-s.elapsed)/.35;c.globalAlpha=k;dot(c,f.x,f.y,13+(1-k)*14,f.color);c.globalAlpha=1;});
      if(table.paint)table.paint(c,s,stand);
      table.flippers.forEach(function(deck){(deck.sides||bothSides).forEach(function(side){var r=paddle(s,side,deck);line(c,r[0]+5,r[1]+11,r[2]+5,r[3]+11,21,'rgba(8,8,26,.34)');});});
      // Ball save: steady while active, blinking during the last two seconds.
      var left=s.safeUntil-s.elapsed,lit=left>0&&(left>2||Math.floor(left*5)%2===0),lamp=table.saveLamp;
      round(c,lamp[0]-47,lamp[1]-11,94,22,11,'#151930');round(c,lamp[0]-44,lamp[1]-8,88,16,8,lit?'#8eead6':'#565570');
      text(c,'BALL-SAVE',lamp[0],lamp[1]+4,11,lit?'#12303a':'#8d8ca6');
      if(!s.ride){
        s.trail.forEach(function(p,i){dot(c,p[0],p[1],2+i*.48,'rgba(177,221,252,'+(.025+i*.016)+')');});
        oval(c,s.ball.x+6,s.ball.y+9,12,10,'rgba(8,8,26,.4)');
      }
      if(xmas)[40,440].forEach(function(x){stand(x,table.height-40,0,0,function(c){xm.fir(c,x,table.height-40,46,{lights:true,star:true,time:s.elapsed});});});
    }
    function layPinFloor(s,stand){
      var c=s.ctx,table=s.table,top=Math.max(0,s.camera),span=pinSpan(s),near=s.camera+span,detail=Math.min(2,Math.max(1,s.renderScale||1));
      var floor=pinFloor=pinLayer(Math.round(480*detail),Math.ceil((span+4)*detail),pinFloor);
      if(!floor){paintPinFloor(s,c,stand);return;}
      var art=pinArt.canvas;
      if(pinArt.table!==table||pinArt.detail!==detail){
        // The printed playfield never changes, so it is painted once per table and size.
        art=pinLayer(Math.round(480*detail),Math.ceil(table.height*detail),art);pinArt={canvas:art,table:table,detail:detail};
        var a=art.getContext('2d');a.setTransform(detail,0,0,detail,0,0);a.clearRect(0,0,480,table.height);
        round(a,12,32,456,table.height-50,30,table.skin.frame[0]);round(a,19,39,442,table.height-64,20,table.skin.frame[1]);table.art(a);
      }
      var f=floor.getContext('2d');f.setTransform(1,0,0,1,0,0);f.clearRect(0,0,floor.width,floor.height);
      f.drawImage(art,0,-top*detail);f.setTransform(detail,0,0,detail,0,-top*detail);
      paintPinFloor(s,f,stand);
      var h=viewHeight(s),scale=s.renderScale||1,rows=h*scale,step=Math.max(2,Math.round(rows/420)),tilt=pinView.rise/pinView.eye;
      for(var row=0;row<rows;row+=step){
        var up=h-row/scale,down=Math.max(0,h-(row+step)/scale),y0=near-up/(pinView.slant-up*tilt),y1=near-down/(pinView.slant-down*tilt);
        if(y1<=top||y0>=table.height)continue;
        var mid=(up+down)/2,k=1/(1+mid/(pinView.slant-mid*tilt)*tilt),from=Math.max(0,(y0-top)*detail);
        c.drawImage(floor,0,from,floor.width,Math.max(.5,Math.min(floor.height-from,(y1-y0)*detail)),240-240*k,row/scale,480*k,(step+.6)/scale);
      }
    }
    // The cabinet: back wall and side walls rise from the playfield, the apron closes it towards the player.
    function drawPinWalls(s,c){
      var t=s.table,frame=t.skin.frame,end=t.height-18,tall=42,back=96,y,i;
      function shade(x0,y0,x1,y1,a,b){var g=c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,a);g.addColorStop(1,b);return g;}
      var low=pinPoint(s,240,42,0),high=pinPoint(s,240,42,back);
      if(low[1]>0){
        pinQuad(s,c,[[12,42,0],[468,42,0],[468,42,back],[12,42,back]],frame[0]);
        pinQuad(s,c,[[22,42,4],[458,42,4],[458,42,back-8],[22,42,back-8]],shade(0,high[1],0,low[1],t.skin.sky[0],frame[1]));
        for(i=0;i<15;i++){var lamp=pinPoint(s,34+i*29.4,42,12),on=(i+Math.floor(s.elapsed*4))%3===0;dot(c,lamp[0],lamp[1],3.2*lamp[2],on?'#fff3b8':'rgba(255,255,255,.28)');}
      }
      [[24,12],[456,468]].forEach(function(x){
        pinQuad(s,c,[[x[0],42,0],[x[0],end,0],[x[0],end,tall],[x[0],42,tall]],frame[1]);
        pinQuad(s,c,[[x[0],42,tall*.55],[x[0],end,tall*.55],[x[0],end,tall],[x[0],42,tall]],'rgba(255,255,255,.13)');
        pinQuad(s,c,[[x[0],42,tall],[x[0],end,tall],[x[1],end,tall],[x[1],42,tall]],frame[0]);
        var inner=x[0]<240?-3:3,a=pinPoint(s,x[0]+inner,42,tall),b=pinPoint(s,x[0]+inner,end,tall);line(c,a[0],a[1],b[0],b[1],1.6,'rgba(255,255,255,.55)');
      });
      if(xmasOn()&&high[1]>-40){
        var left=pinPoint(s,14,42,back),right=pinPoint(s,466,42,back);xm.snowCap(c,left[0],left[1],right[0]-left[0],8);
      }
    }
    function drawPinApron(s,c){
      var t=s.table,y=t.height-18,tall=42,edge=pinPoint(s,12,y+14,tall),right=pinPoint(s,468,y+14,tall),h=viewHeight(s);
      if(edge[1]>h+40)return;
      // Below the rim the front of the cabinet drops straight down to the lower screen edge.
      if(edge[1]<h){
        var front=c.createLinearGradient(0,edge[1],0,h+1);front.addColorStop(0,'rgba(0,0,0,.28)');front.addColorStop(1,'rgba(0,0,0,.6)');
        [t.skin.frame[0],front].forEach(function(color){c.fillStyle=color;c.fillRect(edge[0],edge[1],right[0]-edge[0],h-edge[1]);});
        c.fillStyle='rgba(0,0,0,.22)';c.fillRect(edge[0],edge[1],right[0]-edge[0],7);
        if(h-edge[1]>44){round(c,185,edge[1]+18,110,24,12,'rgba(0,0,0,.35)');text(c,t.name.toUpperCase(),240,edge[1]+34,12,t.skin.frame[0]);}
      }
      pinQuad(s,c,[[12,y,tall],[468,y,tall],[468,y+14,tall],[12,y+14,tall]],t.skin.frame[0]);
      var a=pinPoint(s,14,y+2,tall),b=pinPoint(s,466,y+2,tall);line(c,a[0],a[1],b[0],b[1],2,'rgba(255,255,255,.5)');
    }
    function drawPinBall(s,c){
      var b=s.ball,at;
      if(s.ride){
        // On a ramp the ball follows exactly the lifted track that is on screen.
        var track=liftedRoute(s,s.table.routes[s.ride.index]),p=ridePoint(track.route,s.ride.t);at=[p[0]*track.scale,p[1]*track.scale-6,pinPoint(s,b.x,b.y,30)[2]];
      }else at=pinPoint(s,b.x,b.y,11);
      c.save();c.translate(at[0],at[1]);c.scale(at[2]*1.06,at[2]*1.06);
      dot(c,0,0,12,s.table.skin.ballRim);
      var shine=c.createRadialGradient(-4,-5,1,1,2,12);
      shine.addColorStop(0,'#fff');shine.addColorStop(.3,'#e9f1f8');shine.addColorStop(.62,'#93a5ba');shine.addColorStop(.86,'#3f5069');shine.addColorStop(1,'#8fa3ba');dot(c,0,0,11,shine);
      oval(c,0,6.5,6,2.2,'rgba(255,255,255,.28)');dot(c,-4,-5,2.6,'#fff');
      c.restore();
    }
    function drawPin(s){
      var c=s.ctx,table=s.table,skin=table.skin,xmas=xmasOn(),h=viewHeight(s),items=[],ballX=s.ball.x;
      function add(y,draw){if(pinPoint(s,240,y,0)[1]<h+90&&pinPoint(s,240,y,0)[1]>-140)items.push({y:y,draw:draw});}
      // Upright things are painted in table coordinates around their foot (x,y); r = size of the shadow.
      function stand(x,y,r,lift,paint){
        add(y,function(){
          if(r){var f=pinPoint(s,x+4,y+3,0);oval(c,f[0],f[1],r*f[2],r*.42*f[2],'rgba(8,8,26,.3)');}
          var p=pinPoint(s,x,y,lift);c.save();c.translate(p[0],p[1]);c.scale(p[2],p[2]);c.translate(-x,-y);paint(c);c.restore();
        });
      }
      c.lineJoin='round';sky(s,skin.sky[0],skin.sky[1]);
      layPinFloor(s,stand);
      drawPinWalls(s,c);
      table.routes.forEach(function(route){
        var track=liftedRoute(s,route);
        c.save();c.scale(track.scale,track.scale);skin.route(c,track.route,routeOpen(s,route),table.funnel,s);c.restore();
      });
      table.rails.forEach(function(r){add(barDepth(r,ballX),function(){
        pinBlock(s,c,r,20,14,skin.side,function(q){
          skin.rail(c,q);if(!xmas)return;
          var len=Math.hypot(q[2]-q[0],q[3]-q[1]),n=Math.max(2,Math.round(len/24)),pts=[];for(var k=0;k<=n;k++)pts.push([q[0]+(q[2]-q[0])*k/n,q[1]+(q[3]-q[1])*k/n-6]);
          xm.string(c,pts,s.elapsed,{r:2.6,wire:'rgba(20,30,40,.7)',offset:Math.round(r[0])});
        });
      });});
      (table.slings||[]).forEach(function(r){add(barDepth(r,ballX),function(){
        pinBlock(s,c,r,20,13,'#1b4f87',function(q){line(c,q[0],q[1],q[2],q[3],14,'#2f7fd1');line(c,q[0],q[1],q[2],q[3],5,'#ffe27a');});
      });});
      table.bumpers.forEach(function(p,i){add(p[1],function(){
        var post=skin.post,glow=s.flash[i]>s.elapsed,tall=post.height,foot,z;
        for(z=0;z<=tall;z+=2){foot=pinPoint(s,p[0],p[1],z);oval(c,foot[0],foot[1],post.r*foot[2],post.r*.82*foot[2],z>tall-5?post.rim:post.color);}
        c.save();c.translate(foot[0],foot[1]-(post.flat?0:6*foot[2]));var pop=foot[2]*(glow?1.08:1);c.scale(pop,pop*(post.flat?.84:1));
        c.translate(-p[0],-p[1]);skin.bumper(c,p,i,glow,s);
        // Christmas: every bumper becomes a bauble with a golden cap and hook.
        if(xmas){c.fillStyle='#e7c46e';c.fillRect(p[0]-7,p[1]-33,14,7);c.strokeStyle='#e7c46e';c.lineWidth=2;c.beginPath();c.arc(p[0],p[1]-36,4,Math.PI,0);c.stroke();c.fillStyle='rgba(0,0,0,.25)';c.fillRect(p[0]-7,p[1]-28,14,2);}
        c.restore();
      });});
      table.flippers.forEach(function(deck){(deck.sides||bothSides).forEach(function(side){
        var r=paddle(s,side,deck);
        add(barDepth(r,ballX),function(){pinBlock(s,c,r,17,20,'#13182f',function(q){
          line(c,q[0],q[1],q[2],q[3],20,xmas?'#f6ede0':deck.color);
          if(xmas&&c.setLineDash){c.setLineDash([7,7]);line(c,q[0],q[1],q[2],q[3],16,'#d13b4a');c.setLineDash([]);}
          line(c,q[0],q[1]-2,q[2],q[3]-2,xmas?4:9,'#f6e8d5');line(c,q[0],q[1]-8,q[2],q[3]-8,1.6,'rgba(255,255,255,.65)');
          dot(c,q[0],q[1],7,'#5b5671');dot(c,q[0]-1,q[1]-1,3,'#c2d0db');
        });});
      });});
      var above=s.ride||s.hold;
      if(!above)add(s.ball.y,function(){drawPinBall(s,c);});
      items.sort(function(a,b){return a.y-b.y;}).forEach(function(item){item.draw();});
      if(above)drawPinBall(s,c);
      drawPinApron(s,c);
      if(table.hud)table.hud(c,s);
      if(s.notice&&s.elapsed<s.notice.until)round(c,70,table.hud?50:14,340,27,13,skin.banner);
      banner(s);
    }
    // Number balls share one world. Only settled overflow counts, so a falling
    // ball can still save a full jar by starting a chain near the rim.
    var ink='#18344a', cream='#fff7df';
    var ballColors=['#98dfcf','#ffc36b','#ff998d','#adc5ff','#d1a4e9','#8bd3ea','#f6d771'];
    // The host may tune the jar: host.mergeJar={radiusBase,radiusGrowth,lineY}.
    // radiusGrowth is added per doubling; settled balls above lineY fill the jar.
    function jar(){var j=host.mergeJar||{};return {base:j.radiusBase||14,growth:j.radiusGrowth||5,lineY:j.lineY||174};}
    function radius(value){var j=jar();return j.base+Math.log2(value)*j.growth;}
    function aim(s,x){
      var r=radius(s.current);
      s.aimX=clamp(x,56+r,424-r);
    }
    function dropBall(s){
      if(s.elapsed<s.readyAt)return;
      s.balls.push({x:s.aimX,y:116,r:radius(s.current),value:s.current,vx:0,vy:0,born:s.elapsed});
      s.current=s.next;
      var pool=s.largest>=32?[2,2,4,4,8]:[2,2,4];
      s.next=pool[Math.floor(Math.random()*pool.length)];
      aim(s,s.aimX);
      s.readyAt=s.elapsed+.42;
    }
    function mergePointer(s,phase,p){
      if(phase==='cancel'||!begin('merge'))return;
      aim(s,p.x);
      if(phase==='up')dropBall(s);
    }
    function mergeAction(s,a){
      if(['left','right','fire'].indexOf(a)<0||!begin('merge'))return;
      if(a==='fire')dropBall(s);
      else aim(s,s.aimX+(a==='left'?-18:18));
    }
    function contain(b){
      if(b.x<56+b.r||b.x>424-b.r){
        b.x=clamp(b.x,56+b.r,424-b.r);
        b.vx*= -.25;
      }
      if(b.y>593-b.r){
        b.y=593-b.r;
        b.vy=-Math.max(0,b.vy)*.12;
        b.vx*=.94;
      }
    }
    function ballStep(s,dt){
      dt=tick(s,dt);
      if(!dt)return;
      s.balls.forEach(function(b){b.vy+=840*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;contain(b);});
      for(var i=0;i<s.balls.length;i++){
        var a=s.balls[i];
        for(var j=i+1;j<s.balls.length;j++){
          var b=s.balls[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
          if(d>=a.r+b.r)continue;
          if(a.value===b.value){
            a.x=(a.x+b.x)/2;a.y=(a.y+b.y)/2;a.vx=(a.vx+b.vx)/2;a.vy=-38;
            a.value*=2;a.r=radius(a.value);a.born=s.elapsed;
            s.score+=a.value;s.largest=Math.max(s.largest,a.value);
            s.balls.splice(j,1);contain(a);break;
          }
          // A tiny lateral bias lets a ball roll off a perfectly centred stack.
          if(Math.abs(dx)<.01){dx=.1;d=Math.hypot(dx,dy);}
          var nx=dx/d,ny=dy/d,overlap=a.r+b.r-d;
          var share=b.r*b.r/(a.r*a.r+b.r*b.r);
          a.x-=nx*overlap*share;a.y-=ny*overlap*share;
          b.x+=nx*overlap*(1-share);b.y+=ny*overlap*(1-share);
          var impulse=Math.min(0,(b.vx-a.vx)*nx+(b.vy-a.vy)*ny)*1.12;
          a.vx+=impulse*nx*share;a.vy+=impulse*ny*share;
          b.vx-=impulse*nx*(1-share);b.vy-=impulse*ny*(1-share);
          contain(a);contain(b);
        }
      }
      var high=s.balls.some(function(b){return s.elapsed-b.born>.85&&b.y-b.r<jar().lineY&&Math.abs(b.vy)<65;});
      s.overflow=high?s.overflow+dt:0;
      if(s.overflow>=1.5)host.lose('merge','Das Glas ist voll!');
    }
    // Retry: remove the highest balls until the stack is well below the rim.
    function recoverMerge(s){
      s.balls=s.balls.filter(function(b){return b.y-b.r>=jar().lineY+126;});s.overflow=0;s.readyAt=s.elapsed;
      notice(s,'Oberen Rand freigeräumt');
    }
    // Christmas: "Kugelglas". Every number is a glass bauble with its own colour and pattern.
    var BAUBLES=['#d23c4b','#2f8a5f','#f0a03c','#3f7fd0','#7c3a8a','#e8b65a','#9fb3c8','#e0607e','#1f8a8a','#b0452c','#5b6fd6'];
    function paintBall(c,x,y,r,value){
      if(xmasOn()){
        var n=Math.log2(value)-1,color=BAUBLES[n%BAUBLES.length],kind=n%3;
        dot(c,x,y+2,r,'rgba(10,20,40,.55)');
        xm.bauble(c,x,y,r-1,color,{band:kind===0?'rgba(255,214,122,.85)':null,dots:kind===1?'rgba(255,255,255,.55)':null,stripes:kind===2?'rgba(255,255,255,.22)':null,cap:r>18,capColor:'#e7c46e'});
        var size=Math.round(r*.78);c.font='bold '+size+'px system-ui,sans-serif';c.textAlign='center';c.lineWidth=Math.max(2,r*.12);c.strokeStyle='rgba(20,20,40,.75)';c.lineJoin='round';c.strokeText(String(value),x,y+r*.26);c.fillStyle='#fffaf0';c.fillText(String(value),x,y+r*.26);
        return;
      }
      dot(c,x,y+2,r,ink);
      dot(c,x,y,r-1,ballColors[(Math.log2(value)-1)%ballColors.length]);
      dot(c,x-r*.38,y-r*.48,r*.12,'#fff8ea');
      text(c,String(value),x,y+r*.26,Math.round(r*.81),ink);
    }
    function drawMerge(s){
      var c=s.ctx;
      var xmas=xmasOn();
      if(xmas){
        // A frosty window behind the jar: night, snowfall, a garland and a little candle row.
        round(c,0,0,480,640,0,'#3a2418');round(c,14,14,452,610,10,'#14234a');xm.snow(c,480,640,s.elapsed,40,{speed:16,alpha:.6});
        c.strokeStyle='#1f6a52';c.lineWidth=9;c.lineCap='round';c.beginPath();for(var k=0;k<=22;k++){var gx=10+k*460/22,gy=12+Math.sin(Math.PI*k/22)*8;if(k)c.lineTo(gx,gy);else c.moveTo(gx,gy);}c.stroke();
        xm.string(c,xm.sag(10,15,470,15,8,22),s.elapsed,{r:2.8,wire:'rgba(0,0,0,0)'});
        round(c,40,600,400,26,6,'#6b4a35');round(c,40,600,400,5,3,'#8a5a36');
        round(c,46,143,388,462,24,'rgba(214,236,248,.85)');round(c,56,146,368,447,16,'#1b2c4a');c.fillStyle='rgba(255,255,255,.18)';c.fillRect(66,160,10,420);c.fillRect(82,170,4,380);
      }else{
      round(c,0,0,480,640,0,'#20394f');if(host.boardDecor)host.boardDecor(c,480,640,s.elapsed,false);
      round(c,46,143,388,462,24,'#78b9b4');
      round(c,56,146,368,447,16,'#29495d');}
      text(c,'Danach',374,39,17,cream);paintBall(c,374,78,23,s.next);
      text(c,'Ziel: '+(s.largest<16?16:s.largest*2),42,45,19,cream,'left');
      for(var x=58;x<423;x+=20)line(c,x,jar().lineY,x+10,jar().lineY,3,s.overflow?'#ff927c':'#e6c691');
      for(var y=144;y<575;y+=18)dot(c,s.aimX,y,1.8,'#83b1b9');
      s.balls.forEach(function(b){paintBall(c,b.x,b.y,b.r,b.value);});
      if(s.elapsed>=s.readyAt)paintBall(c,s.aimX,116,radius(s.current),s.current);
      text(c,s.overflow?'Achtung, der Stapel ist am Rand!':'Gleiche Zahlen rollen zusammen',240,628,16,cream);
    }

    var shapes=[
      [[0,0],[1,0]], [[0,0],[1,0],[2,0]], [[0,0],[1,0],[0,1]],
      [[0,0],[1,0],[0,1],[1,1]], [[0,0],[1,0],[2,0],[1,1]],
      [[0,0],[0,1],[0,2],[1,2]], [[0,0],[1,0],[2,0],[3,0]],
      [[0,0],[1,0],[1,1],[2,1]], [[0,0],[0,1],[0,2],[1,2],[2,2]]
    ];
    var crates=['#f0af64','#7fc6ba','#ef9889','#adade1','#85b9db'];
    function rotated(cells){
      var maxY=Math.max.apply(null,cells.map(function(p){return p[1];}));
      return cells.map(function(p){return [maxY-p[1],p[0]];});
    }
    function fits(s,cells,x,y){
      return cells.every(function(p){
        var col=x+p[0],row=y+p[1];
        return col>=0&&col<8&&row>=0&&row<8&&!s.board[row*8+col];
      });
    }
    function hasBerth(s){
      return s.tray.some(function(piece){
        if(!piece)return false;
        var cells=piece.cells;
        for(var turn=0;turn<4;turn++){
          for(var n=0;n<64;n++)if(fits(s,cells,n%8,Math.floor(n/8)))return true;
          cells=rotated(cells);
        }
        return false;
      });
    }
    function loadCargo(s){
      s.load++;
      var count=s.load<3?4:s.load<5?7:shapes.length;
      s.tray=[0,1,2].map(function(slot){
        var id=s.load===1?[1,2,0][slot]:Math.floor(Math.random()*count);
        return {cells:shapes[id],color:1+(id+slot)%crates.length};
      });
      s.selected=0;
    }
    function initHarbor(s){
      s.board=Array(64).fill(0);
      for(var i=56;i<61;i++)s.board[i]=2;
      s.load=0;s.lines=0;s.col=5;s.row=7;
      loadCargo(s);
    }
    // Retry: clear the upper half of the quay and keep the remaining cargo.
    function recoverHarbor(s){
      for(var i=0;i<32;i++)s.board[i]=0;
      notice(s,'Halber Kai freigeräumt');
    }
    function berth(s){
      var piece=s.tray[s.selected];
      if(!fits(s,piece.cells,s.col,s.row)){notice(s,'Hier fehlt Platz');return;}
      piece.cells.forEach(function(p){s.board[(s.row+p[1])*8+s.col+p[0]]=piece.color;});
      var rows=[],cols=[];
      for(var y=0;y<8;y++){
        var row=true,col=true;
        for(var x=0;x<8;x++){if(!s.board[y*8+x])row=false;if(!s.board[x*8+y])col=false;}
        if(row)rows.push(y);
        if(col)cols.push(y);
      }
      var cleared=rows.length+cols.length;
      if(cleared){
        s.board=s.board.map(function(v,n){return rows.indexOf(Math.floor(n/8))>=0||cols.indexOf(n%8)>=0?0:v;});
        s.lines+=cleared;
        notice(s,cleared===1?'Eine Linie verschifft!':cleared+' Linien auf einmal!');
      }
      s.score+=piece.cells.length+10*cleared*cleared;
      s.tray[s.selected]=null;
      s.selected=s.tray.findIndex(function(p){return !!p;});
      if(s.selected<0)loadCargo(s);
      if(!hasBerth(s)){drawHarbor(s);host.lose('harbor','Der Hafen ist voll!');}
    }
    function harborAction(s,a){
      if(!begin('harbor'))return;
      if(a==='rotate')s.tray[s.selected].cells=rotated(s.tray[s.selected].cells);
      if(a==='next'){do{s.selected=(s.selected+1)%3;}while(!s.tray[s.selected]);}
      if(a==='left'||a==='right')s.col=clamp(s.col+(a==='left'?-1:1),0,7);
      if(a==='up'||a==='down')s.row=clamp(s.row+(a==='up'?-1:1),0,7);
      if(a==='fire')berth(s);
    }
    function harborPointer(s,phase,p){
      if(phase==='cancel'||!begin('harbor'))return;
      if(phase==='down'&&p.y>=495&&p.y<=605){
        var slot=clamp(Math.floor(p.x/160),0,2);
        if(s.tray[slot])s.selected=slot;
      }
      var x=Math.floor((p.x-32)/52),y=Math.floor((p.y-63)/52);
      if(x<0||x>=8||y<0||y>=8)return;
      s.col=x;s.row=y;
      if(phase==='up')berth(s);
    }
    // Christmas: "Geschenkehafen". Each crate colour becomes wrapping paper with its own ribbon.
    var GIFTWRAP=[['#d23c4b','#ffd27a'],['#2f8a5f','#fff6e3'],['#f0a03c','#a52634'],['#7c3a8a','#ffd27a'],['#3f7fd0','#ffffff']];
    function crate(c,x,y,size,color){
      if(xmasOn()){var k=crates.indexOf(color),wrap=GIFTWRAP[k<0?0:k];round(c,x+2,y+2,size-4,size-4,4,wrap[0]);
        if(size>30){c.fillStyle='rgba(255,255,255,.14)';for(var d=0;d<3;d++)for(var e=0;e<3;e++)if((d+e)%2)dot(c,x+size*(.22+d*.28),y+size*(.22+e*.28),size*.05,'rgba(255,255,255,.22)');}
        c.fillStyle=wrap[1];c.fillRect(x+size/2-size*.06,y+2,size*.12,size-4);c.fillRect(x+2,y+size/2-size*.06,size-4,size*.12);
        if(size>30){var bx=x+size/2,by=y+size/2;c.fillStyle=wrap[1];c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=1;[-1,1].forEach(function(dir){c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(bx+dir*12,by-12,bx+dir*11,by-1);c.quadraticCurveTo(bx+dir*6,by+3,bx,by);c.fill();c.stroke();});dot(c,bx,by,3,wrap[1]);}
        return;}
      round(c,x+2,y+2,size-4,size-4,4,color);
      line(c,x+6,y+size-7,x+size-7,y+6,2,'#3e5157');
    }
    function drawHarbor(s){
      var c=s.ctx,piece=s.tray[s.selected];
      var xmas=xmasOn();
      if(xmas){
        // A snowy winter harbour at night: dark water, lit crane and a light string on the quay.
        var water=c.createLinearGradient(0,0,0,640);water.addColorStop(0,'#0d1d3c');water.addColorStop(1,'#123a52');c.fillStyle=water;c.fillRect(0,0,480,640);
        for(var w=0;w<14;w++){c.strokeStyle='rgba(180,210,240,.08)';c.lineWidth=2;var wy=500+w*11,off=Math.sin(xm.time(s.elapsed)+w)*12;c.beginPath();c.moveTo(off,wy);c.quadraticCurveTo(240+off,wy-4,480+off,wy);c.stroke();}
        xm.snow(c,480,640,s.elapsed,34,{speed:14,alpha:.55});
      }else{round(c,0,0,480,640,0,'#184956');if(host.boardDecor)host.boardDecor(c,480,640,s.elapsed,false);}
      text(c,'Ladung '+s.load,32,39,23,cream,'left');
      text(c,s.notice&&s.notice.until>s.elapsed?s.notice.text:'8 × 8',448,39,18,cream,'right');
      round(c,25,56,430,430,8,xmas?'#8a5a36':'#bf976c');
      if(xmas){xm.snowCap(c,25,57,430,9);}
      s.board.forEach(function(v,n){
        var x=32+n%8*52,y=63+Math.floor(n/8)*52;
        c.fillStyle=xmas?(n%2===Math.floor(n/8)%2?'#dfe8f2':'#ecf2f8'):(n%2===Math.floor(n/8)%2?'#28505c':'#315b65');c.fillRect(x,y,52,52);
        if(v)crate(c,x,y,52,crates[v-1]);
      });
      var valid=fits(s,piece.cells,s.col,s.row);
      piece.cells.forEach(function(p){
        var x=s.col+p[0],y=s.row+p[1];
        if(x>=8||y>=8)return;
        c.strokeStyle=xmas?(valid?'#1f8a5a':'#d23c4b'):valid?'#a1ffca':'#ff997b';c.lineWidth=3;c.strokeRect(35+x*52,66+y*52,46,46);
      });
      if(xmas)xm.string(c,xm.sag(25,490,455,490,8,18),s.elapsed,{r:3,wire:'#2a1a12'});
      s.tray.forEach(function(item,i){
        round(c,9+i*156,505,150,94,12,i===s.selected?'#f4d7a0':xmas?'#2c3f63':'#37616c');
        if(!item)return;
        var w=Math.max.apply(null,item.cells.map(function(p){return p[0];}))+1;
        var h=Math.max.apply(null,item.cells.map(function(p){return p[1];}))+1;
        item.cells.forEach(function(p){crate(c,84+i*156+(p[0]-w/2)*22,552+(p[1]-h/2)*22,22,crates[item.color-1]);});
      });
      text(c,'Fracht wählen · auf den Kai setzen',240,626,17,cream);
    }

    var definitions={
      merge:{title:'Kugel-Merge',fixedHeight:640,
        help:'Ziehe zum Zielen und lass los. Zwei gleiche Kugeln ergeben die doppelte Zahl. Die nächste Kugel siehst du oben rechts.',keys:'Mit der Tastatur: Pfeile und Leertaste.',
        init:function(s){s.balls=[];s.current=2;s.next=2;s.largest=2;s.aimX=240;s.readyAt=0;s.overflow=0;},
        update:ballStep,draw:drawMerge,recover:recoverMerge,action:mergeAction,pointer:mergePointer},
      harbor:{title:'Blockhafen',fixedHeight:640,
        help:'Wähle unten eine Fracht und tippe auf ihr linkes oberes Zielfeld. Volle Reihen und Spalten werden verschifft. Fülle zuerst die Lücke unten rechts!',keys:'Mit der Tastatur: Pfeile bewegen, N wechselt, R dreht, Leertaste setzt.',
        init:initHarbor,update:tick,draw:drawHarbor,recover:recoverHarbor,action:harborAction,pointer:harborPointer},
      golf:{title:'Mini-Golf',fixedHeight:640,help:'Ziehe auf der Bahn zurück und lasse los. Die Linie zeigt das Ziel. Weiße Punkte zeigen den Weg, wenn er nicht gerade verläuft.',keys:'Am Rechner: ← → zielen, ↑ ↓ für die Kraft, Leertaste schlägt.',init:function(s){s.hole=1;golfCourse(s);},update:updateGolf,draw:drawGolf,recover:function(s){s.strokes=0;},action:golfAction,pointer:golfPointer},
      grab:{title:'Schatzgreifer',minHeight:640,maxHeight:1120,help:'Tippe zum Start und wieder zum Werfen. Tiefe Fische bringen mehr. Fänge in Serie zählen ×2 und ×3. Rette die Beute vor dem Hai, er jagt sie auch hinauf und hinab und dreht dafür einmal um. Du kannst ihn selbst angeln (+2000): Er schwimmt sofort los. Tippe mindestens 4-mal pro Sekunde, sonst zieht er die Leine aus dem Bild (−1000). Müll kostet 500 Punkte. Goldfisch: +10 Sekunden. Oben rechts erscheint ein Wunschfisch: Er schwimmt gleich einmal schnell und leuchtend vorbei und bringt 1000 Punkte. Zum Schluss kommt der Schwarm.',keys:'Am Rechner: Leertaste wirft.',init:function(s){s.reef=1;s.angle=0;resetHook(s);fillSeabed(s);},update:updateGrab,draw:drawGrab,recover:resetHook,extend:extendGrab,
        action:function(s,a){if(a!=='fire')return;if(s.phase==='fight'){tapFight(s);return;}if(s.phase!=='swing')return;if(s.awaitingStart){begin('grab');return;}s.phase='out';}},
      pinball:{title:'Taschen-Flipper',maxHeight:1120,help:'Tippe links oder rechts. Halte gedrückt, um die Kugel zu fangen; loslassen und erneut drücken schießt.',keys:'Am Rechner: Pfeiltasten.',tables:pinTables,init:function(s){s.table=pinTables[s.tableId]||pinTables.orbit;s.lamps=[false,false,false];s.flash=[];s.coinTier=0;s.coinFlash=[];s.notice=null;s.boost=1;fillCoins(s);if(s.table.reset)s.table.reset(s);servePin(s);},update:updatePin,draw:drawPin,recover:servePin,
        action:function(s,a,pressed){
          if(a!=='left'&&a!=='right')return;
          if(!pressed){s.keys[a]=false;return;}
          if(!begin('pinball')||s.keys[a])return;
          s.played=true;
          s.keys[a]=true;s.flips[a]=.12;sound('flip');
        }},
      doodle:{title:'Wolkenhüpfer',help:'Du springst automatisch. Halte links/rechts oder ziehe die Figur. Federn tragen dich höher.',init:initDoodle,update:updateDoodle,draw:drawDoodle,recover:recoverDoodle},
      tiles:{title:'2048',help:'Wische in eine Richtung. Gleiche Zahlen verschmelzen. Erreiche 2048!',init:initTiles,update:updateTiles,draw:drawTiles,recover:recoverTiles},
      maze:{title:'Käsejagd',help:'Tippe zum Starten. Sammle alle Krümel. Wische oder nutze die Pfeile. Nach einem Stück Käse laufen die Katzen weg und du kannst sie fangen.',init:initMaze,update:updateMaze,draw:drawMaze,recover:recoverMaze},
      asteroid:{title:'Meteorflug',help:'Halte und bewege deinen Finger im Spielfeld: Das Schiff dreht sich zum Finger und gibt Schub. Beim Loslassen gleitet es weiter. Es feuert automatisch.',init:initAsteroid,update:updateAsteroid,draw:drawAsteroid,recover:recoverAsteroid}
    };
    function action(kind,a,pressed){
      var s=g(kind);if(!s||s.pausedAt!=null||!s.active)return;
      if(definitions[kind].action){if(pressed!==false||kind==='pinball')definitions[kind].action(s,a,pressed!==false);return;}
      // Both arrows may be down at once: letting go of one leaves the other in charge.
      if(pressed===false){if(kind==='doodle'&&s.axis===(a==='left'?-1:a==='right'?1:0))s.axis=0;if(kind==='asteroid')s.keys[a]=false;return;}
      if((kind==='tiles'||kind==='maze')&&['left','right','up','down'].indexOf(a)<0)return;
      if(kind==='doodle'&&a!=='left'&&a!=='right')return;
      if(!begin(kind))return;
      if(kind==='tiles'){tilesAction(s,a);return;}
      if(kind==='maze'){var d={left:{x:-1,y:0},right:{x:1,y:0},up:{x:0,y:-1},down:{x:0,y:1}}[a];if(d)s.wanted=d;}
      if(kind==='doodle'&&(a==='left'||a==='right')){s.pointerX=null;s.axis=a==='left'?-1:1;}
      if(kind==='asteroid'&&Object.prototype.hasOwnProperty.call(s.keys,a))s.keys[a]=true;
    }
    return {kinds:KINDS,definitions:definitions,action:action,update:function(kind,dt){var s=g(kind);if(!s||!s.running||s.pausedAt!=null)return;
      if(kind==='golf'||kind==='pinball'||kind==='merge'){
        for(var left=dt;left>1e-8&&s.running;left-=1/120)definitions[kind].update(s,Math.min(left,1/120));
      }else definitions[kind].update(s,dt);},draw:function(kind){var s=g(kind);if(s){if(host.prepare)s.renderScale=host.prepare(s.canvas,s.ctx,480,viewHeight(s));definitions[kind].draw(s);}},resize:function(kind,oldHeight){var s=g(kind);if(!s)return;if(kind==='pinball')s.camera=cameraAt(s,s.ball.y-pinSpan(s)*.55);if(kind==='doodle')s.cameraY+=oldHeight-viewHeight(s);if(kind==='asteroid'){s.touchTarget=null;var ratio=viewHeight(s)/oldHeight;s.ship.y*=ratio;s.rocks.concat(s.shots,s.sparks).forEach(function(p){p.y*=ratio;});}}};
  }
  var api={create:create,mergeLine:mergeLine,slideBoard:slideBoard,canMove:canMove,kinds:KINDS,xmas:xmas};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.VocabArcade=api;
})(typeof window!=='undefined'?window:this);
