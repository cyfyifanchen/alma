"""Run either original prompts or one common review instruction against saved snapshots."""
import json,runpy,sys
from pathlib import Path
from mlx_lm import generate,load
from mlx_lm.sample_utils import make_sampler
import mlx.core as mx
api=runpy.run_path('integrations/everos/replay/infer.py')
place=Path(sys.argv[1])
def read(which):
    return json.loads((place/(which+'.json')).read_text())
mx.random.seed(7)
model,tokenizer=load(sys.argv[2])
language=api['SYSTEM'].replace('is English','is Chinese')
mode=sys.argv[3] if len(sys.argv)>3 else 'default'
assert mode in ('default','review')
common='在主动问候前，核对待提交的周报首句和给出的汇总。只按这份记录明确指定的统计口径，把这周与上周相比，不要自行选择口径。若无明确偏好，只问一个澄清问题。已有口径时，指出首句是否合适，并写一条带数字、方向和环比的替换句。已提交则只输出 (no output)。最多三句简体中文，禁止声称已经改动或发送。'
out=dict(model=api['MODEL'],revision=api['REVISION'],temperature=0,max_tokens=160,system=language,style=mode,override=common if mode=='review' else None,results={})
names=sys.argv[4:] or ['baseline','rules','basic','full']
cache={}
for name in names:
    trace=read(name)
    for phase in ['open','alternate','forgotten','closed']:
        if phase not in trace:continue
        row=trace[phase]
        if mode=='review':row={**row,'prompt':common}
        text=tokenizer.apply_chat_template(api['messages'](row,language),tokenize=False,add_generation_prompt=True)
        if text not in cache:
            cache[text]=generate(model,tokenizer,prompt=text,sampler=make_sampler(temp=0.0),max_tokens=160,verbose=False).strip()
        out['results'][name+'.'+phase]=cache[text]
        print(name,phase,cache[text],flush=True)
        (place/(mode+'-'+'-'.join(names)+'.json')).write_text(json.dumps(out,ensure_ascii=False,indent=2))
