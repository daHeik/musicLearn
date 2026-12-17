/* Pictures of the learning material: staff, notes, bars, dynamic signs, lesson
   pages and the coloured spelling correction. DOM only, no state. */
(function(global){
  'use strict';
  var C=global.CONTENT,N=global.MusikNotes,A=global.MusikArt,S=global.MusikSound;
  var NS='http://www.w3.org/2000/svg';

  function h(tag,attrs,children){
    var n=document.createElement(tag);
    Object.keys(attrs||{}).forEach(function(k){if(k==='text')n.textContent=attrs[k];else if(k==='class')n.className=attrs[k];else n.setAttribute(k,attrs[k]);});
    (children||[]).forEach(function(c){if(c)n.appendChild(typeof c==='string'?document.createTextNode(c):c);});
    return n;
  }
  function svg(made,cls,label){
    var n=document.createElementNS(NS,'svg');
    n.setAttribute('viewBox',made.box);n.setAttribute('class','score'+(cls?' '+cls:''));n.setAttribute('role','group');n.setAttribute('aria-label',label||'Noten');
    n.innerHTML=made.body;return n;
  }
  function clickable(node,name,fn){
    node.classList.add('tappable');node.setAttribute('tabindex','0');node.setAttribute('role','button');node.setAttribute('aria-label',name);
    node.addEventListener('click',fn);node.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}});
  }
  function playButton(sound,label){
    var b=h('button',{type:'button',class:'play-btn'},['▶ '+(label||'Anhören')]);
    b.addEventListener('click',function(e){e.stopPropagation();S.play(sound);});
    return b;
  }

  // A row of symbols to tap; after answering the right and the wrong one are coloured.
  function symbols(spec,options){
    var box=h('div',{class:'symbol-row'});
    spec.items.forEach(function(item){
      var cls='symbol'+(options.good===item[0]?' good':'')+(options.bad===item[0]?' bad':'');
      var b=h('button',{type:'button',class:cls,'data-id':item[0],'aria-label':'Zeichen'},[A.icon(item[1])]);
      if(options.tap)b.addEventListener('click',function(){options.tap(item[0]);});else b.disabled=true;
      box.appendChild(b);
    });
    return box;
  }
  // Four notes to choose from, each on its own staff: big enough for a finger.
  function noteChoice(spec,options){
    // Drawn anew for every try; the same four stay in place while the answer is shown.
    if(options.tap){
      var others=C.PITCHES.map(function(p){return p.id;}).filter(function(id){return id!==spec.target;});
      spec.shown=shuffle([spec.target].concat(shuffle(others).slice(0,3)));
    }
    var box=h('div',{class:'note-choice'});
    spec.shown.forEach(function(id){
      var p=C.PITCHES.filter(function(x){return x.id===id;})[0],good=options.good===id,bad=options.bad===id;
      // Cut to the staff itself, so that the note is as large as the card allows.
      var made=N.staff([{step:p.step,label:good||bad?C.pitchName(p):''}],{width:112});
      made.box='0 16 112 '+(good||bad?140:108);
      var card=h('button',{type:'button',class:'note-card'+(good?' good':'')+(bad?' bad':''),'data-id':id,'aria-label':'Note'},
        [svg(made,'card')]);
      if(options.tap)card.addEventListener('click',function(){options.tap(id);});else card.disabled=true;
      box.appendChild(card);
    });
    return box;
  }
  function shuffle(list){var a=list.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),v=a[i];a[i]=a[j];a[j]=v;}return a;}
  function parts(spec){
    var red='#d93b33',body='<g transform="translate(14 8)">'+N.note(20,86,'e')+'</g>';
    if(spec.part==='kopf')body+='<g transform="translate(14 8)"><ellipse cx="20" cy="86" rx="8.2" ry="6" transform="rotate(-22 20 86)" fill="'+red+'"/></g>';
    if(spec.part==='hals')body+='<g transform="translate(14 8)">'+N.line(27.3,84,27.3,46,3.4,red)+'</g>';
    if(spec.part==='fahne')body+='<g transform="translate(14 8)"><path d="M27.3 46c1 10 13 11 10 25c0-9-4-13-10-14z" fill="'+red+'"/></g>';
    return svg({box:'0 40 72 62',body:body},'single','Teile einer Note');
  }
  function picture(spec,options){
    if(spec.type==='note')return svg(N.single(spec.value),'single','Note');
    if(spec.type==='rest')return svg(N.single(spec.value,true),'single','Pausenzeichen');
    if(spec.type==='dyn')return svg(N.dyn(spec.sign),'single','Dynamisches Zeichen');
    if(spec.type==='hairpin')return svg(N.hairpin(spec.dir),'hairpin','Gabelzeichen');
    if(spec.type==='parts')return parts(spec);
    if(spec.type==='bar')return svg(N.grid(spec.items,spec.total,spec.given),'bar','Takt');
    if(spec.type==='tree')return svg(N.tree(),'tree','Notenbaum');
    if(spec.type==='staff')return svg(N.staff(spec.notes,{clef:spec.clef,mark:spec.mark}),'staff','Notenzeile');
    if(spec.type==='noteChoice')return noteChoice(spec,options);
    if(spec.type==='symbols')return symbols(spec,options);
    return null;
  }
  function renderPicture(spec,options){
    options=options||{};
    var box=h('div',{class:'picture-box'});
    var made=spec.type==='listen'?null:picture(spec,options);
    if(made)box.appendChild(made);
    if(spec.sound)box.appendChild(playButton(spec.sound));
    return box;
  }

  // White keys from c' to a''; the black keys are only there to find one's way.
  function keyboard(options){
    var box=h('div',{class:'keyboard'});
    C.PITCHES.forEach(function(p){
      var key=h('button',{type:'button',class:'piano-key'+(['c','d','f','g','a'].indexOf(p.letter)!==-1&&p.id!=='c2'?' with-black':''),'data-step':String(p.step),'aria-label':'Taste '+C.pitchName(p)},[h('span',{text:options.labels||p.id==='c1'?C.pitchName(p):''})]);
      key.addEventListener('click',function(){S.play({kind:'pitch',steps:[p.step]});if(options.press)options.press(p.step);});
      box.appendChild(key);
    });
    return box;
  }

  function badge(icon,title,value,color){
    var node=h('div',{class:'fact-card'},[h('span',{class:'fact-icon'},[A.icon(icon)]),h('div',{},[h('strong',{text:title}),h('p',{text:value})])]);
    if(color)node.style.setProperty('--card',color);
    return node;
  }
  function figure(title,content,note){return h('figure',{class:'score-figure'},[title?h('figcaption',{text:title}):null,content,note?h('p',{class:'hint',text:note}):null]);}
  function mnemonic(value,icon){return h('div',{class:'mnemonic'},[h('span',{},[A.icon(icon||'birne')]),h('p',{text:value})]);}
  function facts(list){return h('div',{class:'fact-grid'},list.map(function(f){return badge(f[0],f[1],f[2],f[3]);}));}
  function section(title){return h('h2',{class:'section-label',text:title});}
  function scale(pitches){
    var notes=pitches.map(function(p){return {step:p.step,value:'q',label:C.pitchName(p)};});
    return renderPicture({type:'staff',notes:notes,sound:{kind:'pitch',steps:pitches.map(function(p){return p.step;})}});
  }
  function pitchCards(pitches){
    return h('div',{class:'fact-grid'},pitches.map(function(p){
      var card=badge('noten',C.pitchName(p),'steht '+p.place,'#2f7fd1');
      card.appendChild(renderPicture({type:'staff',notes:[{step:p.step}],sound:{kind:'pitch',steps:[p.step]}}));return card;
    }));
  }
  function word(text,steps){return figure(text,renderPicture({type:'staff',notes:steps.map(function(s,i){return {step:s,label:text.charAt(i).toLowerCase()};}),sound:{kind:'pitch',steps:steps}}));}

  var LESSONS={
    grund:function(){return [
      facts([['puls','Grundschlag = Metrum','Der gleichmäßige Puls der Musik. Jedes Musikstück hat seinen eigenen Grundschlag!','#7c5cd6'],
        ['takt','Der Takt','Er teilt das Metrum in gleich lange Abschnitte – mit Hilfe des Taktstrichs bzw. mit Betonungen.','#2e9e5b'],
        ['noten','Der Rhythmus','Er besteht aus verschiedenen Noten- und Pausenwerten und wird immer in Takte eingeteilt.','#c4561c']]),
      figure('Hör den Grundschlag: Klatsche mit!',renderPicture({type:'listen',sound:{kind:'pulse'}}),'Die betonte „1“ klingt höher.'),
      figure('Hier liegt ein Rhythmus über dem Grundschlag',renderPicture({type:'bar',items:['q','e','e','h'],total:4,sound:{kind:'rhythm',items:['q','e','e','h']}}))
    ];},
    werte:function(){return [
      mnemonic('Je größer das Tier, desto länger der Ton: Dino, Mammut, Elefant, Affe.'),
      h('div',{class:'fact-grid'},C.VALUES.map(function(v){return badge('note:'+v.id,v.name+' · '+v.beats+(v.beats==='1'?' Schlag':' Schläge'),v.look+' – wie der '+v.animal,'#c4561c');})),
      section('Der Notenbaum: immer die Hälfte'),renderPicture({type:'tree'}),
      section('So passen sie in einen Takt'),
      figure('Ganze Note',renderPicture({type:'bar',items:['w'],total:4,sound:{kind:'rhythm',items:['w']}})),
      figure('Halbe Noten',renderPicture({type:'bar',items:['h','h'],total:4,sound:{kind:'rhythm',items:['h','h']}})),
      figure('Viertelnoten',renderPicture({type:'bar',items:['q','q','q','q'],total:4,sound:{kind:'rhythm',items:['q','q','q','q']}})),
      figure('Achtelnoten',renderPicture({type:'bar',items:['e','e','e','e','e','e','e','e'],total:4,sound:{kind:'rhythm',items:['e','e','e','e','e','e','e','e']}}))
    ];},
    pausen:function(){return [
      mnemonic('Die ganze Pause ist schwer und hängt, die halbe Pause ist leicht und liegt obenauf.'),
      h('div',{class:'fact-grid'},C.VALUES.map(function(v){return badge('rest:'+v.id,v.rest+' · '+v.beats+(v.beats==='1'?' Schlag':' Schläge'),'so lang wie eine '+v.name,'#5d7a33');})),
      figure('Ton, Pause, Ton, Pause',renderPicture({type:'bar',items:['q','rq','q','rq'],total:4,sound:{kind:'rhythm',items:['q','rq','q','rq']}}))
    ];},
    takte:function(){return [
      mnemonic('Zähle gleichmäßig: 1 + 2 + 3 + 4 +. Ein 4/4-Takt ist genau dann voll, wenn die Schläge zusammen 4 ergeben.'),
      figure('4/4-Takt',renderPicture({type:'bar',items:['h','q','e','e'],total:4,sound:{kind:'rhythm',items:['h','q','e','e']}}),'2 + 1 + ½ + ½ = 4'),
      figure('3/4-Takt',renderPicture({type:'bar',items:['h','q'],total:3,sound:{kind:'rhythm',items:['h','q']}}),'2 + 1 = 3'),
      figure('2/4-Takt',renderPicture({type:'bar',items:['q','e','e'],total:2,sound:{kind:'rhythm',items:['q','e','e']}}),'1 + ½ + ½ = 2')
    ];},
    zeile:function(){return [
      mnemonic('5 Linien, 4 Zwischenräume – gezählt wird immer von unten.'),
      figure('Die Notenzeile mit Violinschlüssel',renderPicture({type:'staff',notes:[]}),'Der Violinschlüssel (G-Schlüssel) kringelt sich um die 2. Linie: Dort liegt das g′.'),
      figure('Unten tief, oben hoch',renderPicture({type:'staff',notes:[{step:-2},{step:-1},{step:0},{step:1},{step:2},{step:3},{step:4},{step:5}],sound:{kind:'pitch',steps:[-2,-1,0,1,2,3,4,5]}}),'Für das tiefe c′ gibt es eine Hilfslinie unter der Zeile.')
    ];},
    lesen:function(){return [
      mnemonic(C.LINE_RHYME),mnemonic(C.SPACE_RHYME),
      figure('Von c′ bis c′′',scale(C.PITCHES)),
      pitchCards(C.PITCHES)
    ];},
    woerter:function(){return [
      mnemonic('Die Stammtöne heißen c, d, e, f, g, a, h. Aus diesen Buchstaben kann man Wörter „spielen“.'),
      word('Dach',[-1,3,-2,4]),word('Hefe',[4,0,1,0])
    ];},
    klavier:function(){return [
      mnemonic('Die c-Taste liegt immer links neben den zwei schwarzen Tasten.','klavier'),
      figure('Probier die Tasten aus',keyboard({labels:true}),'Nach rechts klingt es höher, nach links tiefer.'),
      figure('Von c′ bis c′′ in Noten',scale(C.PITCHES))
    ];},
    hoeren:function(){return [
      mnemonic('Ton an und gut zuhören! Du darfst jedes Beispiel so oft hören, wie du willst.','ohr'),
      figure('Höher',renderPicture({type:'listen',sound:{kind:'pitch',steps:[-2,5]}})),
      figure('Tiefer',renderPicture({type:'listen',sound:{kind:'pitch',steps:[5,-2]}})),
      figure('Aufwärts',renderPicture({type:'staff',notes:[{step:-2},{step:-1},{step:0},{step:1},{step:2}],sound:{kind:'pitch',steps:[-2,-1,0,1,2]}})),
      figure('Frei spielen',keyboard({}))
    ];},
    dynamik:function(){return [
      mnemonic('Dynamik = Lautstärke. Die Zeichen stehen unter der Notenzeile und gelten, bis ein anderes dynamisches Zeichen kommt.'),
      h('div',{class:'fact-grid'},C.DYNAMICS.map(function(d){var card=badge('dyn:'+d.sign,d.sign+' = '+d.name,d.german,'#b8891a');card.appendChild(playButton({kind:'level',sign:d.sign}));return card;})),
      section('Nach und nach'),
      figure('crescendo (cresc.) = lauter werden',renderPicture({type:'hairpin',dir:'cresc',sound:{kind:'swell',dir:'cresc'}})),
      figure('decrescendo (decresc.) = leiser werden',renderPicture({type:'hairpin',dir:'decresc',sound:{kind:'swell',dir:'decresc'}}))
    ];}
  };
  function renderLesson(topic,container){
    container.textContent='';
    LESSONS[topic]().forEach(function(node){container.appendChild(node);});
  }

  // Coloured letters: what was typed and how it is written correctly.
  function letters(list,caption){
    var word=h('span',{class:'spell-word'});
    list.forEach(function(c){word.appendChild(h('span',{class:'ch ch-'+c.mark,text:c.text===' '?' ':c.text}));});
    return h('div',{class:'spell-line'},[h('span',{class:'spell-caption',text:caption}),word]);
  }
  function renderSpelling(row){
    return h('div',{class:'spelling'},[letters(row.diff.actual,'Du:'),letters(row.diff.expected,'Richtig:'),row.hint?h('p',{class:'hint',text:row.hint}):null]);
  }

  global.MusikViews={h:h,keyboard:keyboard,renderPicture:renderPicture,renderLesson:renderLesson,renderSpelling:renderSpelling,mnemonic:mnemonic,LESSONS:LESSONS};
})(window);
