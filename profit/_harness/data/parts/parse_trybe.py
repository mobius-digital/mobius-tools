import json,sys
dec=json.JSONDecoder()
def arr(s,key):
    i=s.find('"%s":['%key)
    if i<0: return [],True,None
    i+=len(key)+4; out=[]; 
    while True:
        while s[i] in ' ,\n': i+=1
        if s[i]==']': return out,False,i
        try: o,j=dec.raw_decode(s,i)
        except Exception: return out,True,i
        out.append(o); i=j
res={}
for f,name in zip(sys.argv[1::2],sys.argv[2::2]):
    s=open(f,encoding='utf-8').read()
    q,qcut,_=arr(s,'queue'); l,lcut,_=arr(s,'live')
    acct=None
    a=s.find('"account":')
    if a>=0: acct,_=dec.raw_decode(s,a+10)
    states={}
    for x in q: states[x.get('state')]=states.get(x.get('state'),0)+1
    top=sorted(l,key=lambda r:(-(r.get('orders') or 0),-(r.get('spend') or 0)))[:5]
    res[name]={'queue_parsed':len(q),'queue_cut':qcut,'queue_states':states,'live_parsed':len(l),'live_cut':lcut,'account':acct,
      'top5':[{'creator':r['creator'],'product':r.get('product'),'sales':r.get('orders'),'revenue':r.get('revenue'),'spend':r.get('spend'),'cpa':r.get('cpa'),'on':r.get('on'),'campaign':r.get('campaign')} for r in top]}
json.dump(res,open(sys.argv[0].replace('parse_trybe.py','trybe_live_raw.json'),'w',encoding='utf-8'),indent=1)
for k,v in res.items(): print(k,v['queue_parsed'],v['queue_cut'],v['queue_states'],v['live_parsed'],v['live_cut'],[ (t['creator'],t['sales'],t['spend']) for t in v['top5']])
