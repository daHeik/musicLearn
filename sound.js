/* Listening examples, played with recorded piano notes (sounds/, see sounds/LIZENZ.txt).
   The counting clicks are a wooden metronome tick, computed here (no file).
   Specs: {kind:'pitch',steps:[..]}  {kind:'rhythm',items:[..]}  {kind:'pulse'}
          {kind:'level',sign:'p'}  {kind:'compare',signs:['p','f']}  {kind:'swell',dir:'cresc'} */
(function(global){
  'use strict';
  var GAIN={pp:0.015,p:0.05,mf:0.14,f:0.32,ff:0.7};
  var BEAT=0.6;
  // c' d' e' f' g' a' h' as semitones above c'.
  var SEMI=[0,2,4,5,7,9,11];
  var TUNE=[0,2,4,5,7,5,4,2,0];
  // step 0 is e', the lowest line.
  function frequency(step){
    var i=step+2,octave=Math.floor(i/7),semi=SEMI[((i%7)+7)%7]+12*octave;
    return 261.63*Math.pow(2,semi/12);
  }
  /* Turns a spec into notes: {at, length, freq, gain, click} */
  function plan(spec){
    var out=[],at=0;
    function add(freq,length,gain,click){out.push({at:at,length:length,freq:freq,gain:gain,click:!!click});}
    function tune(gainAt){TUNE.forEach(function(step,i){add(frequency(step),0.34,gainAt(i/(TUNE.length-1)));at+=0.34;});}
    if(spec.kind==='pitch'){spec.steps.forEach(function(step,i){
      // With beats the notes keep the rhythm of a song.
      var length=spec.beats?spec.beats[i]*0.5:0.6;add(frequency(step),length*0.95,0.45);at+=spec.beats?length:0.62;});}
    else if(spec.kind==='pulse'){for(var i=0;i<8;i++){add(i%4?880:1320,0.08,i%4?0.14:0.3,true);at+=BEAT;}}
    else if(spec.kind==='rhythm'){
      // Four clicks count in, then the rhythm sounds over a quiet basic beat.
      var total=0;spec.items.forEach(function(v){total+={w:4,h:2,q:1,e:0.5}[v.replace('r','')];});
      for(var b=0;b<4+total;b++){out.push({at:b*BEAT,length:0.05,freq:b<4?1320:990,gain:b<4?0.2:0.05,click:true});}
      at=4*BEAT;
      spec.items.forEach(function(v){var rest=v.charAt(0)==='r',beats={w:4,h:2,q:1,e:0.5}[rest?v.charAt(1):v];if(!rest)add(523.25,beats*BEAT*0.92,0.5);at+=beats*BEAT;});
    }
    else if(spec.kind==='level'){tune(function(){return GAIN[spec.sign];});}
    else if(spec.kind==='compare'){spec.signs.forEach(function(sign){tune(function(){return GAIN[sign];});at+=0.8;});}
    else if(spec.kind==='swell'){var from=spec.dir==='cresc'?GAIN.pp:GAIN.ff,to=spec.dir==='cresc'?GAIN.ff:GAIN.pp;
      for(var k=0;k<2;k++)TUNE.forEach(function(step,i){var t=(k*TUNE.length+i)/(TUNE.length*2-1);add(frequency(step),0.3,from*Math.pow(to/from,t));at+=0.3;});}
    return out;
  }
  // Recorded notes; the others are reached by playing the nearest one a little faster or slower.
  var SAMPLES=[['C4',261.63,0.40],['Ds4',311.13,0.36],['Fs4',369.99,0.27],['A4',440,0.31],['C5',523.25,0.28]];
  var LEVEL=1.1,RELEASE=0.25;
  function sampleFor(freq){
    return SAMPLES.reduce(function(best,s){return Math.abs(Math.log(freq/s[1]))<Math.abs(Math.log(freq/best[1]))?s:best;});
  }
  /* A mechanical metronome: a very short snap of noise, then wood ringing at a few
     frequencies that do not belong to one tone, each dying away within milliseconds. */
  var TICK_PITCH=1100;
  var TICK_PARTS=[[430,0.45,0.016],[TICK_PITCH,1,0.011],[2370,0.55,0.006],[3910,0.3,0.0035]]; // Hz, strength, decay in s
  function tick(rate){
    var data=new Float32Array(Math.round(rate*0.09)),seed=7,peak=0,i;
    for(i=0;i<data.length;i++){
      var t=i/rate;seed=(seed*16807)%2147483647;
      var value=(seed/1073741823.5-1)*0.9*Math.exp(-t/0.0012);
      TICK_PARTS.forEach(function(p){value+=p[1]*Math.sin(2*Math.PI*p[0]*t)*Math.exp(-t/p[2]);});
      data[i]=value*Math.min(1,t/0.0004);peak=Math.max(peak,Math.abs(data[i]));
    }
    for(i=0;i<data.length;i++)data[i]/=peak;
    return data;
  }
  var tickBuffer=null;
  function clickBuffer(){
    if(!tickBuffer){var data=tick(ctx.sampleRate);tickBuffer=ctx.createBuffer(1,data.length,ctx.sampleRate);tickBuffer.getChannelData(0).set(data);}
    return tickBuffer;
  }
  /* Holds the one audio context of the app. iOS can leave a context dead after the app was in the
     background, the screen was locked or a call came in: it then stays silent however often it is
     resumed, until the app is restarted. Such a context is thrown away and a new one is made. */
  var PATIENCE=300; // ms a context gets to start running, or to move its clock on
  function keeper(create,now,replaced){
    var current=null,stale=false,asked=null,seen=null;
    function dead(){
      if(stale||current.state==='closed'||current.state==='interrupted')return true;
      if(current.state!=='running')return asked!==null&&now()-asked>PATIENCE;
      // It says it is running, but its clock stands still.
      return !!seen&&now()-seen.at>PATIENCE&&current.currentTime===seen.time;
    }
    return {
      get:function(){
        if(current&&dead()){
          try{var closing=current.close();if(closing&&closing.catch)closing.catch(function(){});}catch(e){}
          current=null;
        }
        if(!current){current=create();stale=false;asked=null;seen=null;if(replaced)replaced(current);}
        if(current.state==='running'){asked=null;if(!seen||current.currentTime!==seen.time)seen={at:now(),time:current.currentTime};}
        else{seen=null;if(asked===null)asked=now();var resumed=current.resume();if(resumed&&resumed.catch)resumed.catch(function(){});}
        return current;
      },
      // Call when the app goes into the background.
      leave:function(){if(current)stale=true;},
      // Only wakes a context that already exists: a tap alone must not switch sound on.
      touch:function(){if(current)this.get();}
    };
  }
  var audio=keeper(function(){
    var AC=global.AudioContext||global.webkitAudioContext;
    return new AC();
  },function(){return Date.now();},function(made){
    ctx=made;tickBuffer=null;
    // A decoding that the old context never finished must not block the new one.
    if(Object.keys(buffers).length!==SAMPLES.length)loading=null;
  });
  function context(){
    if(!(global.AudioContext||global.webkitAudioContext))return null;
    // Safari 16.4+: listening examples also sound while the silent switch is on.
    if(global.navigator&&global.navigator.audioSession)global.navigator.audioSession.type='playback';
    return audio.get();
  }
  if(global.document&&global.document.addEventListener){
    global.document.addEventListener('visibilitychange',function(){if(global.document.hidden)audio.leave();});
    global.addEventListener('pagehide',function(){audio.leave();});
    // Waking has to happen inside a tap; games play their sounds outside of one.
    ['touchend','click','keydown'].forEach(function(type){global.document.addEventListener(type,function(){audio.touch();},true);});
  }
  var ctx=null,playing=[],buffers={},files=null,loading=null,turn=0;
  // The files are fetched when the app starts; they can only be decoded once there is a context.
  function fetchFiles(){
    if(!files){
      files=Promise.all(SAMPLES.map(function(s){return global.fetch('sounds/'+s[0]+'.mp3').then(function(r){if(!r.ok)throw new Error(s[0]);return r.arrayBuffer();});}));
      files.catch(function(){files=null;});
    }
    return files;
  }
  function load(){
    if(!loading){
      loading=fetchFiles().then(function(list){return Promise.all(list.map(function(data,i){
        // The callback form also works in older Safari.
        return new Promise(function(done,fail){ctx.decodeAudioData(data.slice(0),function(buffer){buffers[SAMPLES[i][0]]=buffer;done();},fail);});
      }));});
      loading.catch(function(){loading=null;});
    }
    return loading;
  }
  function stop(){turn++;playing.forEach(function(node){try{node.stop();}catch(e){}});playing=[];}
  function schedule(notes){
    var start=ctx.currentTime+0.08;
    notes.forEach(function(n){
      var gain=ctx.createGain(),t=start+n.at,source,end;
      if(n.click){
        // The accented beat is the same tick, a little higher and louder.
        source=ctx.createBufferSource();source.buffer=clickBuffer();source.playbackRate.value=n.freq/TICK_PITCH;
        gain.gain.setValueAtTime(Math.min(0.9,n.gain*2),t);
        end=t+0.1;
      }else{
        var sample=sampleFor(n.freq),peak=n.gain*LEVEL/sample[2];
        source=ctx.createBufferSource();source.buffer=buffers[sample[0]];source.playbackRate.value=n.freq/sample[1];
        // The recording brings its own attack and decay; only the release is shaped here.
        gain.gain.setValueAtTime(peak,t);
        gain.gain.setValueAtTime(peak,t+n.length);
        gain.gain.exponentialRampToValueAtTime(0.0001,t+n.length+RELEASE);
        end=t+n.length+RELEASE+0.02;
      }
      source.connect(gain);gain.connect(ctx.destination);source.start(t);source.stop(end);
      playing.push(source);
    });
  }
  function play(spec){
    stop();
    if(!context())return 0;
    var notes=plan(spec),mine=turn;
    if(Object.keys(buffers).length===SAMPLES.length)schedule(notes);
    // First tap before the recordings are ready: play as soon as they are, unless something else was asked for.
    else load().then(function(){if(mine===turn)schedule(notes);},function(){});
    return notes.reduce(function(end,n){return Math.max(end,n.at+n.length);},0);
  }
  if(global.document&&global.fetch)fetchFiles();
  var api={context:context,keeper:keeper,tick:tick,GAIN:GAIN,SAMPLES:SAMPLES,sampleFor:sampleFor,frequency:frequency,plan:plan,play:play,stop:stop};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.MusikSound=api;
})(typeof window!=='undefined'?window:this);
