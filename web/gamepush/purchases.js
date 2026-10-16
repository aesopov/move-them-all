/* Permanent products remain owned in GamePush. Consumable skips are deliberately
 * excluded until atomic credit fulfillment and spending have been verified. */
(function () {
  'use strict';
  const known=id=>id==='disable_ads'||id==='unlock_all_levels'||/^unlock_world_(0[1-9]|1[01])$/.test(id);
  let gp, sameAccount, subscriber, busy=false, paying=false, modal=false, error='', ready=false, owned=[],catalog=[];
  const listeners=new Set();
  const snapshot=()=>({ready,busy,paying,modal,error,owned:[...owned],catalog,paid_skips:0,paid_skipped:[]});
  function publish() {subscriber?.(JSON.stringify(snapshot())); for(const fn of listeners) fn();}
  function read() {
    if(!sameAccount()) {ready=false;owned=[];catalog=[];error='account_changed';throw Error(error);}
    owned=gp.payments.purchases.filter(p=>known(p.tag) && gp.payments.has(p.tag)).map(p=>p.tag);
    catalog=(gp.payments.isAvailable ? gp.payments.products : []).filter(p=>known(p.tag) && Number(p.price)>0 && p.currency).map(p=>({id:p.tag,title:p.name,description:p.description,
      price:`${p.price} ${p.currencySymbol || p.currency || ''}`.trim(),priceValue:p.price,priceCurrencyCode:p.currency}));
    // Ownership is still restored on platforms where new payments are unavailable.
    ready=true;
  }
  const api=window.PairUpPurchases={
    async init(value, check) {
      gp=value;sameAccount=check;
      // Includes delayed receipt recovery after a checkout response was lost.
      gp.payments.on('purchase',()=>{if(!busy) void api.refresh();});
      gp.player.on('sync',()=>{if(!busy) void api.refresh();});
      await gp.payments.fetchProducts();
      return api.refresh();
    },
    subscribe(fn){subscriber=fn;publish();}, listen(fn){listeners.add(fn);},snapshot(){return JSON.stringify(snapshot());},
    setModal(value){modal=!!value;publish();},canReset(){return false;},
    async refresh() {
      if(!gp || busy) return {ok:false};
      busy=true;error='';publish();
      try {read();return {ok:true};}
      catch(e){ready=false;error=e.message==='account_changed'?'account_changed':'unavailable';return {ok:false,error};}
      finally{busy=false;publish();}
    },
    async buy(id) {
      if(busy || !ready || !known(id) || !gp.payments.isAvailable) return {ok:false,error:'unavailable'};
      busy=true;error='';publish();
      try {
        read();
        if(owned.includes(id) || (id!=='disable_ads'&&owned.includes('unlock_all_levels'))) return {ok:false,error:'owned'};
        if(!catalog.some(p=>p.id===id)) return {ok:false,error:'unavailable'};
        paying=true;publish();
        await gp.payments.purchase({tag:id});
        read();
        return {ok:owned.includes(id)};
      } catch(e) {
        // SDK records are the only authority, including after a lost checkout response.
        try {read();} catch(_) {}
        if(error==='account_changed') return {ok:false,error};
        return owned.includes(id)?{ok:true}:{ok:false,error:'cancelled'};
      } finally {busy=false;paying=false;publish();}
    },
    spend(_path,fn){const result={ok:false};fn?.(JSON.stringify(result));return Promise.resolve(result);},
    reset(fn){fn?.('{"ok":false}');return Promise.resolve({ok:false});}
  };
})();
