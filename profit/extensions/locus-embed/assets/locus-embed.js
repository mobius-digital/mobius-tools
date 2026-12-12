/* Locus embed: consent first (shopify.dev/docs/api/customer-privacy); _lc_vid, _lc_ft, cart attributes. K = KEEP_KEYS. */
(function(){
var W=window,D=document,S=W.Shopify,done='';
var K=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','lc_src','lc_adid','lc_asid','lc_cid','lc_pl','lc_nw','lc_dev','tw_source','tw_adid','fbclid','gclid','gbraid','wbraid','ttclid','msclkid'];
function get(n){var m=D.cookie.match(new RegExp('(?:^|; )'+n+'=([^;]*)'));return m?decodeURIComponent(m[1]):'';}
function set(n,v,d){D.cookie=n+'='+encodeURIComponent(v)+'; max-age='+d*86400+'; path=/; SameSite=Lax';}
function id(){return W.crypto&&crypto.randomUUID?crypto.randomUUID():Date.now()+Math.random().toString(16).slice(2);}
function run(){
var cp=S&&S.customerPrivacy;
if(!cp||!cp.analyticsProcessingAllowed())return;
var vid=get('_lc_vid'),ls=null;
try{ls=W.localStorage;vid=vid||ls.getItem('_lc_vid')||'';}catch(e){}
vid=vid||id();
set('_lc_vid',vid,365);
try{ls&&ls.setItem('_lc_vid',vid);}catch(e){}
if(!get('_lc_ft')){
var p=new URLSearchParams(location.search),q={},m=cp.marketingAllowed();
for(var i=0;i<K.length;i++){var v=p.get(K[i]);if(v&&(m||K[i].indexOf('utm_')===0))q[K[i]]=v.slice(0,200);}
set('_lc_ft',JSON.stringify({t:Date.now(),q:q}),30);
}
var sid=get('_lc_sid'),key=vid+'|'+sid+'|'+get('cart');
if(key===done)return;
try{if(W.sessionStorage.getItem('_lc_ca')===key){done=key;return;}}catch(e){}
done=key;
var a={_lc_vid:vid};if(sid)a._lc_sid=sid;
fetch((S.routes&&S.routes.root||'/')+'cart/update.js',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({attributes:a})})
.then(function(){done=vid+'|'+sid+'|'+get('cart');try{W.sessionStorage.setItem('_lc_ca',done);}catch(e){}}).catch(function(){done='';});
}
function start(){if(on)return;on=1;run();setTimeout(run,3000);D.addEventListener('visitorConsentCollected',run);}
var on=0;if(S){if(S.customerPrivacy)start();else if(S.loadFeatures)S.loadFeatures([{name:'consent-tracking-api',version:'0.1'}],start);}
})();
