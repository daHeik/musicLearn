'use strict';
// arcade/runtime.js keeps the game internals in a closure. For tests only, this
// publishes them as globals of the test sandbox, so assertions can
// reach them as they did when the games were part of app.js.
var fs = require('fs');
var path = require('path');

module.exports = function(){
  var source = fs.readFileSync(path.join(__dirname, '..', 'arcade', 'runtime.js'), 'utf8');
  var names = new Set();
  source.split('\n').forEach(function(line){
    var fn = line.match(/^  function (\w+)\(/);
    if (fn) names.add(fn[1]);
    if (/^  var /.test(line)) Array.from(line.matchAll(/(?:^  var |,\s*)(\w+)/g)).forEach(function(m){ names.add(m[1]); });
  });
  var hook = 'var __hooked=globalThis.__arcadeHooked||(globalThis.__arcadeHooked={});' +
    JSON.stringify(Array.from(names)) + '.forEach(function(__n){try{eval(__n);}catch(e){return;}' +
    'if(__n in globalThis&&!__hooked[__n])return;__hooked[__n]=true;' +
    'Object.defineProperty(globalThis,__n,{configurable:true,get:function(){return eval(__n);},set:function(__v){eval(__n+"=__v");}});});';
  if (source.indexOf('/*TEST-HOOK*/') < 0) throw new Error('runtime.js lost its test hook marker');
  return source.replace('/*TEST-HOOK*/', function(){ return hook; });
};
