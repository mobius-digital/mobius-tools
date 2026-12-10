import json, sys, os, io, urllib.request
from PIL import Image
D=sys.argv[1]; P=D+'/data/parts'; T=D+'/thumbs'
def get(url, out):
    try:
        req=urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
        b=urllib.request.urlopen(req, timeout=30).read()
        im=Image.open(io.BytesIO(b)); im=im.convert('RGB'); im.thumbnail((720,1280)); im.save(out,'WEBP',quality=80)
        return os.path.basename(out), None
    except Exception as e:
        return None, f'{type(e).__name__}: {e}'[:120]
probs=[]
# 1 creator
cr=json.load(open(P+'/creator.json',encoding='utf-8')); n=0
for act,b in cr.items():
    for w in b['winners']:
        n+=1; f,err=get(w['thumb'], f'{T}/cr_{n}.webp'); w['thumb_file']=f
        if err: probs.append(f'cr_{n} {err}')
# 2 review
raw=json.load(open(P+'/review_raw.json',encoding='utf-8'))
raw=sorted(raw,key=lambda r:r[7],reverse=True)[:20]
review=[]
for i,r in enumerate(raw,1):
    f,err=get(r[5], f'{T}/rv_{i}.webp')
    if err: probs.append(f'rv_{i} {err}')
    review.append({'brand':r[0],'creator':r[1],'product':r[2],'program':r[3],'angle':r[4],'submitted':r[7][:10],'thumb':r[5],'thumb_file':f,'caption':r[6]})
# 3 trybe live
tl=json.load(open(P+'/trybe_live_raw.json',encoding='utf-8'))
waiting={'brand_dartee_golf':12,'brand_party_patch':8,'brand_grunk_dolfer':2,'brand_ice_and_gold':2,'brand_vetripaws':0}
pending={'brand_dartee_golf':9,'brand_party_patch':17,'brand_grunk_dolfer':4,'brand_ice_and_gold':9,'brand_vetripaws':0}
names={'brand_dartee_golf':'Dartee Golf','brand_party_patch':'Party Patch','brand_grunk_dolfer':'Grunk Dolfer','brand_ice_and_gold':'Ice & Gold','brand_vetripaws':'VetriPaws'}
trybe_live={}
for act in waiting:
    t=tl.get(act)
    trybe_live[act]={'name':names[act],
      'live': (f">={t['live_parsed']}" if t and t['live_cut'] else (t['live_parsed'] if t else 0)),
      'live_note': 'approved videos with Meta spend in last 30d; Locus response cut at 60k chars so this is a floor' if t and t['live_cut'] else '',
      'waiting_to_launch':waiting[act],'in_review':pending[act],
      'account_30d': t['account'] if t else None,
      'top5_by_sales':[{'creator':x['creator'],'product':x['product'],'sales':x['sales'],'revenue':x['revenue'],'spend':x['spend'],'campaign':x['campaign']} for x in (t['top5'] if t else []) if x['sales']]}
# 4 calendar + 6 strategists
cal=json.load(open(P+'/calendar_raw.json',encoding='utf-8'))
strat={b['id']:b['team']['strat'] for b in cal['brands']}
team={b['id']:b['team'] for b in cal['brands']}
bn={b['id']:b['name'] for b in cal['brands']}
kmap={'sale':'sale','drop':'drop','other':'other'}
rows=[]
for it in cal['items']:
    rows.append({'act':it['act'],'brand':bn.get(it['act']),'date':max(it['start'],'2026-11-09') if it['end']>='2026-11-09' else it['start'],'start':it['start'],'end':it['end'],'kind':('drop' if it['kind']=='drop' else 'sale' if it['kind']=='sale' else ('giveaway' if 'giveaway' in it['name'].lower() else 'other')),
      'title':it['name'],'offer':it.get('offer',''),'status':it['status'],'owner':strat.get(it['act']),
      'late_steps':[f"{s['label']} ({s['who']}, due {s['due']})" for s in it.get('steps',[]) if s['state']=='late']})
for e in cal['emails']:
    rows.append({'act':e['act'],'brand':bn.get(e['act']),'date':e['date'],'start':e['date'],'end':e['date'],'kind':'email','title':e['name'],'offer':'','status':e['status'],'owner':team.get(e['act'],{}).get('email'),'late_steps':[]})
for act,d,t in cal.get('_cutoffs',[]):
    rows.append({'act':act,'brand':bn.get(act),'date':d,'start':d,'end':d,'kind':'cutoff','title':t,'offer':'','status':'conf','owner':strat.get(act),'late_steps':[]})
rows=sorted(rows,key=lambda r:(r['start'],r['brand'] or ''))[:60]
# 5 tasks
ac=json.load(open(P+'/actions_raw.json',encoding='utf-8'))
tasks=[{'name':a['text'],'owner':a['owner'] or None,'due':a['due'] or None,'brand':bn.get(a['act_id']) if a['act_id'] else None,'area':a['area'],'detail':a.get('detail','')} for a in ac['items']]
tasks+=[{'name':w['title'],'owner':'client (waiting on)','due':w['due'] or None,'brand':bn.get(w['act_id']),'area':'client ask','detail':''} for w in ac['waiting']]
out={'generated':'2026-11-09','source':'Locus (read only)','creator':cr,'review':review,'trybe_live':trybe_live,'calendar':rows,'tasks':tasks[:60],
     'strategists':{bn[k]:v for k,v in strat.items()},'team_by_brand':{bn[k]:v for k,v in team.items()}}
json.dump(out,open(D+'/data/extra.json','w',encoding='utf-8'),indent=1,ensure_ascii=False)
print('creator winners',n,'review',len(review),'calendar',len(rows),'tasks',len(tasks),'strat',len(strat))
print('problems',probs)
