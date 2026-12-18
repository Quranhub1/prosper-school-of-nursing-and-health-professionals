(function(){
"use strict";
try{
  const path=location.pathname||"/";
  const key="prosper-pageview:"+path;
  if(sessionStorage.getItem(key))return;
  sessionStorage.setItem(key,"1");
  fetch("https://prosper-shs-api.kaigwaakram123.workers.dev/api/public/analytics",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({page:path}),keepalive:true}).catch(()=>{});
}catch(error){}
})();