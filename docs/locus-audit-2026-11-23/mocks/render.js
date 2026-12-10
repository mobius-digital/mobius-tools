// static preview of a .dc.html: fills {{holes}} from renderVals(), expands simple sc-for, keeps sc-if content
const fs=require('fs'),path=require('path');const [,,src,out]=process.argv;let h=fs.readFileSync(src,'utf8');
const m=h.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);let vals={};
if(m){class DCLogic{constructor(){this.props={};this.state={}}setState(){}}
 try{const C=new Function('DCLogic',m[1]+';return Component')(DCLogic);const c=new C();if(c.state==null)c.state={};vals=c.renderVals()||{}}catch(e){console.error('renderVals error',e.message)}}
const get=(o,p)=>p.trim().split('.').reduce((a,k)=>a==null?a:a[k],o);
const fill=(s,scope)=>s.replace(/\{\{([^}]+)\}\}/g,(x,p)=>{const v=get(scope,p);return v==null||typeof v==='function'?'':String(v)});
function expand(s,scope){let re=/<sc-for list="\{\{([^}]+)\}\}" as="(\w+)"[^>]*>/;let mm;
 while((mm=re.exec(s))){let start=mm.index,i=start+mm[0].length,depth=1;const o=/<sc-for\b|<\/sc-for>/g;o.lastIndex=i;let t;while((t=o.exec(s))){depth+=t[0]==='</sc-for>'?-1:1;if(!depth)break}
  const inner=s.slice(i,t.index);const list=get(scope,mm[1])||[];const rep=list.map((it,ix)=>expand(inner,Object.assign({},scope,{[mm[2]]:it,$index:ix}))).join('');s=s.slice(0,start)+rep+s.slice(t.index+9)}
 return fill(s,scope)}
h=h.replace(/<script type="text\/x-dc"[\s\S]*?<\/script>/,'').replace(/<script src="\.\/support\.js"><\/script>/,'');
h=expand(h,vals).replace(/<\/?sc-if[^>]*>/g,'').replace(/<\/?x-dc>/g,'').replace(/<\/?helmet>/g,'');
fs.writeFileSync(out,h);console.log('ok',out);
