/* Own illustrations instead of emoji. Flat drawings on a 48 x 48 grid; music
   symbols come from notes.js. */
(function(global){
  'use strict';
  var N=typeof module!=='undefined'&&module.exports?require('./notes.js'):global.MusikNotes;
  function P(d,fill,extra){return '<path d="'+d+'" fill="'+(fill||'none')+'"'+(extra||'')+'/>';}
  function L(d,color,width,extra){return '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+(width||2)+'" stroke-linecap="round" stroke-linejoin="round"'+(extra||'')+'/>';}
  function C(x,y,r,fill,extra){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"'+(extra||'')+'/>';}
  function E(x,y,rx,ry,fill,extra){return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'"'+(extra||'')+'/>';}
  function R(x,y,w,h,fill,rx,extra){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(rx||0)+'" fill="'+fill+'"'+(extra||'')+'/>';}
  var BLUE='#1798d5',INK='#2b2f3a',WOOD='#8a5a36',GOLD='#f2b62c',GREEN='#3f9a5a',RED='#d9424a';
  function turned(x,y,deg,body){return '<g transform="rotate('+deg+' '+x+' '+y+')">'+body+'</g>';}
  var DRAWN={
    'noten':L('M18 34V11l22-5v23',INK,3)+L('M18 18l22-5',INK,3)+E(13,35,6,4.6,INK)+E(35,30,6,4.6,INK),
    'stern':P('M24 4l6 13 14 1.600-10.500 9.500 3 14L24 35l-12.500 7.100 3-14L4 18.600 18 17Z',GOLD,' stroke="#c98a10" stroke-width="1.500" stroke-linejoin="round"'),
    'birne':P('M24 4q14 0 14 14q0 6-5 11q-3 3-3 6H18q0-3-3-6q-5-5-5-11Q10 4 24 4Z','#ffd644')+R(18,36,12,4,'#8a93a8',2)+R(19,41,10,4,'#667189',2)+L('M17 16q1-6 7-7','#fff',2.800),
    'buch':P('M3 10q11-5 21 2q10-7 21-2v30q-11-4-21 2q-10-6-21-2Z','#2f7fd1')+P('M6 10q10-3 17 3v26q-8-4-17-2ZM42 10q-10-3-17 3v26q8-4 17-2Z','#fff')+L('M10 17q5-1 9 2M10 24q5-1 9 2M29 19q4-3 9-2M29 26q4-3 9-2','#9bb8dc',1.800),
    'finger':L('M14 12a11 11 0 0 1 20 0','#2f7fd1',3)+P('M19 17a4 4 0 0 1 8 0v10l9 2q6 2 5 8l-2 9H21l-10-12q-2-4 1-5q3-1 7 3Z','#f6cfa6',' stroke="#b9845c" stroke-width="1.800" stroke-linejoin="round"'),
    'stift':turned(24,24,45,R(18,3,12,8,'#e98eaf',3)+R(18,10,12,4,'#c9ced8')+R(18,14,12,22,GOLD)+L('M24 14v22','#d99b16',2)+P('M18 36h12l-6 11Z','#f1d9ae')+P('M21.500 42.400h5L24 47Z',INK)),
    'pokal':P('M13 6h22v10q0 12-11 13Q13 28 13 16Z',GOLD)+L('M13 10H6q0 10 9 11M35 10h7q0 10-9 11',GOLD,3)+R(21,28,6,9,'#d99b16')+R(13,36,22,8,WOOD,2)+P('M24 11l2 4 4.500.6-3.300 3 .8 4.400-4-2.200-4 2.200.8-4.400-3.300-3 4.500-.6Z','#fff'),
    'lupe':C(20,20,14,'#cfeaff',' stroke="'+INK+'" stroke-width="4"')+L('M30 30l13 13',WOOD,6)+L('M12 17q3-6 9-6','#fff',2.600),
    // Metronome for the basic beat.
    'puls':P('M15 6h18l8 38H7Z','#b9773f')+P('M19 10h10l5 24H14Z','#f6e7c8')+L('M24 34L33 9',INK,2.6)+C(30,17,3.6,RED)+R(9,38,30,6,WOOD,2),
    'takt':L('M4 12h40M4 19h40M4 26h40M4 33h40',INK,1.4)+L('M4 12v21M24 12v21M43 12v21',INK,2.6)+E(14,29.5,4,3,INK)+L('M17.6 29V8',INK,2)+E(33,23,4,3,INK)+L('M36.6 22V4',INK,2),
    'klavier':R(3,9,42,30,'#fff',3,' stroke="'+INK+'" stroke-width="2.4"')+L('M13.5 9v30M24 9v30M34.5 9v30',INK,1.4)+R(10,9,7,18,INK,1.5)+R(20.500,9,7,18,INK,1.5)+R(31,9,7,18,INK,1.5),
    'ohr':P('M14 20Q14 6 27 6T40 20q0 7-5 11q-5 4-5 7q-2 8-10 6q-4-2-4-6','#f6cfa6',' stroke="#b9845c" stroke-width="2.5" stroke-linecap="round"')+L('M21 21q0-8 7-8t6 8q0 3-4 5','#b9845c',2.5),
    'baum':L('M24 10L12 24M24 10l12 14M12 26l-6 14M12 26l6 14M36 26l-6 14M36 26l6 14','#8a93a8',2)+E(24,8,6,4.4,'none',' stroke="'+INK+'" stroke-width="2.4"')+E(12,25,5,3.8,INK)+E(36,25,5,3.8,INK)+C(6,41,3.4,INK)+C(18,41,3.4,INK)+C(30,41,3.4,INK)+C(42,41,3.4,INK)
  };
  // Keys: a drawn name, "note:q", "rest:h", "dyn:mf", "hairpin:cresc", "zeile" or "schluessel".
  function parse(key){var at=String(key).split(':');return {name:at[0],arg:at[1]};}
  function has(key){
    var k=parse(key);
    if(k.name==='note'||k.name==='rest')return ['w','h','q','e'].indexOf(k.arg)!==-1;
    if(k.name==='dyn')return ['pp','p','mf','f','ff'].indexOf(k.arg)!==-1;
    if(k.name==='hairpin')return k.arg==='cresc'||k.arg==='decresc';
    return k.arg===undefined&&(k.name==='zeile'||k.name==='schluessel'||!!DRAWN[k.name]);
  }
  function source(key){
    var k=parse(key);
    if(k.name==='note'||k.name==='rest')return N.single(k.arg,k.name==='rest');
    if(k.name==='dyn')return N.dyn(k.arg);
    if(k.name==='hairpin')return N.hairpin(k.arg);
    if(k.name==='schluessel')return {box:'0 0 48 104',body:N.clef(26,66)};
    if(k.name==='zeile')return N.staff([{step:3,value:'q'}],{width:130,clef:true});
    return {box:'0 0 48 48',body:DRAWN[k.name]};
  }
  function icon(key,cls){
    var made=source(has(key)?key:'birne'),node=document.createElementNS('http://www.w3.org/2000/svg','svg');
    node.setAttribute('viewBox',made.box);node.setAttribute('class','art'+(cls?' '+cls:''));node.setAttribute('aria-hidden','true');node.setAttribute('focusable','false');
    node.innerHTML=made.body;return node;
  }
  var api={has:has,source:source,icon:icon};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.MusikArt=api;
})(typeof window!=='undefined'?window:this);
