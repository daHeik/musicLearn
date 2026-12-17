/* Lernstoff Musik, Klasse 5: Themen, Merkhilfen und Fragen.
   Vorlage sind die Heftseiten in Bilder/ und die Grundlagen zum Notenlesen.
   Fragen-IDs sind die Schlüssel des Lernstands: nie umbenennen. */
(function(global){
  'use strict';

  // Notenwerte. art: bestimmter Artikel für Fragen wie "Tippe auf …".
  var VALUES=[
    {id:'w',name:'ganze Note',plural:'ganze Noten',beats:'4',word:'vier',rest:'ganze Pause',animal:'Dino',look:'ein hohler Kopf ohne Hals'},
    {id:'h',name:'halbe Note',plural:'halbe Noten',beats:'2',word:'zwei',rest:'halbe Pause',animal:'Mammut',look:'ein hohler Kopf mit Hals'},
    {id:'q',name:'Viertelnote',plural:'Viertelnoten',beats:'1',word:'eins',rest:'Viertelpause',animal:'Elefant',look:'ein ausgefüllter Kopf mit Hals'},
    {id:'e',name:'Achtelnote',plural:'Achtelnoten',beats:'½',word:'einen halben',rest:'Achtelpause',animal:'Affe',look:'ein ausgefüllter Kopf mit Hals und Fähnchen'}
  ];
  var DYNAMICS=[
    {sign:'pp',name:'pianissimo',german:'sehr leise',alt:[]},
    {sign:'p',name:'piano',german:'leise',alt:[]},
    {sign:'mf',name:'mezzoforte',german:'halblaut',alt:['halb laut','mittellaut','mittel laut']},
    {sign:'f',name:'forte',german:'laut',alt:[]},
    {sign:'ff',name:'fortissimo',german:'sehr laut',alt:[]}
  ];
  // Stammtöne im Violinschlüssel. step: Linien und Zwischenräume ab der untersten Linie (e' = 0).
  var PITCHES=[
    {id:'c1',letter:'c',mark:"'",step:-2,place:'auf der ersten Hilfslinie unter der Notenzeile'},
    {id:'d1',letter:'d',mark:"'",step:-1,place:'direkt unter der untersten Linie'},
    {id:'e1',letter:'e',mark:"'",step:0,place:'auf der 1. Linie'},
    {id:'f1',letter:'f',mark:"'",step:1,place:'im 1. Zwischenraum'},
    {id:'g1',letter:'g',mark:"'",step:2,place:'auf der 2. Linie – dort beginnt der Violinschlüssel'},
    {id:'a1',letter:'a',mark:"'",step:3,place:'im 2. Zwischenraum'},
    {id:'h1',letter:'h',mark:"'",step:4,place:'auf der 3. Linie, genau in der Mitte'},
    {id:'c2',letter:'c',mark:"''",step:5,place:'im 3. Zwischenraum'}
  ];
  var LETTERS=['c','d','e','f','g','a','h'];
  var LINE_RHYME='Auf den ersten drei Linien von unten: e, g, h – „Es Geht Hurtig“.';
  var SPACE_RHYME='In den ersten drei Zwischenräumen von unten: f, a, c.';
  function pitchName(p){return p.letter+p.mark.replace(/''/g,'′′').replace(/'/g,'′');}

  var questions=[];
  function add(topic,id,data){
    data.id=topic+'-'+id;data.topic=topic;
    if(!data.kind)data.kind='text';
    if(!data.modes)data.modes=['tap','fill','play'].indexOf(data.kind)!==-1?['mc']:['mc','write'];
    questions.push(data);
  }
  function without(list,value){return list.filter(function(x){return x!==value;});}
  function pluck(list,key){return list.map(function(x){return x[key];});}

  // ---------- 1. Grundbegriffe ----------
  var G='grund';
  var BASICS=['Grundschlag','Takt','Rhythmus','Taktstrich','Dynamik','Melodie'];
  function term(id,prompt,answer,extra){
    add(G,id,Object.assign({prompt:prompt,answer:answer,options:without(BASICS,answer),icon:'puls'},extra||{}));
  }
  term('def-puls','Wie heißt der gleichmäßige Puls der Musik?','Grundschlag',{alt:['der Grundschlag','Metrum','das Metrum'],merk:'Grundschlag = Metrum. Er pocht gleichmäßig wie dein Herz.'});
  add(G,'metrum',{prompt:'Welches Fachwort bedeutet dasselbe wie „Grundschlag“?',answer:'Metrum',alt:['das Metrum'],options:['Takt','Rhythmus','Dynamik'],icon:'puls',merk:'Metrum – nur ein m am Ende!'});
  add(G,'eigener',{prompt:'Ergänze: Jedes Musikstück hat seinen eigenen …',answer:'Grundschlag',alt:['Puls','Metrum'],options:['Taktstrich','Violinschlüssel','Komponisten'],icon:'puls',merk:'Jedes Musikstück hat seinen eigenen Grundschlag!'});
  term('def-takt','Was teilt den Grundschlag in gleich lange Abschnitte ein?','Takt',{alt:['der Takt'],icon:'takt',merk:'Der Takt teilt das Metrum in gleich lange Abschnitte.'});
  add(G,'taktstrich',{prompt:'Womit zeigt man in den Noten, wo ein Takt endet?',answer:'Taktstrich',alt:['Taktstriche','mit einem Taktstrich','der Taktstrich','ein Taktstrich'],options:['Fähnchen','Hilfslinie','Violinschlüssel'],icon:'takt',merk:'Takte erkennt man am Taktstrich und an den Betonungen.'});
  add(G,'betonung',{prompt:'Außer am Taktstrich erkennt man den Takt beim Hören an den …',answer:'Betonungen',alt:['Betonung'],options:['Pausen','Notenhälsen','Farben'],icon:'takt',merk:'Die „1“ im Takt wird betont.'});
  term('def-rhythmus','Was besteht aus verschiedenen Noten- und Pausenwerten?','Rhythmus',{alt:['der Rhythmus','ein Rhythmus'],icon:'noten',merk:'Rhythmus: erst R-h-y, dann t-h. Er wird immer in Takte eingeteilt.'});
  add(G,'rhythmus-teile',{kind:'list',prompt:'Aus welchen zwei Dingen besteht ein Rhythmus?',answers:[['Notenwerten','Notenwerte','Noten'],['Pausenwerten','Pausenwerte','Pausen']],distractors:['Taktstrichen','Buchstaben','Lautstärken'],icon:'noten',merk:'Ein Rhythmus besteht aus Noten- und Pausenwerten.'});
  add(G,'rhythmus-takte',{prompt:'Ein Rhythmus wird immer eingeteilt in …',answer:'Takte',alt:['in Takte'],options:['Zeilen','Strophen','Lautstärken'],icon:'takt'});
  add(G,'hoeren-puls',{prompt:'Hör genau hin: Was klingt hier gleichmäßig?',answer:'Grundschlag',alt:['der Grundschlag','Metrum','das Metrum','Puls'],options:['Rhythmus','Melodie','Dynamik'],icon:'puls',pic:{type:'listen',sound:{kind:'pulse'}},merk:'Gleichmäßig = Grundschlag.'});

  // ---------- 2. Notenformen und Notenwerte ----------
  var N='werte';
  var animals='Tiere als Merkhilfe: Dino (ganze), Mammut (halbe), Elefant (Viertel), Affe (Achtel) – je größer das Tier, desto länger der Ton.';
  VALUES.forEach(function(v){
    var others=without(pluck(VALUES,'name'),v.name);
    add(N,'name-'+v.id,{prompt:'Wie heißt diese Note?',answer:v.name,alt:['eine '+v.name],options:others,icon:'note:'+v.id,pic:{type:'note',value:v.id},merk:'Erkennungszeichen: '+v.look+'.'});
    add(N,'wo-'+v.id,{kind:'tap',prompt:'Tippe auf die '+v.name+'.',answer:v.name,target:v.id,icon:'note:'+v.id,pic:{type:'symbols',items:[['e','note:e'],['w','note:w'],['q','note:q'],['h','note:h']]},merk:'Erkennungszeichen: '+v.look+'.'});
    var numbers=v.id==='e'?['½','1','2','4']:['1','2','4','8'];
    add(N,'schlaege-'+v.id,{prompt:'Wie viele Schläge dauert eine '+v.name+'?',answer:v.beats,alt:v.id==='e'?['0,5','1/2','einen halben','ein halber','halb','einen halben Schlag','ein halber Schlag']:[v.word,v.beats+' Schläge'].concat(v.id==='q'?['ein','einen','1 Schlag','ein Schlag']:[]),options:without(numbers,v.beats),icon:'note:'+v.id,pic:{type:'note',value:v.id},merk:animals});
  });
  [['kopf','Kopf',['Notenkopf','der Notenkopf']],['hals','Hals',['Notenhals','der Notenhals']],['fahne','Fähnchen',['das Fähnchen','Fahne','Notenfahne']]].forEach(function(part){
    add(N,'teil-'+part[0],{prompt:'Wie heißt der rot markierte Teil der Note?',answer:part[1],alt:part[2],options:without(['Kopf','Hals','Fähnchen','Taktstrich'],part[1]),icon:'note:e',pic:{type:'parts',part:part[0]},merk:'Eine Note hat Kopf, Hals und manchmal ein Fähnchen.'});
  });
  [['w-h','ganze Note','halbe Noten','2',['4','8','1']],['w-q','ganze Note','Viertelnoten','4',['2','8','16']],['w-e','ganze Note','Achtelnoten','8',['4','16','2']],
   ['h-q','halbe Note','Viertelnoten','2',['1','4','8']],['h-e','halbe Note','Achtelnoten','4',['2','8','1']],['q-e','Viertelnote','Achtelnoten','2',['1','4','8']]].forEach(function(row){
    add(N,'passt-'+row[0],{prompt:'Wie viele '+row[2]+' dauern so lang wie eine '+row[1]+'?',answer:row[3],alt:[{'2':'zwei','4':'vier','8':'acht'}[row[3]]],options:row[4],icon:'baum',reveal:{type:'tree'},merk:'Jede Stufe im Notenbaum halbiert den Wert.'});
  });
  add(N,'laengste',{prompt:'Welche Note klingt am längsten?',answer:'ganze Note',options:['halbe Note','Viertelnote','Achtelnote'],icon:'note:w',modes:['mc']});
  add(N,'reihe',{kind:'order',prompt:'Ordne von der längsten zur kürzesten Note.',answers:VALUES.map(function(v){return [v.name];}),first:'am längsten',last:'am kürzesten',hint:'Tippe der Reihe nach an – zuerst die längste.',icon:'baum',merk:animals,reveal:{type:'tree'}});
  [['h1',['q','q','h'],[['h','q','q'],['q','q','q','q']]],['h2',['h','q','q'],[['q','q','h'],['h','h']]],['h3',['q','e','e','h'],[['q','q','h'],['e','e','q','h']]],['h4',['w'],[['h','h'],['q','q','q','q']]]].forEach(function(row){
    var label=function(list){return list.map(function(v){return {w:'ganz',h:'halb',q:'Viertel',e:'Achtel'}[v];}).join(' – ');};
    add(N,'hoeren-'+row[0],{prompt:'Vier Klicks zählen vor. Welchen Rhythmus hörst du danach?',answer:label(row[1]),options:row[2].map(label),icon:'ohr',modes:['mc'],pic:{type:'listen',sound:{kind:'rhythm',items:row[1]}},reveal:{type:'bar',items:row[1],total:4,sound:{kind:'rhythm',items:row[1]}}});
  });

  // ---------- 3. Pausen ----------
  var P='pausen';
  VALUES.forEach(function(v){
    var others=without(pluck(VALUES,'rest'),v.rest);
    add(P,'name-'+v.id,{prompt:'Wie heißt dieses Pausenzeichen?',answer:v.rest,alt:['eine '+v.rest],options:others,icon:'rest:'+v.id,pic:{type:'rest',value:v.id},merk:v.id==='w'?'Die ganze Pause ist schwer: Sie hängt unter der Linie.':v.id==='h'?'Die halbe Pause ist leicht: Sie liegt oben auf der Linie wie ein Hut.':v.id==='q'?'Die Viertelpause sieht aus wie ein Blitz.':'Die Achtelpause hat ein Fähnchen wie die Achtelnote.'});
    add(P,'wo-'+v.id,{kind:'tap',prompt:'Tippe auf die '+v.rest+'.',answer:v.rest,target:v.id,icon:'rest:'+v.id,pic:{type:'symbols',items:[['q','rest:q'],['h','rest:h'],['e','rest:e'],['w','rest:w']]}});
    add(P,'schlaege-'+v.id,{prompt:'Wie viele Schläge dauert die '+v.rest+'?',answer:v.beats,alt:v.id==='e'?['0,5','1/2','einen halben','ein halber','halb']:[v.word].concat(v.id==='q'?['ein','einen','1 Schlag','ein Schlag']:[]),options:without(v.id==='e'?['½','1','2','4']:['1','2','4','8'],v.beats),icon:'rest:'+v.id,pic:{type:'rest',value:v.id},merk:'Eine Pause dauert genauso lang wie die Note mit demselben Namen.'});
  });

  // ---------- 4. Takte ----------
  var T='takte';
  add(T,'vier',{prompt:'Wie viele Viertelschläge hat ein 4/4-Takt?',answer:'4',alt:['vier'],options:['2','3','8'],icon:'takt',pic:{type:'bar',items:['q','q','q','q'],total:4},merk:'Zähle: 1 + 2 + 3 + 4 +'});
  add(T,'zaehlen',{kind:'order',prompt:'So zählt man einen Takt in Achteln. Wie beginnt er?',answers:[['1'],['+'],['2']],first:'zuerst',last:'zuletzt',hint:'Tippe der Reihe nach an.',modes:['mc'],icon:'takt',merk:'1 + 2 + 3 + 4 + : Auf dem „+“ kommt das zweite Achtel.'});
  add(T,'plus',{prompt:'Du zählst „1 + 2 + 3 + 4 +“. Wie viele Achtelnoten passen in diesen Takt?',answer:'8',alt:['acht'],options:['4','2','16'],icon:'takt',pic:{type:'bar',items:['e','e','e','e','e','e','e','e'],total:4}});
  [['ganze','w','1',['2','4','8']],['halbe','h','2',['1','4','8']],['viertel','q','4',['2','3','8']],['achtel','e','8',['4','6','2']]].forEach(function(row){
    var v=VALUES.filter(function(x){return x.id===row[1];})[0];
    add(T,'passen-'+row[0],{prompt:'Wie viele '+v.plural+' passen in einen 4/4-Takt?',answer:row[2],alt:[{'1':'eine','2':'zwei','4':'vier','8':'acht'}[row[2]]],options:row[3],icon:'note:'+row[1],merk:animals});
  });
  // "Wir füllen Takte": die Lücke mit Noten füllen. given ist vorgegeben.
  [['f1',['h'],4],['f2',['q','q'],4],['f3',['q','h'],4],['f4',['q'],4],['f5',['e','e','q'],4],['f6',['h','q'],4],['f7',['e','e','e','e'],4],['f8',[],4],['f9',['q','e','e'],4],['f10',['q'],3],['f11',['q'],2],['f12',['h','e'],4],['f13',['rq','q'],4],['f14',['rh'],4]].forEach(function(row){
    var time=row[2]+'/4';
    add(T,'fuellen-'+row[0],{kind:'fill',prompt:row[1].length?'Fülle den '+time+'-Takt auf.':'Fülle den leeren '+time+'-Takt.',given:row[1],total:row[2],tokens:['w','h','q','e'],answer:'zusammen '+row[2]+' Schläge',icon:'takt',merk:'Ganze = 4, halbe = 2, Viertel = 1, Achtel = ½ Schlag.'});
  });
  [['ein-h',['h','q'],4,'q'],['ein-q',['q','q','q'],4,'q'],['ein-h2',['q','q'],4,'h'],['ein-e',['q','q','q','e'],4,'e'],['ein-drei',['h'],3,'q']].forEach(function(row){
    var v=VALUES.filter(function(x){return x.id===row[3];})[0];
    add(T,'fehlt-'+row[0],{prompt:'Welche eine Note fehlt in diesem '+row[2]+'/4-Takt?',answer:v.name,alt:['eine '+v.name],options:without(pluck(VALUES,'name'),v.name),icon:'takt',pic:{type:'bar',items:row[1],total:row[2]},merk:'Zähle die Schläge zusammen. Was bis '+row[2]+' fehlt, ist die Lösung.'});
  });
  add(T,'drei',{prompt:'Wie viele Viertelnoten passen in einen 3/4-Takt?',answer:'3',alt:['drei'],options:['2','4','6'],icon:'takt',merk:'Die obere Zahl sagt, wie viele Schläge ein Takt hat.'});
  add(T,'oben',{prompt:'Was sagt die obere Zahl bei einer Taktart wie 3/4?',answer:'wie viele Schläge ein Takt hat',options:['wie laut gespielt wird','wie viele Takte das Lied hat','wie schnell gespielt wird'],icon:'takt',modes:['mc']});

  // ---------- 5. Notenzeile ----------
  var Z='zeile';
  add(Z,'linien',{prompt:'Wie viele Linien hat die Notenzeile?',answer:'5',alt:['fünf'],options:['4','6','7'],icon:'zeile',pic:{type:'staff',notes:[],clef:false},merk:'5 Linien wie 5 Finger an einer Hand.'});
  add(Z,'raeume',{prompt:'Wie viele Zwischenräume hat die Notenzeile?',answer:'4',alt:['vier'],options:['3','5','6'],icon:'zeile',pic:{type:'staff',notes:[],clef:false},merk:'Zwischen 5 Linien sind 4 Zwischenräume.'});
  add(Z,'zaehlen',{prompt:'Von wo aus zählt man die Linien der Notenzeile?',answer:'von unten',alt:['unten','von unten nach oben'],options:['von oben','von der Mitte','von rechts'],icon:'zeile'});
  add(Z,'schluessel',{prompt:'Wie heißt dieses Zeichen am Anfang der Notenzeile?',answer:'Violinschlüssel',alt:['der Violinschlüssel','G-Schlüssel','Notenschlüssel'],options:['Taktstrich','Bassschlüssel','Fähnchen'],icon:'schluessel',pic:{type:'staff',notes:[]},merk:'Violin-schlüssel: V wie Violine. Er heißt auch G-Schlüssel.'});
  add(Z,'g-linie',{prompt:'Welcher Ton liegt auf der Linie, um die sich der Violinschlüssel kringelt?',answer:'g',alt:["g'",'g´','g′','g1'],anyCase:true,options:['e','h','c'],icon:'schluessel',pic:{type:'staff',notes:[],mark:{line:2}},merk:'G-Schlüssel: Der Kringel zeigt dir das g.'});
  add(Z,'hilfslinie',{prompt:'Wie heißt die kurze Extra-Linie für Töne unter oder über der Notenzeile?',answer:'Hilfslinie',alt:['die Hilfslinie','eine Hilfslinie'],options:['Taktstrich','Notenhals','Zwischenraum'],icon:'zeile',pic:{type:'staff',notes:[{step:-2}]}});
  add(Z,'hoeher',{prompt:'Eine Note steht weiter oben in der Notenzeile. Wie klingt sie?',answer:'höher',options:['tiefer','lauter','länger'],icon:'zeile',pic:{type:'listen',sound:{kind:'pitch',steps:[-2,-1,0,1,2,3,4,5]}},merk:'Oben = hoch, unten = tief.'});
  [2,4].forEach(function(line){
    add(Z,'linie-'+line,{prompt:'Die wievielte Linie ist rot markiert? (als Zahl)',answer:String(line),options:without(['1','2','3','4','5'],String(line)),icon:'zeile',pic:{type:'staff',notes:[],clef:false,mark:{line:line}},merk:'Immer von unten zählen.'});
  });
  [1,3].forEach(function(space){
    add(Z,'raum-'+space,{prompt:'Der wievielte Zwischenraum ist gelb markiert? (als Zahl)',answer:String(space),options:without(['1','2','3','4'],String(space)),icon:'zeile',pic:{type:'staff',notes:[],clef:false,mark:{space:space}},merk:'Immer von unten zählen.'});
  });

  // ---------- 6./7. Noten lesen ----------
  function pitchAlts(p){
    var marks=p.mark.length===1?["'",'´','′','1']:["''",'´´','′′','2'];
    return marks.map(function(m){return p.letter+m;});
  }
  function rhymeFor(p){return p.step>=0?(p.step%2?SPACE_RHYME:LINE_RHYME):'';}
  function reading(topic,p){
    add(topic,'name-'+p.id,{prompt:'Wie heißt diese Note?',answer:p.letter,alt:pitchAlts(p),anyCase:true,
      options:without(LETTERS,p.letter),icon:'zeile',pic:{type:'staff',notes:[{step:p.step,value:'q'}]},reveal:{type:'staff',notes:[{step:p.step,value:'q',label:pitchName(p)}],sound:{kind:'pitch',steps:[p.step]}},merk:pitchName(p)+' steht '+p.place+'. '+rhymeFor(p)});
    add(topic,'wo-'+p.id,{kind:'tap',prompt:'Tippe auf die Note '+pitchName(p)+'.',answer:pitchName(p),target:p.id,icon:'zeile',pic:{type:'noteChoice',target:p.id},merk:pitchName(p)+' steht '+p.place+'.'});
  }
  PITCHES.forEach(function(p){reading('lesen',p);});
  add('lesen','reihe',{kind:'order',prompt:'Die Stammtöne: Ordne vom c aus nach oben.',answers:LETTERS.map(function(l){return [l];}),anyCase:true,first:'am tiefsten',last:'am höchsten',hint:'Tippe der Reihe nach an – zuerst den tiefsten Ton.',icon:'noten',merk:'c d e f g a h – nach a kommt im Deutschen das h, nicht b!'});
  add('lesen','nach-a',{prompt:'Welcher Ton kommt nach dem a?',answer:'h',anyCase:true,options:['b','g','c'],icon:'noten',merk:'c d e f g a h – im Deutschen heißt er h.'});
  add('lesen','linien-merk',{prompt:'Welche Töne liegen auf den ersten drei Linien (von unten)?',answer:'e, g, h',options:['f, a, c','c, d, e','d, f, a'],modes:['mc'],icon:'zeile',merk:LINE_RHYME});
  add('lesen','raeume-merk',{prompt:'Welche Töne liegen in den ersten drei Zwischenräumen (von unten)?',answer:'f, a, c',options:['e, g, h','c, d, e','g, a, h'],modes:['mc'],icon:'zeile',merk:SPACE_RHYME});

  // ---------- 8. Notenwörter ----------
  var W='woerter';
  var STEP={c:-2,d:-1,e:0,f:1,g:2,a:3,h:4};
  [['dach','Dach'],['fach','Fach'],['affe','Affe'],['cafe','Cafe'],['egge','Egge'],['hefe','Hefe'],['gage','Gage'],['ade','Ade']].forEach(function(row){
    var word=row[1];
    var steps=word.toLowerCase().split('').map(function(c){return STEP[c];});
    add(W,row[0],{prompt:'Welches Wort ergeben diese Noten?',answer:word,alt:word==='Cafe'?['Café']:[],anyCase:true,options:without(['Dach','Fach','Affe','Cafe','Egge','Hefe','Gage','Ade'],word),icon:'schluessel',
      pic:{type:'staff',notes:steps.map(function(s){return {step:s,value:'q'};})},reveal:{type:'staff',notes:steps.map(function(s,i){return {step:s,value:'q',label:word.charAt(i).toLowerCase()};}),sound:{kind:'pitch',steps:steps}},merk:'Lies Note für Note von links nach rechts.'});
  });

  // ---------- Am Klavier: Noten lesen und spielen ----------
  var K='klavier';
  function labelled(steps){return {type:'staff',notes:steps.map(function(s){var p=PITCHES[s+2];return {step:s,value:'q',label:steps.length>1?p.letter:pitchName(p)};}),sound:{kind:'pitch',steps:steps}};}
  PITCHES.forEach(function(p){
    add(K,'ton-'+p.id,{kind:'play',prompt:'Lies die Note und spiele sie auf der richtigen Taste.',notes:[p.step],answer:pitchName(p),icon:'klavier',pic:{type:'staff',notes:[{step:p.step,value:'q'}]},reveal:labelled([p.step]),merk:pitchName(p)+' steht '+p.place+'.'});
  });
  // Melodieanfänge bekannter Kinderlieder (gemeinfrei). Steps: c' = -2.
  var SONGS=[
    {id:'entchen',name:'Alle meine Entchen',steps:[-2,-1,0,1,2,2],beats:[1,1,1,1,2,2]},
    {id:'haenschen',name:'Hänschen klein',steps:[2,0,0,1,-1,-1],beats:[1,1,2,1,1,2]},
    {id:'freude',name:'Ode an die Freude',steps:[0,0,1,2,2,1,0,-1],beats:[1,1,1,1,1,1,1,1]},
    {id:'jakob',name:'Bruder Jakob',steps:[-2,-1,0,-2,-2,-1,0,-2],beats:[1,1,1,1,1,1,1,1]},
    {id:'summ',name:'Summ, summ, summ',steps:[2,1,0,-1,-2],beats:[1,1,1,1,2]},
    {id:'kuckuck',name:'Kuckuck, Kuckuck',steps:[2,0,2,0,-1,-2,-1,-2],beats:[1,2,1,2,1,1,1,3]}
  ];
  SONGS.forEach(function(song){
    add(K,'lied-'+song.id,{kind:'play',prompt:'Spiele vom Blatt: Welches Lied versteckt sich hier?',notes:song.steps,answer:song.name,icon:'klavier',pic:{type:'staff',notes:song.steps.map(function(s){return {step:s,value:'q'};})},reveal:labelled(song.steps),merk:'Das war der Anfang von „'+song.name+'“.'});
  });

  // ---------- Ohren auf ----------
  var H='hoeren';
  function listen(sound){return {type:'listen',sound:sound};}
  [['a',[-2,5],'höher'],['b',[4,0],'tiefer'],['c',[2,3],'höher'],['d',[5,1],'tiefer'],['e',[1,1],'gleich hoch'],['f',[0,4],'höher'],['g',[3,2],'tiefer'],['h',[5,5],'gleich hoch']].forEach(function(row){
    add(H,'hoch-'+row[0],{prompt:'Du hörst zwei Töne. Wie ist der zweite Ton?',answer:row[2],options:without(['höher','tiefer','gleich hoch'],row[2]),icon:'ohr',modes:['mc'],pic:listen({kind:'pitch',steps:row[1]}),reveal:labelled(row[1])});
  });
  [['a',[-2,-1,0,1,2],'aufwärts'],['b',[5,4,3,2,1],'abwärts'],['c',[-1,1,3,5],'aufwärts'],['d',[5,3,1,-1],'abwärts'],['e',[2,2,2,2],'bleibt gleich']].forEach(function(row){
    add(H,'richtung-'+row[0],{prompt:'Wohin geht die Melodie?',answer:row[2],options:without(['aufwärts','abwärts','bleibt gleich'],row[2]),icon:'ohr',modes:['mc'],pic:listen({kind:'pitch',steps:row[1]}),reveal:labelled(row[1]),merk:'In den Noten geht es genauso: hoch klingt oben.'});
  });
  SONGS.slice(0,4).forEach(function(song){
    add(H,'lied-'+song.id,{prompt:'Welches Lied hörst du?',answer:song.name,options:without(pluck(SONGS,'name'),song.name),icon:'ohr',modes:['mc'],pic:listen({kind:'pitch',steps:song.steps,beats:song.beats}),reveal:labelled(song.steps)});
  });
  [['a',[-2,0,2]],['b',[-2,2,0]],['c',[-2,-1,0,-1]],['d',[-2,2,2,0]],['e',[-2,0,-1,1]],['f',[-2,2,3,2]]].forEach(function(row){
    add(H,'echo-'+row[0],{kind:'play',prompt:'Echo: Hör zu und spiele die Töne nach. Der erste ist das c′.',notes:row[1],answer:row[1].map(function(s){return pitchName(PITCHES[s+2]);}).join(' '),icon:'ohr',pic:listen({kind:'pitch',steps:row[1]}),reveal:labelled(row[1])});
  });
  [['a',['q','q','h']],['b',['h','q','q']],['c',['q','e','e','h']],['d',['e','e','q','q','q']],['e',['q','h','q']],['f',['e','e','e','e','h']],['g',['h','e','e','q']]].forEach(function(row){
    var names=row[1].map(function(v){return {h:'halbe',q:'Viertel',e:'Achtel'}[v];}).join(', ');
    add(H,'rhythmus-'+row[0],{kind:'fill',prompt:'Rhythmus-Detektiv: Vier Klicks zählen vor. Baue nach, was du hörst.',given:[],total:4,tokens:['w','h','q','e'],exact:row[1],answer:names,icon:'ohr',pic:listen({kind:'rhythm',items:row[1]}),reveal:{type:'bar',items:row[1],total:4,sound:{kind:'rhythm',items:row[1]}}});
  });

  // ---------- 9. Dynamik ----------
  var D='dynamik';
  add(D,'begriff',{prompt:'Was bezeichnet die Dynamik in der Musik?',answer:'Lautstärke',alt:['die Lautstärke'],options:['Geschwindigkeit','Tonhöhe','Notenlänge'],icon:'dyn:f',merk:'Dynamik = Lautstärke.'});
  add(D,'ort',{prompt:'Wo stehen die dynamischen Zeichen? … der Notenzeile.',answer:'unter',alt:['unter der Notenzeile','unterhalb'],options:['über','in','neben'],icon:'dyn:p',merk:'Die Zeichen stehen immer unter der Notenzeile.'});
  add(D,'gueltig',{prompt:'Wie lange gilt ein dynamisches Zeichen?',answer:'bis ein anderes dynamisches Zeichen kommt',options:['nur für eine Note','nur für einen Takt','nur bis zum Ende der Zeile'],icon:'dyn:mf',modes:['mc'],merk:'Ein Zeichen gilt, bis es von einem anderen dynamischen Zeichen abgelöst wird.'});
  DYNAMICS.forEach(function(d){
    var others=DYNAMICS.filter(function(o){return o!==d;});
    var help=d.sign+' = '+d.name+' = '+d.german+'.';
    add(D,'name-'+d.sign,{prompt:'Wie heißt dieses Zeichen auf Italienisch?',answer:d.name,options:pluck(others,'name'),icon:'dyn:'+d.sign,pic:{type:'dyn',sign:d.sign},merk:help});
    add(D,'deutsch-'+d.sign,{prompt:'Was bedeutet „'+d.name+'“?',answer:d.german,alt:d.alt,options:pluck(others,'german'),icon:'dyn:'+d.sign,merk:help});
    add(D,'zeichen-'+d.sign,{prompt:'Welches Zeichen steht für „'+d.german+'“?',answer:d.sign,options:pluck(others,'sign'),icon:'dyn:'+d.sign,merk:help});
    add(D,'wo-'+d.sign,{kind:'tap',prompt:'Tippe auf das Zeichen für „'+d.german+'“.',answer:d.sign,target:d.sign,icon:'dyn:'+d.sign,pic:{type:'symbols',items:[['f','dyn:f'],['pp','dyn:pp'],['mf','dyn:mf'],['ff','dyn:ff'],['p','dyn:p']]},merk:help});
  });
  add(D,'reihe',{kind:'order',prompt:'Ordne von sehr leise nach sehr laut.',answers:DYNAMICS.map(function(d){return [d.sign];}),first:'am leisesten',last:'am lautesten',hint:'Tippe der Reihe nach an – zuerst das leiseste.',icon:'dyn:ff',merk:'pp – p – mf – f – ff. p = piano = leise, f = forte = laut.'});
  [['cresc','crescendo','cresc.','lauter werden','Cre-scen-do: mit „sc“.'],['decresc','decrescendo','decresc.','leiser werden','De-crescendo: „de“ vor crescendo – es geht abwärts.']].forEach(function(row){
    var other=row[0]==='cresc'?'decrescendo':'crescendo',pic={type:'hairpin',dir:row[0]};
    add(D,row[0]+'-name',{prompt:'Wie heißt dieses Zeichen?',answer:row[1],alt:[row[2],row[2].replace('.','')],options:[other,'forte','piano'],icon:'hairpin:'+row[0],pic:pic,merk:row[4]});
    add(D,row[0]+'-bedeutung',{prompt:'Was bedeutet „'+row[1]+'“?',answer:row[3],options:row[0]==='cresc'?['leiser werden','schneller werden','langsamer werden']:['lauter werden','schneller werden','langsamer werden'],icon:'hairpin:'+row[0],pic:pic,merk:row[4]});
    add(D,row[0]+'-wo',{kind:'tap',prompt:'Tippe auf das Zeichen für „'+row[3]+'“.',answer:row[1],target:row[0],icon:'hairpin:'+row[0],pic:{type:'symbols',items:[['decresc','hairpin:decresc'],['cresc','hairpin:cresc']]},merk:'Die Gabel öffnet sich, wenn es lauter wird.'});
    add(D,row[0]+'-hoeren',{prompt:'Hör zu: Was passiert mit der Lautstärke?',answer:row[1],alt:[row[3]],options:[other,'sie bleibt gleich'],icon:'ohr',pic:{type:'listen',sound:{kind:'swell',dir:row[0]}},reveal:{type:'hairpin',dir:row[0],sound:{kind:'swell',dir:row[0]}},merk:row[1]+' = '+row[3]+'.'});
  });
  [['v1',['p','f'],'der zweite'],['v2',['ff','mf'],'der erste'],['v3',['pp','mf'],'der zweite'],['v4',['f','p'],'der erste']].forEach(function(row){
    add(D,'vergleich-'+row[0],{prompt:'Du hörst zweimal dieselbe Melodie. Welcher Durchgang ist lauter?',answer:row[2],options:[row[2]==='der erste'?'der zweite':'der erste','beide gleich'],icon:'ohr',modes:['mc'],pic:{type:'listen',sound:{kind:'compare',signs:row[1]}}});
  });

  var TOPICS=[
    {id:'grund',title:'Grundbegriffe',short:'Grundschlag, Takt, Rhythmus',icon:'puls',color:'#7c5cd6'},
    {id:'werte',title:'Notenformen',short:'Namen und Notenwerte',icon:'note:q',color:'#c4561c'},
    {id:'pausen',title:'Pausen',short:'Zeichen und Werte',icon:'rest:q',color:'#5d7a33'},
    {id:'takte',title:'Wir füllen Takte',short:'Zählen 1 + 2 + 3 + 4 +',icon:'takt',color:'#2e9e5b'},
    {id:'zeile',title:'Die Notenzeile',short:'Linien und Violinschlüssel',icon:'zeile',color:'#0f8b8d'},
    {id:'lesen',title:'Noten lesen',short:'c′ bis c′′',icon:'schluessel',color:'#2f7fd1'},
    {id:'woerter',title:'Notenwörter',short:'Lies ein Wort aus Noten',icon:'buch',color:'#c2497a'},
    {id:'klavier',title:'Am Klavier',short:'Noten lesen und spielen',icon:'klavier',color:'#3d3f56'},
    {id:'hoeren',title:'Ohren auf!',short:'Hören, raten, nachspielen',icon:'ohr',color:'#d9702f'},
    {id:'dynamik',title:'Dynamik',short:'Laut und leise',icon:'dyn:f',color:'#b8891a'}
  ];

  /* Questions with the same wording are variations of one task. A round takes only a few of
     them: two, or four where the repetition is the exercise (reading notes, filling bars). */
  questions.forEach(function(q){q.perRound=q.kind==='fill'||q.topic==='lesen'||q.topic==='klavier'||q.topic==='woerter'?4:2;});

  /* A note or rest may be named in short: "halb", "Halbe", "halbe Note", "1/2" … all count,
     and upper or lower case does not matter for these names. */
  var SHORT={w:['ganz','ganze','ganzen','1/1'],h:['halb','halbe','halben','1/2'],q:['viertel','1/4'],e:['achtel','1/8']};
  function shortForms(id,kind){
    var list=[];
    SHORT[id].forEach(function(stem){
      // "ganz" and "halb" join as "Ganzpause" and "Halbenote", "Viertel" as "Viertelnote".
      list.push(stem,stem+' '+kind,stem+'-'+kind,stem+kind);
    });
    list.slice().forEach(function(form){list.push('eine '+form,'ein '+form);});
    return list;
  }
  questions.forEach(function(q){
    if(q.kind!=='text')return;
    VALUES.forEach(function(v){
      var kind=q.answer===v.name?'note':q.answer===v.rest?'pause':null;
      if(!kind)return;
      q.alt=(q.alt||[]).concat(shortForms(v.id,kind));
      q.anyCase=true;
    });
  });

  var byId={};
  questions.forEach(function(q){if(byId[q.id])throw new Error('Doppelte Fragen-ID '+q.id);byId[q.id]=q;});
  var api={TOPICS:TOPICS,QUESTIONS:questions,byId:byId,VALUES:VALUES,DYNAMICS:DYNAMICS,PITCHES:PITCHES,LETTERS:LETTERS,LINE_RHYME:LINE_RHYME,SPACE_RHYME:SPACE_RHYME,pitchName:pitchName};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.CONTENT=api;
})(typeof window!=='undefined'?window:this);
