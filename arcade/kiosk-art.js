/* Tierische Leckerbude, MIT: all drawing. Stage 480 wide, 640 to 860 high; everything is procedural. */
(function(global){
  'use strict';
  var K=typeof module!=='undefined'&&module.exports?require('./kiosk.js'):global.Kiosk,TAU=Math.PI*2,W=480,COUNTER=368;
  function rgb(h){return [1,3,5].map(function(i){return parseInt(h.slice(i,i+2),16);});}
  function mix(a,b,t){var x=rgb(a),y=rgb(b);return '#'+x.map(function(v,i){return Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0');}).join('');}
  function lite(h,t){return mix(h,'#fff6e0',t);}
  function dark(h,t){var k=[.72,1.12,.92];return '#'+rgb(h).map(function(v,i){return Math.round(Math.max(0,v*(1-t*k[i]))).toString(16).padStart(2,'0');}).join('');} // warm, saturated shade
  function clamp(v){return Math.max(0,Math.min(1,v));}
  function back(t){t=clamp(t)-1;return 1+2.7*t*t*t+1.7*t*t;}
  function ell(c,x,y,rx,ry,fill,rot){c.beginPath();c.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),rot||0,0,TAU);if(fill){c.fillStyle=fill;c.fill();}}
  function rr(c,x,y,w,h,r,fill){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}}
  function p(c,d,fill,stroke,w){var q=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(q);}if(stroke){c.strokeStyle=stroke;c.lineWidth=w||3;c.lineCap=c.lineJoin='round';c.stroke(q);}}
  function lin(c,x0,y0,x1,y1,stops){var g=c.createLinearGradient(x0,y0,x1,y1);stops.forEach(function(s,i){g.addColorStop(i/(stops.length-1),s);});return g;}
  // Soft clay ball: light from the upper left, warm bounce light below.
  function clay(c,x,y,rx,ry,color,rot){
    c.save();c.translate(x,y);if(rot)c.rotate(rot);c.scale(rx,ry);
    var g=c.createRadialGradient(-.35,-.45,.05,0,0,1.02);g.addColorStop(0,lite(color,.42));g.addColorStop(.45,color);g.addColorStop(.88,dark(color,.2));g.addColorStop(1,dark(color,.12));
    c.beginPath();c.arc(0,0,1,0,TAU);c.fillStyle=g;c.fill();c.restore();
  }
  function shine(c,x,y,rx,ry,rot,a){c.save();c.globalAlpha*=a||.55;ell(c,x,y,rx,ry,'#fff',rot);c.restore();}

  // ---------- dishes, drawn around 0,0 in a 100 x 100 box ----------
  function donut(c,icing,crumbs){
    clay(c,0,4,41,35,'#dd9a55');
    c.fillStyle=lin(c,0,-34,0,26,[lite(icing,.3),icing,dark(icing,.18)]);
    c.beginPath();c.moveTo(-38,-2);c.bezierCurveTo(-38,-42,38,-42,38,-2);c.bezierCurveTo(39,14,29,10,26,17);c.bezierCurveTo(21,27,14,17,8,21);c.bezierCurveTo(0,28,-6,19,-13,22);c.bezierCurveTo(-22,28,-25,12,-30,12);c.bezierCurveTo(-37,12,-38,6,-38,-2);c.fill();
    ell(c,0,-5,13,9,dark('#b87437',.25));ell(c,0,-2,11,6.5,'#e8b06e');
    [[-25,-9,.5],[-17,-22,2],[-2,-25,.3],[15,-21,1.2],[26,-9,2.4],[22,5,.6],[5,12,1.7],[-12,11,.2],[-26,3,1.4]].forEach(function(s,i){c.save();c.translate(s[0],s[1]);c.rotate(s[2]);rr(c,-4.5,-1.8,9,3.6,1.8,crumbs[i%crumbs.length]);c.restore();});
    shine(c,-20,-20,9,3.5,-.6,.6);
  }
  function drink(c,color,fruit){
    p(c,'M8 -18 L20 -47 L33 -49','','#fff',6);p(c,'M8 -18 L20 -47 L33 -49','','#f2637e',2);
    c.save();p(c,'M-26 -24 L26 -24 L19 40 Q18 45 12 45 H-12 Q-18 45 -19 40 Z','rgba(225,244,255,.75)');
    c.clip(new Path2D('M-26 -24 L26 -24 L19 40 Q18 45 12 45 H-12 Q-18 45 -19 40 Z'));
    c.fillStyle=lin(c,0,-12,0,45,[lite(color,.35),color,dark(color,.22)]);c.fillRect(-30,-12,60,60);
    ell(c,0,-12,25,4,lite(color,.55));
    [[-9,2,.3],[8,8,-.4]].forEach(function(i){c.save();c.translate(i[0],i[1]);c.rotate(i[2]);rr(c,-8,-8,16,16,4,'rgba(255,255,255,.42)');c.restore();});
    [[-10,26],[3,32],[11,24],[-3,20]].forEach(function(b){ell(c,b[0],b[1],2,2,'rgba(255,255,255,.65)');});
    c.restore();rr(c,-20,-16,5,46,2.5,'rgba(255,255,255,.6)');
    if(fruit==='berry'){clay(c,-22,-27,9,9,'#d5315d');clay(c,-10,-31,8,8,'#7b3fb0');p(c,'M-24 -36q4 -8 10 -6q-3 7 -10 6Z','#58b368');}
    else{ell(c,-21,-27,14,14,'#57ad3f');ell(c,-21,-27,11.5,11.5,'#ecf8b8');for(var i=0;i<6;i++){c.save();c.translate(-21,-27);c.rotate(i*TAU/6);p(c,'M0 -2L3.6 -9.5Q0 -11.5 -3.6 -9.5Z','#9fd84f');c.restore();}}
  }
  var DISH={
    donut:function(c){donut(c,'#ff8fb7',['#fff','#ffe066','#7fd8ff','#b98cff']);},
    choco:function(c){donut(c,'#70402e',['#fff3d6','#ffb45e','#f7e3c0']);},
    cake:function(c){
      ell(c,0,34,44,11,'#fff');ell(c,0,32,44,10,lin(c,-44,0,44,0,['#e8f0fb','#fff','#cfd9ea']));
      p(c,'M-34 -8 L34 -14 L34 22 Q34 28 28 29 L-30 32 Q-34 32 -34 27Z',lin(c,0,-14,0,32,['#ffe3a6','#f3bd6e']));
      p(c,'M-34 5 L34 0 V8 L-34 13Z','#ff7d9c');p(c,'M-34 5 L34 0 V3 L-34 8Z','#fff5ec');
      p(c,'M-36 -8 Q-34 -24 6 -30 Q35 -30 36 -14 Q36 -5 30 -7 Q26 4 20 -5 Q14 -8 10 0 Q5 6 0 -3 Q-6 -6 -10 2 Q-15 7 -19 -1 Q-24 -4 -27 3 Q-37 6 -36 -8Z',lin(c,0,-30,0,4,['#fff','#ffe9ee','#ffc9d8']));
      clay(c,5,-36,13,14,'#ea2f4d');p(c,'M-6 -46 Q0 -50 5 -46 Q10 -51 17 -45 Q10 -40 5 -42 Q0 -39 -6 -46Z','#4cae5b');
      [[1,-37],[9,-35],[4,-30],[12,-41]].forEach(function(s){ell(c,s[0],s[1],1.1,1.7,'#ffe9a8');});shine(c,-18,-18,9,3,-.3,.8);
    },
    burger:function(c){
      p(c,'M-40 21 H40 Q40 41 24 41 H-24 Q-40 41 -40 21Z',lin(c,0,20,0,42,['#f2b25f','#c97a34']));
      rr(c,-43,8,86,16,8,lin(c,0,8,0,24,['#8c4c30','#5b2b22']));
      p(c,'M-42 6 H42 L30 13 L18 8 L6 19 L-8 8Z','#ffc93d');
      p(c,'M-45 3 Q-38 -6 0 -6 Q38 -6 45 3 Q40 12 33 5 Q26 13 19 5 Q12 13 5 5 Q-2 13 -9 5 Q-16 13 -23 5 Q-30 13 -35 5 Q-42 11 -45 3Z',lin(c,0,-6,0,11,['#a7df5a','#59ab3c']));
      rr(c,-38,-9,76,8,4,'#ee4f43');
      p(c,'M-42 -8 Q-42 -42 0 -42 Q42 -42 42 -8 Q42 -4 37 -4 H-37 Q-42 -4 -42 -8Z',lin(c,-10,-42,10,-2,['#ffd48a','#eda24c','#c8752f']));
      [[-22,-23,-.5],[-8,-33,.2],[8,-25,.6],[23,-25,.4],[-5,-17,-.2],[30,-14,.7],[-31,-13,-.6]].forEach(function(s){ell(c,s[0],s[1],3.6,2.1,'#fff2cf',s[2]);});shine(c,-18,-33,11,3.5,-.35,.5);
    },
    fries:function(c){
      [[-24,-22,-.22],[-15,-36,-.1],[-6,-28,.03],[3,-42,0],[12,-31,.1],[21,-37,.14],[27,-20,.25],[-19,-12,-.1],[8,-16,.05]].forEach(function(f,i){c.save();c.translate(f[0],f[1]);c.rotate(f[2]);rr(c,-5,0,10,48,2.5,lin(c,-5,0,5,0,[i%2?'#ffe98e':'#ffdf70','#f7bc3a']));rr(c,-5,0,10,5,2,'#fff0b0');c.restore();});
      p(c,'M-32 -3 Q0 16 32 -3 L25 40 Q24 45 18 45 H-18 Q-24 45 -25 40Z',lin(c,-30,0,30,0,['#ff6b62','#e83e48','#b92645']));
      p(c,'M-14 13 Q0 18 14 13 L12 33 Q0 37 -12 33Z','#fff2dc');p(c,'M0 31 C-12 23 -6 16 0 21 C6 16 12 23 0 31Z','#e83e48');
    },
    ice:function(c){
      p(c,'M-21 6 L0 49 L21 6Z',lin(c,-20,0,20,0,['#f8cb83','#e5a250','#bf7638']));c.save();c.clip(new Path2D('M-21 6 L0 49 L21 6Z'));for(var i=-5;i<7;i++)p(c,'M'+(i*9-30)+' 0l40 50M'+(i*9+30)+' 0l-40 50','','rgba(150,83,36,.45)',1.5);c.restore();
      clay(c,-14,-4,18,17,'#ff9dbd');clay(c,14,-4,18,17,'#8fe0cf');clay(c,0,-23,19,18,'#fff0c4');
      p(c,'M-31 1q4 12 9 4q5 9 10 1q4 8 10 0q5 10 10 1q5 8 10 1q6 5 12 -6','','#ffd1df',4);
      clay(c,3,-42,7,7,'#e52f4b');p(c,'M4 -48Q6 -55 13 -54','','#4d8d45',2);shine(c,-7,-30,6,3.5,-.5,.8);
    },
    pizza:function(c){
      p(c,'M-39 -24 Q0 -46 39 -24 L5 43 Q0 49 -5 43Z',lin(c,0,-35,0,45,['#ffd65c','#ffbe42','#f29a35']));
      p(c,'M-39 -23 Q0 -45 39 -23','','#b96c30',14);p(c,'M-39 -25 Q0 -47 39 -25','','#e7a457',9);p(c,'M-30 -31 Q-10 -40 4 -39','','#ffd69a',3);
      p(c,'M-14 20 q-1 13 4 13 q5 0 3 -8Z','#ffd65c');
      [[-13,-13,9],[13,-11,9],[1,11,8.5]].forEach(function(s){clay(c,s[0],s[1],s[2],s[2]*.9,'#dd4538');ell(c,s[0]-2,s[1]-1,1.2,1.2,'#ffb199');ell(c,s[0]+3,s[1]+2,1.2,1.2,'#ffb199');});
      p(c,'M-3 -20q7 -8 11 0q-6 6 -11 0ZM10 5q8 -3 8 5q-7 2 -8 -5Z','#4aa64f');ell(c,-9,3,4,3.2,'#40304a');ell(c,-9,3,1.6,1.2,'#ffd65c');
    },
    berry:function(c){drink(c,'#e24a86','berry');},
    lime:function(c){drink(c,'#8ccf3c','lime');}
  };

  // ---------- guests ----------
  // ear: shape, body: fur, belly/muzzle: second colour
  var LOOK={
    dog:{fur:'#d99a5b',soft:'#fff0d8',ear:'flop',earC:'#8a5230',patch:'#8a5230',nose:'#3b2733',snout:1,tongue:1},
    bunny:{fur:'#f3e6ee',soft:'#ffffff',ear:'long',earC:'#ffb3c8',nose:'#f07c9c',teeth:1},
    bear:{fur:'#a46a43',soft:'#eccb9c',ear:'round',earC:'#e0ac7d',nose:'#3d2430',snout:1},
    cat:{fur:'#8d93b5',soft:'#f2f2ff',ear:'point',earC:'#ffb0c0',nose:'#f07c9c',whisker:1,stripes:'#656a92'},
    frog:{fur:'#79c557',soft:'#dcf3a4',ear:'eyes',wide:1},
    penguin:{fur:'#3f5488',soft:'#ffffff',ear:'none',mask:1,beak:'#ffab3d'},
    chick:{fur:'#ffd84f',soft:'#fff2ad',ear:'tuft',beak:'#ff9138'},
    fox:{fur:'#ef7f3b',soft:'#fff3e2',ear:'point',earC:'#5a3140',nose:'#3b2733',cheeks:1,snout:.75},
    pig:{fur:'#ffa9bd',soft:'#ffc9d5',ear:'fold',earC:'#f0809c',pignose:1}
  };
  var SCARF=['#e8505b','#3fa7d6','#f9c22e','#7a5cc9'];
  function eye(c,x,y,mood,blink,look){
    if(mood==='happy'){p(c,'M'+(x-7)+' '+(y+3)+'q7 -10 14 0','','#35203a',3.6);return;}
    if(blink){p(c,'M'+(x-6)+' '+y+'q6 4 12 0','','#35203a',3.2);return;}
    ell(c,x,y,6.6,8.2,'#35203a');ell(c,x-2+look,y-3,2.7,3.1,'#fff');ell(c,x+2.2+look,y+3,1.4,1.4,'#fff');
  }
  function guest(c,q,t,reduced){
    var L=LOOK[q.species],ratio=q.left/q.patience,mood=q.state==='happy'?'happy':q.state==='angry'?'angry':ratio<.3?'cross':ratio<.6||q.unsure||q.changed>0?'hmm':'calm';
    var beat=reduced?0:Math.sin(t*2.6+q.id),sq=1+beat*.013;
    if(q.state==='happy'&&!reduced)sq=1+Math.sin(q.age*22)*.045;
    var shake=(mood==='cross'||mood==='angry')&&!reduced?Math.sin(t*38)*1.6:0;
    c.save();c.translate(shake,0);c.scale(2-sq,sq);
    // body
    clay(c,0,-18,47,62,L.fur);ell(c,0,-4,30,46,L.soft);
    c.save();c.translate(0,-112);c.rotate(reduced?0:Math.sin(t*1.7+q.id*2)*.035);
    var fur=mood==='angry'?mix(L.fur,'#f04040',.35):L.fur;
    // ears behind the head
    [-1,1].forEach(function(s){c.save();c.scale(s,1);var w=reduced?0:Math.sin(t*3+q.id+s)*.05;
      if(L.ear==='long'){c.translate(20,-38);c.rotate(.13+w+(ratio<.3?.5:0));clay(c,0,-26,12,37,fur);ell(c,0,-24,6,27,L.earC);}
      if(L.ear==='round'){clay(c,37,-33,17,17,fur);ell(c,37,-32,9,9,L.earC);}
      if(L.ear==='point'){p(c,'M13 -38 Q36 -78 45 -70 Q56 -50 48 -17Z',lin(c,20,-70,50,-20,[lite(fur,.2),dark(fur,.12)]));p(c,'M25 -40 Q38 -64 42 -60 Q47 -46 43 -28Z',L.earC);}
      if(L.ear==='fold'){p(c,'M17 -40 Q36 -68 50 -54 Q55 -40 43 -27Z',dark(fur,.07));p(c,'M27 -43 Q42 -54 48 -47 Q47 -36 40 -32Z',L.earC);}
      if(L.ear==='eyes')clay(c,25,-39,18,18,fur);
      c.restore();});
    if(L.ear==='tuft')p(c,'M-3 -42Q-19 -60 -13 -63Q-3 -61 0 -50Q1 -72 9 -70Q14 -62 6 -49Q16 -60 21 -54Q18 -45 4 -41Z',dark(fur,.06));
    clay(c,0,0,52,46,fur);
    if(L.patch)c.save(),c.beginPath(),c.ellipse(0,0,52,46,0,0,TAU),c.clip(),ell(c,24,-12,21,25,L.patch,.3),c.restore();
    if(L.stripes)p(c,'M-11 -41q3 9 3 14M0 -43v18M11 -41q-3 9 -3 14M-49 2l12 2M49 2l-12 2','',L.stripes,4);
    if(L.mask){ell(c,-17,3,24,28,L.soft);ell(c,17,3,24,28,L.soft);ell(c,0,18,31,23,L.soft);}
    if(L.cheeks){c.save();c.beginPath();c.ellipse(0,0,52,46,0,0,TAU);c.clip();ell(c,-37,25,33,26,L.soft,.5);ell(c,37,25,33,26,L.soft,-.5);c.restore();}
    if(L.snout)clay(c,0,17,24*L.snout,17*L.snout,L.soft);
    if(L.ear==='flop')[-1,1].forEach(function(s){c.save();c.scale(s,1);c.translate(42,-27);c.rotate(-.18+(reduced?0:Math.sin(t*3.4+q.id)*.06));clay(c,4,20,14,31,L.earC);c.restore();});
    var blink=((t*.9+q.id*1.37)%3.4)<.12,ex=L.ear==='eyes'?25:20,ey=L.ear==='eyes'?-41:-5,lk=Math.sin(t*.8+q.id)*.8;
    if(L.ear==='eyes'){ell(c,-25,-41,12,12,'#fff');ell(c,25,-41,12,12,'#fff');}
    eye(c,-ex,ey,mood,blink,lk);eye(c,ex,ey,mood,blink,lk);
    if(mood==='cross'||mood==='angry')p(c,'M'+(-ex-9)+' '+(ey-16)+'l16 6M'+(ex+9)+' '+(ey-16)+'l-16 6','',L.species==='penguin'?'#35203a':dark(L.fur,.65),4);
    c.save();c.globalAlpha=.5;ell(c,-35,11,9,6,'#ff7f92');ell(c,35,11,9,6,'#ff7f92');c.restore();
    var chew=q.bite>0||q.state==='happy'&&q.age<.4,my=L.beak?17:L.pignose?27:L.wide?14:19;
    if(L.beak){var open=chew?6:mood==='happy'?5:0;p(c,'M-13 12Q0 '+(21+open)+' 13 12Q4 '+(25+open*2)+' 0 '+(25+open*2)+'Q-4 '+(25+open*2)+' -13 12Z',dark(L.beak,.25));p(c,'M-14 12Q0 -1 14 12Q0 22 -14 12Z',lin(c,0,3,0,20,[lite(L.beak,.35),L.beak]));}
    else{
      if(L.pignose){clay(c,0,12,16,12,'#ff8da8');ell(c,-5.5,12,2.8,4.4,'#b94a6c');ell(c,5.5,12,2.8,4.4,'#b94a6c');}
      else if(L.nose){p(c,'M-7 7Q0 3 7 7Q6 14 0 16Q-6 14 -7 7Z',L.nose);shine(c,-2,8,2.4,1.3,0,.7);}
      if(chew){ell(c,0,my+5,9,8,'#7b2940');ell(c,0,my+9,6,3.5,'#ff8196');}
      else if(mood==='happy'){p(c,'M-13 '+my+'Q0 '+(my+3)+' 13 '+my+'Q10 '+(my+16)+' 0 '+(my+16)+'Q-10 '+(my+16)+' -13 '+my+'Z','#7b2940');ell(c,0,my+11,7,4,'#ff8196');}
      else if(mood==='cross'||mood==='angry')p(c,'M-9 '+(my+7)+'Q0 '+(my-2)+' 9 '+(my+7),'','#35203a',3);
      else if(mood==='hmm')p(c,'M-7 '+(my+4)+'H7','','#35203a',3);
      else{p(c,L.wide?'M-20 12Q0 28 20 12':'M-9 '+my+'Q-4 '+(my+7)+' 0 '+my+'Q4 '+(my+7)+' 9 '+my,'','#35203a',2.8);
        if(L.tongue)p(c,'M1 '+(my+4)+'h9q1 11 -4.500 11q-5 0 -4.500 -11Z','#ff7f92');if(L.teeth)rr(c,-4,my+2,8,7,2,'#fff');}
    }
    if(L.whisker)p(c,'M-30 15l-21 -4M-30 21l-20 3M30 15l21 -4M30 21l20 3','','rgba(255,255,255,.8)',1.8);
    c.restore();
    // accessory
    var col=SCARF[q.look];
    if(q.look%2===0){p(c,'M-36 -72Q0 -54 36 -72L34 -59Q0 -42 -34 -59Z',lin(c,-35,0,35,0,[lite(col,.25),col,dark(col,.2)]));p(c,'M12 -58l19 -3l5 34l-16 3Z',dark(col,.07));p(c,'M22 -29l-1 6M28 -30l1 6M34 -31l1 6','',col,3);}
    else{p(c,'M0 -62L-19 -73V-51ZM0 -62L19 -73V-51Z',col);clay(c,0,-62,6,6,dark(col,.15));}
    c.restore();
    if(mood==='angry'||mood==='cross'){var puff=reduced?.4:(t*1.6+q.id)%1;c.save();c.globalAlpha=(1-puff)*.8;ell(c,-52-puff*10,-150-puff*22,6+puff*7,5+puff*6,'#fff');ell(c,52+puff*10,-150-puff*22,6+puff*7,5+puff*6,'#fff');c.restore();}
  }

  // ---------- stage ----------
  function sky(day){ // 0 afternoon, .5 sunset, 1 night
    var a=['#6fd0fa','#8fc4f5','#b678d8','#4a3a9c','#1f2464'],b=['#e9fbff','#ffe3b0','#ffb08a','#ff8fa8','#7d62c4'],i=Math.min(3,Math.floor(day*4)),t=day*4-i;return [mix(a[i],a[i+1],t),mix(b[i],b[i+1],t)];
  }
  var BULBS=['#ff7d86','#ffd45c','#77dba0','#7cc8ff','#d59bff'];
  // The line: served at the counter, then two who wait further back. Avatar on the left.
  var AVATAR=76,LINE=[{x:214,y:0,s:1},{x:349,y:-8,s:.84},{x:440,y:-15,s:.68}];
  function create(canvas,options){
    var c=canvas.getContext('2d'),scale=0,sprites={},fx=[],flying=[],text=[],press={},avatarX=AVATAR,avatarHop=0,wrong=0,last=0,trays=[],H=640,shift=0,season=null,laidOut='',views={};
    var reduced=!!options.reduced;
    // Tall screens get a taller stage: more sky above, larger dishes below.
    function fit(){
      var box=options.frame.getBoundingClientRect(),bw=box.width||480,bh=box.height||640;
      var h=Math.round(Math.max(640,Math.min(860,480*bh/bw))),cw=Math.floor(Math.min(bw,bh*480/h)),s=Math.min(3,Math.max(1,cw/480*(global.devicePixelRatio||1)));
      if(h===H&&cw===canvas.kioskWidth&&Math.abs(s-scale)<.01)return;
      H=h;shift=Math.round((H-640)*.45);canvas.kioskWidth=cw;canvas.style.width=cw+'px';canvas.style.height=Math.round(cw*h/480)+'px';
      scale=s;canvas.width=Math.round(W*s);canvas.height=Math.round(H*s);
      K.DISHES.forEach(function(d){var n=document.createElement('canvas');n.width=n.height=Math.ceil(110*s);var x=n.getContext('2d');x.scale(s,s);x.translate(55,55);DISH[d](x);sprites[d]=n;});
    }
    function dish(d,x,y,size,rot){c.save();c.translate(x,y);if(rot)c.rotate(rot);c.drawImage(sprites[d],-size*.55,-size*.55,size*1.1,size*1.1);c.restore();}
    function layout(g){
      var rows=g.rules.dishes/3,h=Math.floor((H-shift-415-8)/rows)-5;laidOut=g.level+H;
      trays=K.DISHES.slice(0,g.rules.dishes).map(function(d,i){return {dish:d,x:12+(i%3)*154,y:415+Math.floor(i/3)*(h+5),w:148,h:h};});
    }
    function scene(g,t){
      var day=clamp(Math.max(g.elapsed/g.rules.duration,g.served/g.rules.goal)),s=sky(day),night=clamp((day-.45)*2);
      c.fillStyle=lin(c,0,-shift,0,330,s);c.fillRect(0,-shift,W,H);
      if(night>0){c.save();for(var i=0;i<34;i++){c.globalAlpha=night*(.35+.5*Math.abs(Math.sin(t*1.3+i*2)));ell(c,(i*137)%480,62-shift+(i*53)%(130+shift),1.2+i%3*.5,1.2+i%3*.5,'#fff9dc');}c.restore();}
      var sy=95+day*190,glow=c.createRadialGradient(365,sy,4,365,sy,110);glow.addColorStop(0,'rgba(255,245,190,.9)');glow.addColorStop(.25,'rgba(255,225,150,.45)');glow.addColorStop(1,'rgba(255,210,140,0)');
      c.save();c.globalAlpha=1-night;c.fillStyle=glow;c.fillRect(240,0,240,400);ell(c,365,sy,24,24,'#fff6cf');c.restore();
      if(night>0){c.save();c.globalAlpha=night;ell(c,105,105,21,21,'#fff3cb');ell(c,114,99,18,18,mix(s[0],s[1],.3));c.restore();}
      [[0,95,1],[190,125,.75],[330,82,.9]].forEach(function(k,i){var x=(k[0]+t*(4+i*2))%600-60;c.save();c.globalAlpha=.75-.5*night;c.fillStyle='#fff';c.beginPath();c.ellipse(x,k[1],34*k[2],13*k[2],0,0,TAU);c.ellipse(x-16*k[2],k[1]-9*k[2],17*k[2],14*k[2],0,0,TAU);c.ellipse(x+12*k[2],k[1]-12*k[2],20*k[2],17*k[2],0,0,TAU);c.fill();c.restore();});
      p(c,'M0 265Q90 190 200 250T480 215V400H0Z',mix('#a9d8a0','#4b4a86',night*.9));
      [['#ffb39a',8,232,62,'#d9645e'],['#ffe1a0',74,212,56,'#5d9fc4'],['#b9dff0',292,222,60,'#e08a52'],['#f5bfd5',357,204,58,'#7b68b5'],['#c9e6b4',420,236,66,'#c85f72']].forEach(function(h,i){
        var wall=mix(h[0],'#4a3f78',night*.65),x=h[1],y=h[2],w=h[3];c.fillStyle=wall;c.fillRect(x,y,w,170);p(c,'M'+(x-5)+' '+y+'L'+(x+w/2)+' '+(y-35)+'L'+(x+w+5)+' '+y+'Z',mix(h[4],'#352c62',night*.6));
        if(season==='christmas')p(c,'M'+(x-6)+' '+(y+1)+'L'+(x+w/2)+' '+(y-38)+'L'+(x+w+6)+' '+(y+1)+'Q'+(x+w*.8)+' '+(y-2)+' '+(x+w*.72)+' '+(y-9)+'Q'+(x+w*.6)+' '+(y-8)+' '+(x+w/2)+' '+(y-20)+'Q'+(x+w*.35)+' '+(y-7)+' '+(x+w*.25)+' '+(y-8)+'Q'+(x+w*.15)+' '+(y+1)+' '+(x-6)+' '+(y+1)+'Z',mix('#ffffff','#a9b4e0',night*.6));
        for(var r=0;r<2;r++)for(var k=0;k<2;k++){rr(c,x+9+k*(w/2-3),y+14+r*38,w/2-16,22,3,mix('#eefaff',(i+r+k)%3?'#ffd766':'#584f86',night));}
      });
      [[155,262],[272,268]].forEach(function(b){rr(c,b[0]-4,b[1],8,90,3,mix('#95653f','#3b2c58',night*.7));clay(c,b[0],b[1]-15,31,36,mix('#65b96b','#365878',night*.75));clay(c,b[0]-16,b[1]+3,20,20,mix('#79c96f','#3c6380',night*.75));});
      c.fillStyle=lin(c,0,325,0,375,(season==='christmas'?['#f6fbff','#d3e2f5']:['#f3d9ac','#dcb983']).map(function(v,i){return mix(v,i?'#463c72':'#5d5288',night*.7);}));c.fillRect(0,325,W,60);
      if(season==='christmas'){
        [[214,322,1]].forEach(function(b){c.save();c.translate(b[0],b[1]);[[0,30],[-18,24],[-34,18]].forEach(function(n){p(c,'M0 '+(n[0]-34)+'L'+(n[1])+' '+(n[0]+6)+'H'+(-n[1])+'Z',mix('#2f8a5f','#22406a',night*.5));});[[-9,-2,0],[8,-12,1],[0,-30,2],[12,2,3],[-5,-18,4]].forEach(function(n){ell(c,n[0],n[1],3,3,BULBS[n[2]]);});p(c,'M0 -78L3 -70L11 -70L5 -65L7 -57L0 -62L-7 -57L-5 -65L-11 -70L-3 -70Z','#ffd45c');c.restore();});
        c.save();c.fillStyle='#fff';c.globalAlpha=.85;for(var f=0;f<46;f++){var fall=reduced?0:t*(16+f%5*7);ell(c,(f*97+Math.sin((reduced?0:t)+f)*9)%480,-shift+((f*61+fall)%(380+shift)),1.4+f%3*.8,1.4+f%3*.8,'#fff');}c.restore();
      }
      if(season==='halloween')[[160,338,15],[322,342,12]].forEach(function(b){clay(c,b[0],b[1],b[2]*1.2,b[2],'#ef8732');p(c,'M'+b[0]+' '+(b[1]-b[2])+'q1 -7 6 -8','','#4f7a3c',4);p(c,'M'+(b[0]-8)+' '+(b[1]-2)+'l4 -6l4 6ZM'+(b[0]+1)+' '+(b[1]-2)+'l4 -6l4 6ZM'+(b[0]-9)+' '+(b[1]+3)+'q9 8 18 0l-4 1l-3 -2l-3 2l-3 -2Z','#4a2340');});
      return night;
    }
    function frame(night,t){
      [0,462].forEach(function(x){c.fillStyle=lin(c,x,0,x+18,0,['#c9814c','#f0b476','#a25f3a']);c.fillRect(x,30,18,350+shift);});
      for(var i=0;i<8;i++){var x=i*60;p(c,'M'+x+' 0H'+(x+60)+'V42A30 21 0 0 1 '+x+' 42Z',lin(c,0,0,0,62,i%2?['#fffaf0','#ffeed6','#e9cfc0']:season==='christmas'?['#4fb27f','#2f8a5f','#1d5f4a']:season==='halloween'?['#a67ad0','#70409d','#4b2a72']:['#ff7683','#f0505f','#c53455']));if(season==='christmas')p(c,'M'+x+' 0H'+(x+60)+'V7q-8 9 -15 1q-8 8 -15 0q-8 9 -15 0q-8 7 -15 -1Z','#fff');}
      c.fillStyle=lin(c,0,0,0,14,['rgba(80,20,50,.35)','rgba(80,20,50,0)']);c.fillRect(0,0,W,14);
      p(c,'M18 60Q130 92 240 70T462 60','','#5b3b50',1.8);
      for(var j=0;j<11;j++){var u=(j+.5)/11,bx=18+444*u,by=62+Math.sin(u*Math.PI*2)*7+Math.sin(u*Math.PI)*13,col=BULBS[j%5],on=.18+.82*night*(reduced?1:.82+.18*Math.sin(t*3+j*1.7));
        var g=c.createRadialGradient(bx,by+5,1,bx,by+5,23);g.addColorStop(0,col);g.addColorStop(1,'rgba(255,255,255,0)');c.save();c.globalAlpha=on*.7;c.fillStyle=g;c.fillRect(bx-23,by-18,46,46);c.restore();rr(c,bx-2.5,by-3,5,5,1,'#5b3b50');clay(c,bx,by+6,5,6.5,lite(col,night*.5));}
    }
    // Hearts, streak and the flawless mark sit on the awning.
    function status(g){
      for(var i=0;i<K.LIVES;i++){var on=i<g.lives,x=26+i*23;c.save();c.translate(x,22);p(c,'M0 9C-16 -2 -9 -12 0 -5C9 -12 16 -2 0 9Z',on?'#fff':'rgba(255,255,255,.35)','#7a2447',2.5);if(on)p(c,'M0 6C-12 -2 -7 -9 0 -3C7 -9 12 -2 0 6Z','#ef3d5b');c.restore();}
      if(g.running&&g.combo>=4)label(g.combo+'er-Serie ×'+K.multiplier(g),232,22,17,'#fff',K.multiplier(g)>2?'#c5336b':'#7a4569');
      if(g.rules.flawless&&g.attempt)label(g.mistakes?'Nur noch Punkte':'Fehlerfrei',412,22,13,g.mistakes?'#ffd9d2':'#d9ffd2',g.mistakes?'#8c2f4a':'#1f6a46');
    }
    function bubble(g,q,x){
      var show=K.orderVisible(g,q),n=q.order.length,grow=q.state==='step'?back(q.age/.2):1,ratio=q.left/q.patience,cols=n>2?2:n,rows=Math.ceil(n/2);if(n<3)rows=1;
      var size=n===1?54:n===2?48:38,w=Math.max(82,cols*size+24),h=rows*size+30,y=174-h,cx=x;
      c.save();c.translate(x,180);c.scale(grow,grow);c.translate(-x,-180);
      c.shadowColor='rgba(50,20,70,.3)';c.shadowBlur=12*scale;c.shadowOffsetY=4*scale;
      p(c,'M'+(x-11)+' '+(y+h-3)+'L'+x+' '+(y+h+13)+'L'+(x+11)+' '+(y+h-3)+'Z','#fffdf6');rr(c,cx-w/2,y,w,h,18,'#fffdf6');c.shadowColor='transparent';
      rr(c,cx-w/2,y,w,h,18);c.lineWidth=3;c.strokeStyle=ratio<.3?'#f0505f':'#ffe3b0';c.stroke();
      q.order.forEach(function(o,i){
        var row=Math.floor(i/2),inRow=n===3&&row===1?1:cols,ox=cx+((i%2)-(inRow-1)/2)*size,oy=y+size/2+7+row*size;
        if(show||o.done){c.save();if(o.done)c.globalAlpha=.3;dish(o.dish,ox,oy,size*.9);c.restore();}
        else{rr(c,ox-size*.38,oy-size*.38,size*.76,size*.76,10,'#efe4f7');label('?',ox,oy+1,size*.52,'#9a72c4');}
        if(o.done){ell(c,ox+size*.22,oy+size*.2,size*.19,size*.19,'#3fb56b');p(c,'M'+(ox+size*.13)+' '+(oy+size*.2)+'l'+size*.07+' '+size*.07+'l'+size*.12+' '+(-size*.13),'','#fff',2.6);}
      });
      var bw=w-26;rr(c,cx-bw/2,y+h-15,bw,8,4,'#eee0d6');
      if(ratio>.03){var pc=ratio>.6?'#59c36a':ratio>.3?'#ffb52e':'#f0505f';rr(c,cx-bw/2,y+h-15,Math.max(8,bw*ratio),8,4,pc);rr(c,cx-bw/2+3,y+h-14,Math.max(2,bw*ratio-6),2.4,1.2,'rgba(255,255,255,.55)');}
      c.restore();
    }
    // A cloud shows what the next guest has in mind; a hopping question mark warns of second thoughts.
    function thought(q,x,t){
      var n=q.order.length,size=n===1?46:36,w=n*size+26,h=size+22,y=132,cx=Math.max(w/2+8,Math.min(W-w/2-12,x+8)),grow=back(q.thinking/.25);
      if(q.changed>0&&!reduced)cx+=Math.sin(t*45)*q.changed*5;
      c.save();c.translate(x,y+30);c.scale(grow,grow);c.translate(-x,-y-30);
      var puffs=[[-w/2+8,-4,18],[-w/4,-h/2+3,19],[w/8,-h/2,22],[w/2-10,-5,19],[w/4,h/2-5,18],[-w/5,h/2-4,19]];
      // Twice: first a little larger as outline, so the puffs read as one cloud.
      [['#b9a3e3',2.5],['#f7f3ff',0]].forEach(function(layer){
        var col=layer[0],o=layer[1];ell(c,x-4,y+h/2+24,4.5+o,4+o,col);ell(c,x+1,y+h/2+13,7+o,6+o,col);
        puffs.forEach(function(b){ell(c,cx+b[0],y+b[1],b[2]+o,b[2]*.9+o,col);});rr(c,cx-w/2-o,y-h/2+4-o,w+o*2,h-8+o*2,20,col);
      });
      q.order.forEach(function(o,i){c.save();c.globalAlpha=.88;dish(o.dish,cx+(i-(n-1)/2)*size,y,size*.86);c.restore();});
      if(q.unsure)label('?',cx+w/2-2,y-h/2+3-(reduced?0:Math.abs(Math.sin(t*7))*5),22,'#9a5bd0','#fff');
      c.restore();
    }
    function viewOf(q,slot,dt){
      var to=LINE[slot],v=views[q.id];if(!v)v=views[q.id]={x:slot?540:to.x+120,y:to.y,s:to.s};
      var k=reduced?1:Math.min(1,dt*11);v.x+=(to.x-v.x)*k;v.y+=(to.y-v.y)*k;v.s+=(to.s-v.s)*k;return v;
    }
    function label(s,x,y,size,color,outline){c.font='800 '+size+'px ui-rounded, "SF Pro Rounded", Nunito, "Arial Rounded MT Bold", system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';if(outline){c.lineJoin='round';c.lineWidth=size*.24;c.strokeStyle=outline;c.strokeText(s,x,y);}c.fillStyle=color;c.fillText(s,x,y);}
    function counter(night){
      c.fillStyle=lin(c,0,COUNTER,0,COUNTER+40,['#ffd9a0','#e9a762','#c67e46']);c.fillRect(0,COUNTER,W,44);
      c.fillStyle='rgba(255,255,255,.5)';c.fillRect(0,COUNTER,W,3);
      p(c,'M0 383Q120 378 220 385T480 381M0 396Q160 400 300 394T480 398','','rgba(140,75,40,.25)',2);
      if(night>0){c.save();c.globalAlpha=night*.22;c.fillStyle='#ffc766';c.fillRect(0,COUNTER,W,40);c.restore();}
    }
    function avatar(t){
      var img=options.avatar&&options.avatar();if(!img||!img.width)return;
      var hop=reduced?0:Math.abs(Math.sin(avatarHop*Math.PI*3))*(avatarHop>0?11:0),w=150,h=200,breathe=reduced?1:1+Math.sin(t*3)*.01;
      c.save();c.beginPath();c.rect(0,0,W,413);c.clip();
      c.translate(avatarX,472-hop);c.rotate(Math.max(-.14,Math.min(.14,avatarLean*.004)));c.scale(1,breathe);
      c.shadowColor='rgba(60,25,70,.45)';c.shadowBlur=9*scale;c.drawImage(img,-w/2,-h,w,h);c.restore();
    }
    var avatarLean=0,target=AVATAR;
    function menu(g,t){
      c.fillStyle=lin(c,0,410,0,H-shift,['#7a4569','#4c2b58']);c.fillRect(0,410,W,H-shift-410);c.fillStyle='rgba(255,255,255,.18)';c.fillRect(0,410,W,2);
      trays.forEach(function(b,i){
        var down=press[b.dish]>0?1:0,y=b.y+down*3;
        rr(c,b.x,b.y+4,b.w,b.h,16,'#351c43');rr(c,b.x,y,b.w,b.h-2,16,lin(c,0,y,0,y+b.h,down?['#ffe1a8','#ffc46f']:['#fffaf0','#ffe8cc']));
        rr(c,b.x+3,y+3,b.w-6,b.h*.4,13,'rgba(255,255,255,.45)');
        ell(c,b.x+b.w/2,y+b.h*.82,b.h*.46,b.h*.1,'rgba(120,60,60,.2)');
        dish(b.dish,b.x+b.w/2,y+b.h/2-1,Math.min(b.h*.93,104)*(down?1.1:1));
        if(options.keys)label(String(i+1),b.x+14,y+14,11,'#b98a74');
      });
    }
    function burst(x,y,colors,n,speed){if(reduced)n=Math.min(n,3);for(var i=0;i<n;i++){var a=Math.random()*TAU,v=speed*(.4+Math.random()*.6);fx.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-speed*.5,life:.8,age:0,r:2+Math.random()*4,c:colors[i%colors.length],star:i%3===0});}}
    function event(g,e){
      if(laidOut!==g.level+H)layout(g);
      var view=views[e.id],x=view?view.x:LINE[0].x;
      if(e.type==='serve'){var b=trays.filter(function(n){return n.dish===e.dish;})[0];flying.push({dish:e.dish,x0:b.x+b.w/2,y0:b.y+b.h/2,x1:x,y1:262,age:0,complete:e.complete,gain:e.gain});press[e.dish]=.14;target=AVATAR+22;avatarHop=.35;}
      if(e.type==='wrong'){wrong=.3;press[e.dish]=.14;text.push({s:'Ups!',x:avatarX,y:280,age:0,c:'#ff5d6c'});}
      if(e.type==='change')text.push({s:'Doch lieber …',x:Math.min(380,x),y:76,age:-.5,c:'#e6ccff'});
      if(e.type==='angry'){burst(x,220,['#7a5cc9','#54406f'],12,120);text.push({s:'Grummel!',x:x,y:165,age:0,c:'#ff5d6c'});}
      if(e.type==='win')for(var i=0;i<5;i++)burst(60+i*90,170,BULBS,22,260);
    }
    function draw(g,now){
      fit();if(laidOut!==g.level+H)layout(g);season=options.season?options.season():null;
      var dt=Math.min(.05,Math.max(0,now-last));last=now;
      if(g.pausedAt!==null)dt=0;
      Object.keys(press).forEach(function(k){press[k]-=dt;});avatarHop=Math.max(0,avatarHop-dt);if(!avatarHop)target=AVATAR;wrong=Math.max(0,wrong-dt);
      avatarLean=(target-avatarX);avatarX+=avatarLean*Math.min(1,dt*13);
      c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,W,H);c.save();if(wrong>0&&!reduced)c.translate(Math.sin(now*70)*wrong*14,0);
      c.translate(0,shift);var night=scene(g,now);
      var first=g.line[0],up=Object.keys(views);
      if(up.length>12)up.forEach(function(id){if(!g.line.concat(g.leaving).some(function(q){return String(q.id)===id;}))delete views[id];});
      for(var n=g.line.length-1;n>=0;n--){
        var q=g.line[n],v=viewOf(q,n,dt),walk=reduced?0:Math.min(1,Math.abs(LINE[n].x-v.x)/20)*Math.abs(Math.sin(now*13))*7;
        c.save();c.translate(v.x,COUNTER+12+v.y-walk);c.scale(v.s,v.s);guest(c,q,now,reduced);c.restore();
      }
      // Whoever is done leaves to the left, behind the avatar.
      g.leaving.forEach(function(q){
        var v=views[q.id]||LINE[0],a=clamp(q.age/K.LEAVE),hop=reduced?0:Math.abs(Math.sin(q.age*13))*(q.state==='happy'?16:5);
        c.save();c.globalAlpha=clamp((1-a)*4);c.translate(v.x-a*(60+a*210),COUNTER+12-hop);guest(c,q,now,reduced);c.restore();
      });
      c.save();c.translate(0,-shift);frame(night,now);status(g);c.restore();
      if(g.line[1]&&g.line[1].order.length)thought(g.line[1],views[g.line[1].id].x,now);
      if(first&&first.order.length)bubble(g,first,views[first.id].x);
      counter(night);
      if(first&&first.state==='wait'){var L=LOOK[first.species],x=views[first.id].x,lift=clamp(first.age/.15),tapping=!reduced&&first.left/first.patience<.6?Math.max(0,Math.sin(now*13))*5:0;
        [-1,1].forEach(function(d){var y=COUNTER+3+(1-lift)*14-(d>0?tapping:0),px=x+d*31;c.save();c.globalAlpha=lift;ell(c,px,COUNTER+11,15,4,'rgba(110,50,30,.25)');clay(c,px,y,14,11,L.fur);if(!L.beak)p(c,'M'+(px-4)+' '+(y+2)+'v6M'+(px+4)+' '+(y+2)+'v6','',dark(L.fur,.35),1.8);c.restore();});}
      avatar(now);menu(g,now);
      flying=flying.filter(function(f){
        f.age+=dt;var u=clamp(f.age/.24);if(u>=1){burst(f.x1,f.y1,f.complete?['#ffd45c','#ff7d86','#fff','#77dba0']:['#ffe9a8','#f2b25f'],f.complete?16:6,f.complete?170:90);text.push({s:'+'+f.gain,x:f.x1,y:215,age:0,c:f.complete?'#ffd233':'#fff'});return false;}
        dish(f.dish,f.x0+(f.x1-f.x0)*u,f.y0+(f.y1-f.y0)*u-Math.sin(u*Math.PI)*55,68-u*22,reduced?0:u*TAU);return true;});
      fx=fx.filter(function(a){a.age+=dt;if(a.age>a.life)return false;a.vy+=420*dt;a.x+=a.vx*dt;a.y+=a.vy*dt;c.save();c.globalAlpha=1-a.age/a.life;c.translate(a.x,a.y);c.rotate(a.age*6);if(a.star){c.scale(a.r/4,a.r/4);p(c,'M0 -8L2.400 -2.400L8 0L2.400 2.400L0 8L-2.400 2.400L-8 0L-2.400 -2.400Z',a.c);}else ell(c,0,0,a.r,a.r,a.c);c.restore();return true;});
      text=text.filter(function(a){a.age+=dt;if(a.age>.8)return false;c.save();c.globalAlpha=Math.min(1,(.8-a.age)*4);label(a.s,Math.max(62,Math.min(420,a.x)),a.y-Math.max(0,a.age)*42,23*back((a.age<0?a.age+.5:a.age+.18)/.18),a.c,'#4c2b58');c.restore();return true;});
      c.restore();
    }
    // Rounds and new guests keep old effects out of the next attempt.
    function reset(){fx=[];flying=[];text=[];press={};wrong=0;target=AVATAR;views={};}
    function hit(clientX,clientY){var r=canvas.getBoundingClientRect(),x=(clientX-r.left)*W/r.width,y=(clientY-r.top)*H/r.height-shift;var b=trays.filter(function(n){return x>=n.x-3&&x<=n.x+n.w+3&&y>=n.y-2.5&&y<=n.y+n.h+2.5;})[0];return b?b.dish:null;}
    return {draw:draw,event:event,hit:hit,reset:reset};
  }
  var api={create:create,dishes:DISH};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.KioskArt=api;
})(typeof window!=='undefined'?window:this);
