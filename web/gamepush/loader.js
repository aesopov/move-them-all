/* Official SDK CDN fallback loader, with the project's public client key. */
(function () {
  const config=window.pairUpGamePushConfig;
  const suffix=`?projectId=${encodeURIComponent(config.projectId)}&publicToken=${encodeURIComponent(config.publicToken)}&callback=onGPInit`;
  const sources=['https://gs.eponesh.com/sdk/game-score.js','https://s3.gamepush.com/files/gs/sdk/game-score.js','https://s3-eu.gamepush.com/sdk/game-score.js','https://gamepush.com/sdk/game-score.js'];
  let loading=false;
  const attempted=new Set(), available=[];
  function next() {for(const url of available) if(!attempted.has(url)) return load(url);}
  function load(url) {
    if(loading || attempted.has(url)) return;
    loading=true; attempted.add(url);
    const script=document.createElement('script');script.async=true;script.src=url+suffix;
    script.onerror=()=>{loading=false;next();};
    document.head.appendChild(script);
  }
  for(const url of sources) fetch(url,{method:'HEAD'}).then(response=>{
    if(response.ok) {available.push(url);if(!loading) next();}
  }).catch(()=>{});
  // Some hosts block HEAD while permitting the script itself.
  setTimeout(()=>{if(!loading){for(const url of sources) if(!available.includes(url)) available.push(url);next();}},5000);
})();
