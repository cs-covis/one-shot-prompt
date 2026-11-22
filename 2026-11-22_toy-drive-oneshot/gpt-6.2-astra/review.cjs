const fs=require('fs'), os=require('os'), path=require('path'), cp=require('child_process'),{pathToFileURL}=require('url');
const tmp=os.tmpdir(), url=pathToFileURL(path.resolve('index.html')).href;
const exe=path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe');
const delay=t=>new Promise(r=>setTimeout(r,t));
const port=process.argv[2]==='mobile'?18744:18743, profile=path.join(tmp,'nh-preview-'+Date.now());
const proc=cp.spawn(exe,['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port='+port,'--user-data-dir='+profile,'--window-size=1280,800','about:blank'],{windowsHide:true});
proc.stderr.on('data',s=>{if(String(s).includes('DevTools listening'))console.log('Browser ready')});
const desktop=process.argv[2]!=='mobile',snapOnly=process.argv.includes('snap');
(async()=>{for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:'+port+'/json/version')).ok)break}catch{}await delay(250)}
 const list=await(await fetch('http://127.0.0.1:'+port+'/json')).json(),ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>ws.onopen=r);let seq=0;const queue=new Map(),errors=[];ws.onmessage=event=>{let m=JSON.parse(event.data);if(m.id){let [ok,no]=queue.get(m.id);queue.delete(m.id);m.error?no(m.error):ok(m.result)}else if(m.method==='Runtime.exceptionThrown'||(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')||(m.method==='Log.entryAdded'&&m.params.entry.level==='error')){errors.push(m.params);console.log('ERROR',JSON.stringify(m.params).slice(0,1800))}};
 const call=(method,params={})=>new Promise((ok,no)=>{queue.set(++seq,[ok,no]);ws.send(JSON.stringify({id:seq,method,params}))});
 const ev=async s=>{let r=await call('Runtime.evaluate',{expression:s,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 const waitFor=async(s,n=300)=>{for(let i=0;i<n;i++){if(await ev(s))return;await delay(100)}throw Error('timeout '+s)};
 const pic=async(name)=>{let r=await call('Page.captureScreenshot',{format:'jpeg',quality:86});fs.writeFileSync(path.join(tmp,'nh-'+name+'.jpg'),Buffer.from(r.data,'base64'));console.log('captured',name)};
 await call('Runtime.enable');await call('Log.enable');await call('Page.enable');if(!desktop)await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 await call('Emulation.setDeviceMetricsOverride',desktop?{width:1280,height:800,deviceScaleFactor:1,mobile:false}:{width:360,height:640,deviceScaleFactor:3,mobile:true});
 if(process.argv.includes('fallback'))await call('Page.addScriptToEvaluateOnNewDocument',{source:'HTMLCanvasElement.prototype.requestPointerLock=undefined'});
 await call('Page.navigate',{url});await waitFor('typeof frameNo!=="undefined"&&frameNo>=3');await ev('document.fonts.ready.then(()=>true)');await pic(desktop?'title':'mobile-title');
 if(snapOnly){ws.close();return}
 const mouse=(type,x,y,rest={})=>call('Input.dispatchMouseEvent',{type,x,y,...rest});
 const key=(type,key,code)=>call('Input.dispatchKeyEvent',{type,key,code});
 const tap=async(id)=>{const r=await ev("(()=>{const r=document.getElementById('"+id+"').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");if(desktop){await mouse('mousePressed',...r,{button:'left',clickCount:1});await mouse('mouseReleased',...r,{button:'left',clickCount:1})}else{await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r[0],y:r[1]}]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}};
 if(desktop){await key('keyDown','Enter','Enter');await key('keyUp','Enter','Enter')}else await tap('start');
 await waitFor("state==='play'");await waitFor('frameNo>5');
 console.log('HUD',await ev(`[...document.querySelectorAll('.topstats,.hudfoot,.tools, .fire,.stick,.jump,.touchReload')].filter(e=>e.offsetWidth).map(e=>{let r=e.getBoundingClientRect();return [e.className,r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight]})`));
 await pic(desktop?'play':'mobile-play');
 if(process.argv.includes('fallback')){
 let before=await ev('[yaw,pitch,player.x,player.y,player.z,ammo]');await mouse('mousePressed',640,400,{button:'left',clickCount:1});await mouse('mouseMoved',692,390,{buttons:1});await mouse('mouseReleased',692,390,{button:'left'});await key('keyDown','w','KeyW');await key('keyDown','Shift','ShiftLeft');await key('keyDown',' ','Space');await delay(430);console.log('Fallback drag, sprint and jump',before,await ev('[yaw,pitch,player.x,player.y,player.z,ammo,speed,!!document.pointerLockElement]'));await key('keyUp','w','KeyW');await key('keyUp','Shift','ShiftLeft');await key('keyUp',' ','Space');console.log('Errors',errors.length);ws.close();return}
 if(!desktop){
 const touch=(type,points)=>call('Input.dispatchTouchEvent',{type,touchPoints:points});
 const before=await ev('[player.x,player.z,yaw,ammo]');
 await touch('touchStart',[{id:1,x:70,y:503},{id:2,x:255,y:240}]);await touch('touchMove',[{id:1,x:70,y:465},{id:2,x:295,y:235}]);await delay(1000);await touch('touchEnd',[]);await tap('fire');console.log('Touch input',before,await ev('[player.x,player.z,yaw,ammo]'));
 console.log('Fire/ammo separation',await ev("document.getElementById('fire').getBoundingClientRect().bottom < document.querySelector('.ammo').getBoundingClientRect().top"));}
 // Use actual pointer input, with targets read from the scene for repeatability.
 for(let i=0;i<24&&await ev('wave===1&&enemies.length>0');i++){
 let delta=await ev(`(()=>{const visible=enemies.map(e=>e.root.position.clone().sub(camera.position)).filter(d=>coverDistance(camera.position,d.clone().normalize(),d.length()+1)>d.length()-.7);if(!visible.length)return null;const v=visible[0];let a=Math.atan2(-v.x,-v.z)-yaw;return [-Math.atan2(Math.sin(a),Math.cos(a))/.00245,(pitch-Math.atan2(v.y,Math.hypot(v.x,v.z)))/.00245]})()`);
 if(!delta){await delay(500);continue}
 if(desktop){await ev("document.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:"+Math.round(delta[0])+",movementY:"+Math.round(delta[1])+"}))");await delay(140);await mouse('mousePressed',640,400,{button:'left',clickCount:1});await mouse('mouseReleased',640,400,{button:'left',clickCount:1})}
 else{const dx=delta[0]/1.55,dy=delta[1]/1.55,n=Math.ceil(Math.max(1,Math.abs(dx)/74,Math.abs(dy)/95));for(let k=0;k<n;k++){await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:244,y:222}]});await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:244+dx/n,y:222+dy/n}]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}await delay(160);await tap('fire')}await delay(260);
 console.log('shot',await ev('[score,ammo,enemies.length,!!document.pointerLockElement,yaw,pitch]'))}
 await waitFor('wave===2');console.log('wave 2',await ev('[score,wave,enemies.length,hp]'));await pic('wave2');
 if(desktop){await key('keyDown','r','KeyR');await key('keyUp','r','KeyR')}else await tap('touchReload');await waitFor('ammo===30');console.log('reloaded');
 await waitFor("state==='over'",2300);await pic('over');console.log('game over',await ev('[hp,score,wave]'));await tap('retry');await waitFor("state==='play'&&hp===100&&score===0&&wave===1&&ammo===30");console.log('restarted',errors.length,'errors');ws.close();
})().catch(e=>{console.error(String(e));process.exitCode=1}).finally(()=>proc.kill());
