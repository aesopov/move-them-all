const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
async function setup({field=true,saveFail=false}={}) {
 let data='{}',syncs=0,starts=0,adCalls=0,callbacks={},events={},timers=new Map(),next=0;
 const soundEvents={};
 const sounds={isMuted:false,isMusicMuted:false,isSFXMuted:false,on(n,fn){soundEvents[n]=fn;},
 muteMusic(){this.isMusicMuted=true;soundEvents['mute:music']();},unmuteMusic(){this.isMusicMuted=false;soundEvents['unmute:music']();},
 muteSFX(){this.isSFXMuted=true;soundEvents['mute:sfx']();},unmuteSFX(){this.isSFXMuted=false;soundEvents['unmute:sfx']();}};
 const gp={sounds,language:'ru',isPaused:false,on(n,fn){events[n]=fn;},gameStart(){starts++;},gameplayStart(){},gameplayStop(){},
 player:{id:1,ready:Promise.resolve(),getField(){return field?{}:null;},get(){return data;},set(k,v){data=v;},on(n,fn){callbacks[n]=fn;},async sync(){syncs++;return !saveFail;}},
 ads:{isFullscreenAvailable:true,async showFullscreen(){adCalls++;throw Error('no fill');}}};
 const document={documentElement:{},getElementById(){return {focus(){}};},addEventListener(){},createElement(){return {setAttribute(){},style:{},appendChild(){}};},body:{appendChild(){}}};
 const win={addEventListener(){},PairUpPurchases:{init:async()=>{},snapshot:()=>JSON.stringify({ready:true,owned:[]})}};
 const env={window:win,document,console:{warn(){}},setTimeout(fn){timers.set(++next,fn);return next;},clearTimeout(id){timers.delete(id);}};
 vm.createContext(env);vm.runInContext(fs.readFileSync('web/gamepush/platform.js','utf8'),env);
 await win.onGPInit(gp);
 return {win,gp,soundEvents,timers,callbacks,events,get:()=>data,syncs:()=>syncs,starts:()=>starts,ads:()=>adCalls};
}
(async()=>{
 const a=await setup();await a.win.pairUpPlatformReady;
 let sound; a.win.PairUpSound.subscribe(json=>sound=JSON.parse(json));
 assert.deepEqual(sound,{musicMuted:false,sfxMuted:false});
 a.win.PairUpSound.setMusicEnabled(false);assert.equal(sound.musicMuted,true);assert.equal(sound.sfxMuted,false);
 a.gp.sounds.isMuted=true;a.soundEvents.mute();assert.equal(sound.sfxMuted,true);
 a.gp.sounds.isMuted=false;a.soundEvents.unmute();assert.equal(sound.musicMuted,true);assert.equal(sound.sfxMuted,false);
 a.win.PairUpSound.setMusicEnabled(true);a.win.PairUpSound.setSFXEnabled(false);
 assert.deepEqual(sound,{musicMuted:false,sfxMuted:true});
 a.win.PairUpSound.setSFXEnabled(true);assert.equal(sound.sfxMuted,false);
 assert.deepEqual(JSON.parse(a.win.PairUpSave.load('{"scores":{"yandex":999}}')),{});
 a.win.PairUpSave.save('{"version":2,"scores":{"level":100}}');assert.equal(JSON.parse(a.get()).scores.level,100);
 for(const fn of a.timers.values()){a.timers.clear();await fn();}await Promise.resolve();assert.equal(a.syncs(),1);
 a.win.PairUpPlatform.loadingReady();a.win.PairUpPlatform.loadingReady();assert.equal(a.starts(),1);
 let adResult;await a.win.PairUpAds.show(r=>adResult=r);assert.equal(adResult,'error');assert.equal(a.ads(),1);
 let pause; a.win.PairUpPlatform.setPauseResumeCallback(json=>pause=JSON.parse(json).event);
 a.gp.player.id=2;a.win.PairUpSave.save('{"scores":{"other":1}}');assert.equal(pause,'pause');assert.equal(JSON.parse(a.get()).scores.level,100);
 const b=await setup({field:false});await assert.rejects(b.win.pairUpPlatformReady,/field is missing/);assert.equal(b.win.PairUpSave,undefined);
 const c=await setup({saveFail:true});await c.win.pairUpPlatformReady;c.win.PairUpSave.save('{"scores":{}}');
 const fn=[...c.timers.values()][0];c.timers.clear();await fn();await Promise.resolve();await Promise.resolve();assert(c.timers.size>0,'failed save should retry');
 console.log('GamePush platform tests passed: startup gate, no legacy import, save retry, account isolation, readiness and no-fill callback.');
})().catch(e=>{console.error(e);process.exitCode=1;});
