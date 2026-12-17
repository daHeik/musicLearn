/* Music notation as SVG text: clef, notes, rests, bars and dynamic signs.
   No DOM and no state, so the tests can use it too.
   "step" counts lines and spaces from the lowest line: e' = 0, g' = 2, h' = 4, f'' = 8; c' = -2. */
(function(global){
  'use strict';
  var INK='#1f2430',GAP=14,HALF=GAP/2;
  var BEATS={w:4,h:2,q:1,e:0.5,s:0.25};
  function n(v){return Math.round(v*10)/10;}
  function line(x1,y1,x2,y2,width,color){return '<path d="M'+n(x1)+' '+n(y1)+'L'+n(x2)+' '+n(y2)+'" stroke="'+(color||INK)+'" stroke-width="'+(width||1.4)+'" stroke-linecap="round" fill="none"/>';}
  function text(x,y,value,size,extra){return '<text x="'+n(x)+'" y="'+n(y)+'" text-anchor="middle" font-size="'+size+'" fill="'+INK+'" '+(extra||'')+'>'+value+'</text>';}

  function head(x,y,value,color){
    if(value==='w')return '<g transform="translate('+n(x)+' '+n(y)+')"><ellipse rx="10" ry="6.6" fill="'+color+'"/><ellipse rx="4.4" ry="5" transform="rotate(38)" fill="#fff"/></g>';
    var open=value==='h';
    return '<ellipse cx="'+n(x)+'" cy="'+n(y)+'" rx="'+(open?7.4:8.2)+'" ry="'+(open?4.9:6)+'" transform="rotate(-22 '+n(x)+' '+n(y)+')" fill="'+(open?'none':color)+'"'+(open?' stroke="'+color+'" stroke-width="2.8"':'')+'/>';
  }
  function flag(x,y,dir,color){
    // A flag always hangs to the right of the stem; dir is 1 for stems pointing up.
    return '<path d="M'+n(x)+' '+n(y)+'c1 '+10*dir+' 13 '+11*dir+' 10 '+25*dir+'c0 '+(-9*dir)+' -4 '+(-13*dir)+' -10 '+(-14*dir)+'z" fill="'+color+'"/>';
  }
  /* A note with its head at x/y. opts: up (stem direction), color, flags:false */
  function note(x,y,value,opts){
    opts=opts||{};var color=opts.color||INK,up=opts.up!==false,dir=up?1:-1;
    var out=head(x,y,value,color);
    if(value==='w')return out;
    var sx=x+(up?7.3:-7.3),end=y-40*dir;
    out+=line(sx,y-2*dir,sx,end,2,color);
    if(value==='e'||value==='s')out+=flag(sx,end,dir,color);
    if(value==='s')out+=flag(sx,end+9*dir,dir,color);
    return out;
  }
  /* A rest; y is the middle line of the staff. */
  function rest(x,y,value,color){
    color=color||INK;
    if(value==='w')return '<rect x="'+n(x-9)+'" y="'+n(y-GAP)+'" width="18" height="7" fill="'+color+'"/>';
    if(value==='h')return '<rect x="'+n(x-9)+'" y="'+n(y-7)+'" width="18" height="7" fill="'+color+'"/>';
    if(value==='q')return '<path d="M'+n(x-4)+' '+n(y-21)+'L'+n(x+5)+' '+n(y-9)+'Q'+n(x-3)+' '+n(y-1)+' '+n(x+6)+' '+n(y+9)+'Q'+n(x-7)+' '+n(y+5)+' '+n(x-1)+' '+n(y+19)+'Q'+n(x-13)+' '+n(y+5)+' '+n(x+1)+' '+n(y+5)+'L'+n(x-6)+' '+n(y-5)+'Q'+n(x+3)+' '+n(y-12)+' '+n(x-4)+' '+n(y-21)+'Z" fill="'+color+'"/>';
    return '<circle cx="'+n(x-4)+'" cy="'+n(y-5)+'" r="3.8" fill="'+color+'"/>'+line(x+7,y-8,x-1,y+17,2.4,color)+'<path d="M'+n(x-4)+' '+n(y-2)+'q6 3 11 -6" stroke="'+color+'" stroke-width="2" fill="none"/>';
  }
  /* Treble clef; y is the second line from below (g'). */
  function clef(x,y,color){
    color=color||INK;
    return '<g transform="translate('+n(x)+' '+n(y)+')"><path d="M1 1C0 -6 9 -9 12 -2C15 7 7 13 -1 13C-11 13 -16 4 -14 -6C-12 -17 6 -26 9 -39C11 -48 9 -58 5 -58C1 -58 -4 -49 -3 -39C-2 -27 5 6 8 22C10 32 5 37 -1 36C-5 36 -8 33 -7 29" fill="none" stroke="'+color+'" stroke-width="3" stroke-linecap="round"/><circle cx="-4" cy="30" r="4.2" fill="'+color+'"/></g>';
  }
  function yOf(step,bottom){return bottom-step*HALF;}
  function ledgers(x,step,bottom){
    var out='',i;
    for(i=-2;i>=step;i-=2)out+=line(x-13,yOf(i,bottom),x+13,yOf(i,bottom),1.6);
    for(i=10;i<=step;i+=2)out+=line(x-13,yOf(i,bottom),x+13,yOf(i,bottom),1.6);
    return out;
  }
  /* A staff with items side by side.
     items: {step,value,color,label} or {rest:value}. opts: clef (default true), gap, mark:{line:1..5} or {space:1..4}, width */
  function staff(items,opts){
    opts=opts||{};items=items||[];
    var withClef=opts.clef!==false,gap=opts.gap||48,start=withClef?62:24,width=opts.width||Math.max(200,start+items.length*gap+14),bottom=96,body='',i;
    if(opts.mark&&opts.mark.space)body+='<rect x="6" y="'+(bottom-opts.mark.space*GAP)+'" width="'+(width-12)+'" height="'+GAP+'" fill="#ffd54a"/>';
    for(i=0;i<5;i++){var marked=opts.mark&&opts.mark.line===i+1;body+=line(6,bottom-i*GAP,width-6,bottom-i*GAP,marked?4:1.3,marked?'#e0432f':'#5b6472');}
    if(withClef)body+=clef(28,bottom-GAP);
    var room=(width-start-10)/Math.max(1,items.length);
    items.forEach(function(item,index){
      var x=start+room*(index+.5);
      if(item.rest){body+=rest(x,bottom-2*GAP,item.rest,item.color);}
      else{
        var y=yOf(item.step,bottom);
        body+=ledgers(x,item.step,bottom)+note(x,y,item.value||'q',{up:item.step<4,color:item.color});
      }
      if(item.label)body+=text(x,148,item.label,17,'font-weight="700"');
    });
    return {box:'0 0 '+width+' '+(items.some(function(x){return x.label;})?156:144),body:body};
  }
  /* One note or rest alone, large, without staff. */
  function single(value,isRest){
    if(!isRest)return {box:'0 0 48 60',body:note(value==='w'?24:19,value==='w'?36:48,value)};
    var guide=value==='w'?line(8,16,40,16,1.6,'#5b6472'):value==='h'?line(8,30,40,30,1.6,'#5b6472'):'';
    return {box:'0 0 48 60',body:guide+rest(24,30,value)};
  }
  /* Dynamic sign as printed in sheet music. */
  function dyn(sign){
    var width=sign.length*24+30;
    return {box:'0 0 '+width+' 56',body:text(width/2,40,sign,42,'font-family="Times New Roman, Times, serif" font-style="italic" font-weight="700"')};
  }
  function hairpin(kind){
    var up=kind==='cresc';
    return {box:'0 0 160 50',body:line(up?10:150,25,up?150:10,7,3)+line(up?10:150,25,up?150:10,43,3)};
  }
  function beats(list){return (list||[]).reduce(function(sum,v){return sum+BEATS[v.charAt(0)==='r'?v.charAt(1):v];},0);}
  /* The counting grid from the exercise book: "1 + 2 + 3 + 4 +", each note as wide as it lasts.
     items: 'w','h','q','e' or a rest 'rw','rh','rq','re'. total: beats per bar. given: how many items are fixed. */
  function grid(items,total,given){
    var cell=40,cells=total*2,width=cells*cell+4,at=0,body='',i;
    var fills={w:'#ffd2cc',h:'#cdeccf',q:'#fff0b3',e:'#ffd9c2',s:'#e6dcff'};
    (items||[]).forEach(function(item,index){
      var isRest=item.charAt(0)==='r',value=isRest?item.charAt(1):item,w=BEATS[value]*2*cell,x=2+at;
      body+='<rect x="'+n(x+2)+'" y="34" width="'+n(w-4)+'" height="68" rx="7" fill="'+(index<(given||0)?'#e8eaf0':fills[value])+'"/>';
      body+=isRest?rest(x+20,68,value):note(x+(value==='w'?20:16),86,value);
      at+=w;
    });
    for(i=0;i<=cells;i++){var strong=i===0||i===cells;body+=line(2+i*cell,4,2+i*cell,104,strong?3:(i%2?0.6:1.4),strong?INK:'#8a93a8');}
    body+=line(2,4,width-2,4,1.4,'#8a93a8')+line(2,30,width-2,30,1.4,'#8a93a8')+line(2,104,width-2,104,1.4,'#8a93a8');
    for(i=0;i<cells;i++)body+=text(2+i*cell+cell/2,23,i%2?'+':String(i/2+1),17,'font-weight="700"');
    return {box:'0 0 '+width+' 108',body:body};
  }
  /* Note tree: one whole note splits into halves, quarters and eighths. */
  function tree(){
    var body='',levels=['w','h','q','e'],ys=[30,92,154,216],width=480;
    levels.forEach(function(value,level){
      var count=Math.pow(2,level),room=width/count;
      for(var i=0;i<count;i++){
        var x=room*(i+.5);
        if(level){var px=width/(count/2)*(Math.floor(i/2)+.5);body+=line(px,ys[level-1]+12,x,ys[level]-(value==='w'?10:36),1.6,'#8a93a8');}
        body+=note(x,ys[level],value);
      }
    });
    return {box:'0 -10 '+width+' 242',body:body};
  }
  var api={BEATS:BEATS,GAP:GAP,HALF:HALF,note:note,rest:rest,clef:clef,staff:staff,single:single,dyn:dyn,hairpin:hairpin,beats:beats,grid:grid,tree:tree,yOf:yOf,ledgers:ledgers,line:line,text:text};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.MusikNotes=api;
})(typeof window!=='undefined'?window:this);
