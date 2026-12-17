'use strict';
var CACHE_NAME='musiclearn-v7';
var ASSETS=['./','./index.html','./styles.css?v=ml-7','./learn.css?v=ml-7','./content.js?v=ml-7','./notes.js?v=ml-7','./sound.js?v=ml-7','./sounds/C4.mp3','./sounds/Ds4.mp3','./sounds/Fs4.mp3','./sounds/A4.mp3','./sounds/C5.mp3','./views.js?v=ml-7','./art.js?v=ml-7','./arcade/chicken-shooter.js?v=ml-7','./arcade/frog-punch.js?v=ml-7','./arcade/kiosk.js?v=ml-7','./arcade/kiosk-art.js?v=ml-7','./kiosk.html','./trainer.js?v=ml-7','./arcade/runtime.js?v=ml-7','./app.js?v=ml-7','./sync.js?v=ml-7','./arcade/records.js?v=ml-7','./arcade/arcade.css?v=ml-7','./arcade/arcade-extra.js?v=ml-7','./manifest.json','./icon-192.png?v=ml-7','./icon-512.png?v=ml-7','./icons.svg?v=ml-7','./app-icon.svg?v=ml-7','./flappy.html','./tower.html','./gravity.html','./brick.html','./snake.html','./snow.html','./runner.html','./doodle.html','./tiles.html','./maze.html','./asteroid.html','./golf.html','./grab.html','./pinball.html','./merge.html','./harbor.html','./frog.html','./chicken.html'];
function refreshAppAssets(){
  // Load every required file before changing the offline copy. Failed/offline
  // attempts leave the previous cache and all local profile data intact.
  var controller=typeof AbortController==='function'?new AbortController():null,timer=controller?setTimeout(function(){controller.abort();},20000):null;
  return Promise.all(ASSETS.map(function(asset){var url=new URL(asset,self.registration.scope).href;return fetch(url,{cache:'reload',signal:controller?controller.signal:undefined}).then(async function(response){if(!response.ok)throw new Error('App-Datei fehlt.');var body=await response.arrayBuffer();return {url:url,response:new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers})};});})).then(function(files){return caches.open(CACHE_NAME).then(function(cache){return Promise.all(files.map(function(file){return cache.put(file.url,file.response);}));});}).finally(function(){if(timer)clearTimeout(timer);});
}
self.addEventListener('install',function(e){e.waitUntil(refreshAppAssets().then(function(){return self.skipWaiting();}));});
self.addEventListener('message',function(e){
  if(!e.data)return;
  if(e.data.type==='SKIP_WAITING'){e.waitUntil(self.skipWaiting());return;}
  if(e.data.type!=='REFRESH_APP'||!e.ports||!e.ports[0])return;
  var port=e.ports[0];e.waitUntil(refreshAppAssets().then(function(){port.postMessage({ok:true});},function(){port.postMessage({ok:false});}));
});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(keys){return Promise.all(keys.filter(function(k){return k.indexOf('musiclearn-')===0 && k!==CACHE_NAME;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var url=new URL(e.request.url);
  if(url.origin!==self.location.origin)return;
  // Only application files go into Cache Storage; profiles stay in localStorage.
  var known=ASSETS.some(function(asset){return new URL(asset,self.registration.scope).pathname===url.pathname;});
  if(!known)return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(function(response){if(response.ok){var copy=response.clone();caches.open(CACHE_NAME).then(function(c){return c.put(e.request,copy);});}return response;}).catch(function(){return caches.match(e.request).then(function(hit){if(hit)return hit;if(e.request.mode==='navigate')return caches.match('./index.html');return Response.error();});}));
});
