/* GamePush-only bridge. No Yandex globals, save imports or payment receipts. */
(function () {
  'use strict';
  const KEY = 'pairUpProgress';
  const empty = () => ({version:2,scores:{},skipped:[],paid_skipped:[],last_played:{updated_at:0,path:''},current_run:{updated_at:0,state:{}}});
  let gp, owner, state, callback, pauseCallback, notice, dirty=false, saving=false, timer, blocked=false, started=false;
  const refocusCanvas = () => document.getElementById('canvas')?.focus();
  function sameAccount() {
    if (!blocked && gp.player.id === owner) return true;
    block();
    return false;
  }
  function block() {
    blocked=true;
    clearTimeout(timer);
    if(!notice) {
      notice=document.createElement('div');
      notice.setAttribute('role','alert');
      notice.style.cssText='position:fixed;inset:25%;z-index:20000;background:#092c32;color:white;padding:24px;font:20px sans-serif';
      notice.textContent=window.pairUpLanguage==='ru'?'Профиль изменился. Перезагрузите игру.':'Your profile changed. Please reload the game.';
      const reload=document.createElement('button');
      reload.textContent=window.pairUpLanguage==='ru'?'Перезагрузить':'Reload';
      reload.onclick=()=>window.location.reload();
      notice.appendChild(reload);document.body.appendChild(notice);
    }
    pauseCallback?.(JSON.stringify({event:'pause'}));
  }
  function schedule(delay=4000) {
    if (timer || blocked) return;
    timer=setTimeout(() => { timer=null; void flush(); }, delay);
  }
  async function flush() {
    if (!dirty || saving || !sameAccount()) return;
    saving=true; dirty=false;
    try {
      if (await gp.player.sync() === false) throw Error('sync_failed');
    } catch (e) { dirty=true; console.warn('[Pair Up] GamePush save deferred',e); }
    finally { saving=false; if(dirty) schedule(15000); }
  }
  window.PairUpPlatform = {
    setPauseResumeCallback(fn) { pauseCallback=fn; if(blocked || gp?.isPaused) fn(JSON.stringify({event:'pause'})); },
    loadingReady() { if(!started) { gp.gameStart(); started=true; } },
    gameplayStart() { if(sameAccount()) gp.gameplayStart(); },
    gameplayStop() { gp.gameplayStop(); }, refocusCanvas
  };
  let adActive=false;
  window.PairUpAds = {
    async show(fn) {
      if(adActive || !gp || !sameAccount()) { fn('unavailable'); return; }
      const purchase=JSON.parse(window.PairUpPurchases.snapshot());
      if(!purchase.ready || purchase.owned.includes('disable_ads') || !gp.ads.isFullscreenAvailable) { fn('disabled'); return; }
      adActive=true;
      let result='error';
      try { result=await gp.ads.showFullscreen() ? 'closed':'not_shown'; }
      catch(e) { console.warn('[Pair Up] GamePush ad unavailable',e); }
      finally { adActive=false; refocusCanvas(); fn(result); }
    }
  };
  let resolveReady,rejectReady;
  window.pairUpPlatformReady=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
  const initTimer=setTimeout(()=>rejectReady(Error('GamePush did not respond. Please reload the game.')),20000);
  window.pairUpPlatformReady.catch(()=>{});
  window.onGPInit=async function(value) {
    try {
      gp=value;
      await gp.player.ready;
      owner=gp.player.id;
      if(!owner) throw Error('GamePush player unavailable');
      if(!gp.player.getField(KEY)) throw Error('GamePush progress field is missing');
      const raw=gp.player.get(KEY);
      state=raw ? (typeof raw==='string' ? JSON.parse(raw):raw) : empty();
      if(!state || typeof state!=='object' || Array.isArray(state)) throw Error('Invalid GamePush save');
      window.pairUpLanguage=gp.language || 'en';
      document.documentElement.lang=window.pairUpLanguage;
      let soundCallback;
      const soundState=()=>JSON.stringify({
        musicMuted:!!(gp.sounds.isMuted || gp.sounds.isMusicMuted),
        sfxMuted:!!(gp.sounds.isMuted || gp.sounds.isSFXMuted)
      });
      const publishSound=()=>soundCallback?.(soundState());
      window.PairUpSound={
        subscribe(fn){soundCallback=fn;publishSound();},
        setMusicEnabled(enabled){
          if(enabled) gp.sounds.unmuteMusic(); else gp.sounds.muteMusic();
          publishSound();
        },
        setSFXEnabled(enabled){
          if(enabled) gp.sounds.unmuteSFX(); else gp.sounds.muteSFX();
          publishSound();
        }
      };
      for(const event of ['mute','unmute','mute:music','unmute:music','mute:sfx','unmute:sfx'])
        gp.sounds.on(event,publishSound);
      gp.on('pause',()=>pauseCallback?.(JSON.stringify({event:'pause'})));
      gp.on('resume',()=>{ if(sameAccount()) pauseCallback?.(JSON.stringify({event:'resume'})); });
      gp.player.on('login',()=>{sameAccount();});
      gp.player.on('logout',()=>{sameAccount();});
      gp.on('event:connect',block);
      gp.player.on('sync',success=>{
        if(!success || !sameAccount()) return;
        const raw=gp.player.get(KEY);
        try {
          const next=typeof raw==='string'?JSON.parse(raw):raw;
          if(next && typeof next==='object' && !Array.isArray(next) && JSON.stringify(next)!==JSON.stringify(state)) {
            state=next;callback?.(JSON.stringify(state));
          }
        } catch(e) {console.warn('[Pair Up] Invalid synchronized save',e);block();}
      });
      window.PairUpSave={
        subscribe(fn) {callback=fn;}, owner(){return String(owner);},
        load(_legacy) {return JSON.stringify(state);},
        save(json) {
          if(!sameAccount()) return;
          const next=JSON.parse(json);
          if(!next || typeof next!=='object' || Array.isArray(next)) return;
          gp.player.set(KEY,JSON.stringify(next));
          state=next; dirty=true; schedule();
        }
      };
      try {await window.PairUpPurchases.init(gp, sameAccount);}
      catch(e) {console.warn('[Pair Up] GamePush purchases unavailable',e);}
      window.addEventListener('online',()=>schedule());
      window.addEventListener('pagehide',()=>{void flush();});
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden') void flush();});
      resolveReady();
    } catch(e) { rejectReady(e); }
    finally {clearTimeout(initTimer);}
  };
  document.addEventListener('contextmenu',event=>event.preventDefault());
})();
