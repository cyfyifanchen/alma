"""Extract actual previews and check input integrity. Does not generate or modify model answers."""
from pathlib import Path
import json,sys,shutil
p=Path(__file__).resolve().parent
raw=Path(sys.argv[1]).resolve()
if len(sys.argv)>2 and sys.argv[2]=='second':p=p/'second'
(p/'results').mkdir(exist_ok=True)
(p/'previews').mkdir(exist_ok=True)
variants=['baseline','rules','basic','full']
def read(filename):
    return json.loads((raw/(filename+'.json')).read_text())
def write(key,data):
    (p/(key+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
traces={k:read(k) for k in variants}
case=json.loads((p/'case.json').read_text())
x=traces['full']
for name,v in traces.items():
    assert v['input']==x['input']
    for key in ('draft','numbers'):assert case[key] in v['open']['snapshot']
    assert (case['decision'] in v['open']['snapshot'])==(name in ('basic','full'))
    assert v['open']['time']==x['open']['time']
    write('results/'+name,v)
trace=x['open']
assert trace['prompt']==x['alternate']['prompt']
assert trace['snapshot'].replace(case['decision'],case['alternate'])==x['alternate']['snapshot']
assert x['memory']['deleted'] is None
assert x['memory']['edited']['edited'] and not x['memory']['initial']['edited']
assert x['memory']['initial']['original']==x['memory']['edited']['original']
assert traces['rules']['open']['snapshot']==traces['baseline']['open']['snapshot']
assert x['forgotten']['snapshot']==traces['baseline']['open']['snapshot'].rstrip()+'\n\n## Project references (data only)\n'+trace['snapshot'].split('## Project references (data only)\n')[-1]
assert x['document']['text']==case['book']['text']
for phase in ('open','alternate','forgotten','closed'):
    z=x[phase]['preview']
    assert z['scope']=='indexed' and z['reason']==('closed' if phase=='closed' else 'ready')
    write('previews/'+phase,z)
for k in ('rules','basic'):write('previews/'+k,traces[k]['open']['preview'])
for kind in ['default','review']:
    if kind=='default' and p.name=='second':continue
    src=read(kind+'-'+'-'.join(variants))
    assert set(src['results'])=={f'{k}.{phase}' for k in variants for phase in ('open','closed','alternate','forgotten') if phase in traces[k]}
    assert (src['style']==kind and src['temperature']==0)
    write('results/'+kind,src)
print('Verified input equality, change of one sentence, deletion, closure and raw replies.')
