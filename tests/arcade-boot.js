'use strict';
// Boots the real app.js with a minimal DOM stand-in for the game tests.
// No browser and no user data. Game internals are exported through one place.
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var ROOT = path.join(__dirname, '..');
function read(file){ return fs.readFileSync(path.join(ROOT, file), 'utf8'); }

var EXPORTS = 'state:function(){return state;},root:function(){return root;},save:saveState,' +
  'start:startArcadeGame,begin:beginArcadeAttempt,lose:loseArcadeAttempt,engine:extraArcade,drawGame:drawArcadeGame,games:arcadeGames,' +
  'startDino:startRewardGame,startFlappy:startFlappyGame,startTower:startTowerGame,startGravity:startGravityGame,' +
  'classic:function(){return {dino:rewardGame,flappy:flappyGame,tower:towerGame,gravity:gravityGame};},' +
  'duration:gameDurationMs,step:activeGameStep,snowChaser:updateSnowChaser,snowCamera:updateSnowCamera,snowHeight:snowViewHeight';

module.exports = function boot(options){
  options = options || {};
  var html = read('index.html'), elements = {}, storage = options.storage || {}, docEvents = {}, clock = { now:1000 };
  function Element(){
    this.children = []; this.events = {}; this.attributes = {}; this.dataset = {};
    this.style = { setProperty:function(k, v){ this[k] = v; } };
    this.value = ''; this.className = ''; this.hidden = false; this._text = '';
    var classes = new Set();
    this.classList = {
      add:function(v){ classes.add(v); }, remove:function(v){ classes.delete(v); },
      contains:function(v){ return classes.has(v); },
      toggle:function(v, on){ if (on === undefined) on = !classes.has(v); if (on) classes.add(v); else classes.delete(v); }
    };
  }
  var proto = Element.prototype;
  proto.addEventListener = function(n, f){ this.events[n] = f; };
  proto.appendChild = function(c){ this.children.push(c); c.parentNode = this; return c; };
  proto.insertBefore = proto.appendChild;
  proto.setAttribute = function(k, v){ this.attributes[k] = String(v); };
  proto.removeAttribute = function(k){ delete this.attributes[k]; };
  proto.getAttribute = function(k){ return this.attributes[k] || ''; };
  proto.getClientRects = function(){ return [{}]; };
  proto.blur = proto.focus = proto.setSelectionRange = proto.scrollIntoView = proto.setPointerCapture = function(){};
  proto.remove = function(){ var list = this.parentNode && this.parentNode.children, at = list ? list.indexOf(this) : -1; if (at >= 0) list.splice(at, 1); };
  proto.click = function(){ if (this.events.click) this.events.click({ preventDefault:function(){} }); };
  proto.querySelector = function(){ return new Element(); };
  proto.querySelectorAll = function(){ return []; };
  proto.getBoundingClientRect = function(){ return { left:0, top:0, width:480, height:640, bottom:640 }; };
  proto.getContext = function(){
    return new Proxy({
      measureText:function(){ return { width:1 }; },
      createLinearGradient:function(){ return { addColorStop:function(){} }; },
      createRadialGradient:function(){ return { addColorStop:function(){} }; }
    }, { get:function(t, k){ return k in t ? t[k] : function(){}; } });
  };
  Object.defineProperty(proto, 'textContent', {
    get:function(){ return this._text + this.children.map(function(c){ return c.textContent; }).join(''); },
    set:function(v){ this._text = String(v); this.children = []; }
  });
  Object.defineProperty(proto, 'innerHTML', { get:function(){ return ''; }, set:function(){ this.children = []; } });
  Array.from(html.matchAll(/<[a-z][a-z0-9]*\b[^>]*\bid="([^"]+)"[^>]*>/g)).forEach(function(m){
    var node = elements[m[1]] = new Element(); node.id = m[1];
    node.hidden = /\shidden(\s|>|$)/.test(m[0]);
  });
  var context = {
    console:console, Math:Object.create(Math), URL:URL, URLSearchParams:URLSearchParams,
    alert:function(){}, confirm:function(){ return true; }, navigator:{ userAgent:'' },
    location:{ search:'', protocol:'file:', href:'http://localhost/index.html', reload:function(){} },
    localStorage:{
      getItem:function(k){ return Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null; },
      setItem:function(k, v){ storage[k] = String(v); }, removeItem:function(k){ delete storage[k]; }
    },
    window:{ scrollTo:function(){}, addEventListener:function(){} },
    document:{
      documentElement:new Element(), activeElement:null, body:new Element(), hidden:false,
      getElementById:function(id){ return elements[id] || null; },
      querySelector:function(s){
        if (s === '.screen.active') return Object.values(elements).find(function(n){ return /^screen-/.test(n.id) && n.classList.contains('active'); }) || null;
        if (s === '.modal-overlay.active' || s.indexOf('meta') === 0) return null;
        return new Element();
      },
      querySelectorAll:function(){ return []; },
      createElement:function(){ return new Element(); }, createElementNS:function(){ return new Element(); },
      createTextNode:function(v){ var n = new Element(); n.textContent = v; return n; },
      addEventListener:function(n, f){ (docEvents[n] = docEvents[n] || []).push(f); }
    },
    performance:{ now:function(){ return clock.now; } },
    setTimeout:function(){ return 1; }, clearTimeout:function(){},
    requestAnimationFrame:function(){ return 1; }, cancelAnimationFrame:function(){}
  };
  vm.createContext(context);
  // Load the app's own scripts in the order index.html names them.
  var scripts = Array.from(html.matchAll(/<script src="([^"?]+)[^"]*"/g)).map(function(m){ return m[1]; });
  scripts.forEach(function(file){
    var source = file === 'arcade/runtime.js' ? require('./arcade-hook')() : read(file);
    if (file === 'app.js') source = source.replace(/\}\)\(\);\s*$/, 'globalThis.testApi={' + EXPORTS + '};\n})();');
    context.window.window = context.window;
    vm.runInContext(source, context, { filename:file });
    Object.keys(context.window).forEach(function(k){ if (!(k in context)) context[k] = context.window[k]; });
  });
  return { context:context, api:context.testApi, el:elements, storage:storage, clock:clock, docEvents:docEvents };
};
module.exports.read = read;
