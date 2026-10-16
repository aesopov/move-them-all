const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
async function setup({owned=[],available=true,fail=false,lost=false,switchAccount=false}={}) {
  let account=1,calls=0,release;
  const gp={player:{on(){}},payments:{on(){},async fetchProducts(){},isAvailable:available,
    products:['unlock_world_01','unlock_all_levels','disable_ads','skips_5'].map(tag=>({tag,name:tag,description:'Description',price:99,currency:'RUB',currencySymbol:'₽'})),
    purchases:owned.map(tag=>({tag})),has(tag){return this.purchases.some(p=>p.tag===tag);},
    async purchase({tag}){calls++;await new Promise(r=>release=r);if(switchAccount)account=2;if(fail)throw Error('cancel');this.purchases.push({tag});if(lost)throw Error('lost response');}
  }};
  const env={window:{},console};vm.createContext(env);
  vm.runInContext(fs.readFileSync('web/gamepush/purchases.js','utf8'),env);
  const api=env.window.PairUpPurchases;
  await api.init(gp,()=>account===1);
  return {api,gp,view:()=>JSON.parse(api.snapshot()),calls:()=>calls,release:()=>release(),change:()=>account=2};
}
(async()=>{
 const a=await setup({owned:['disable_ads']});assert.deepEqual(a.view().owned,['disable_ads']);
 assert(!a.view().catalog.some(p=>p.id==='skips_5'));assert.equal((await a.api.buy('skips_5')).ok,false);
 const buy=a.api.buy('unlock_world_01');assert.equal(a.view().paying,true);
 assert.equal((await a.api.buy('unlock_world_01')).ok,false);a.release();assert.equal((await buy).ok,true);assert.equal(a.calls(),1);
 assert.equal((await a.api.buy('unlock_world_01')).error,'owned');
 const cancel=await setup({fail:true});let p=cancel.api.buy('disable_ads');cancel.release();assert.equal((await p).ok,false);assert.deepEqual(cancel.view().owned,[]);
 const lost=await setup({lost:true});p=lost.api.buy('disable_ads');lost.release();assert.equal((await p).ok,true);
 const switched=await setup({switchAccount:true});p=switched.api.buy('disable_ads');switched.release();assert.equal((await p).error,'account_changed');assert.deepEqual(switched.view().owned,[]);
 const unavailable=await setup({available:false,owned:['disable_ads']});assert.deepEqual(unavailable.view().owned,['disable_ads']);assert.equal((await unavailable.api.buy('unlock_world_01')).ok,false);
 const all=await setup({owned:['unlock_all_levels']});assert.equal((await all.api.buy('unlock_world_01')).error,'owned');p=all.api.buy('disable_ads');all.release();assert.equal((await p).ok,true);
 const zero=await setup();zero.gp.payments.products.forEach(p=>p.price=0);await zero.api.refresh();assert.deepEqual(zero.view().catalog,[]);assert.equal((await zero.api.buy('disable_ads')).ok,false);
 assert.equal(all.api.canReset(),false);
 console.log('GamePush purchase tests passed: restore, cancellation, lost response, double click, account switch, unavailable platform, product exclusions.');
})().catch(e=>{console.error(e);process.exitCode=1;});
