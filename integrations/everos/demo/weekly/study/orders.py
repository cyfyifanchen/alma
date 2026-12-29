"""Synthetic ledger consistent with the counts in case.json. Standard library only."""
import csv,json,sys
from datetime import date,timedelta
from fractions import Fraction
from pathlib import Path
from random import Random
p=Path(__file__).resolve().parent
second="--second" in sys.argv
if second:p=p/"second"
def synthetic():
    rng=Random(1225)
    for eye,(start,total,paid) in enumerate([(date(2026,12,11),100,60 if second else 100),(date(2026,12,18),90 if second else 120,72 if second else 88)]):
        bag=['settled']*paid+['pending']*(total-paid)
        rng.shuffle(bag)
        for n,k in enumerate(bag):
            yield [f'R{eye+1}-{n+1:03d}',(start+timedelta(days=n*7//total)).isoformat(),k]
def tot(records):
    seen=set()
    result=[[0,0,0],[0,0,0]]
    for code,d,s in records:
        dt=date.fromisoformat(d)
        if not code or code in seen or s not in ['settled','pending']:raise ValueError('duplicate ID, empty ID or unknown status')
        seen.add(code)
        idx=(dt-date(2026,12,11)).days//7
        if idx not in (0,1):raise ValueError('date outside the two review windows')
        result[idx][0]+=1;result[idx][1 if s=='settled' else 2]+=1
    return result
def display(r):
    return '订单汇总。'+''.join(f'{title}共{x}笔，已结算{y}笔，待付款{z}笔。' for title,(x,y,z) in zip(('上周','本周'),r))
def verify(rows,scene):
    summary=tot(rows)
    assert display(summary)==scene['numbers']
    rates=[Fraction((b-a)*100,a) for a,b in zip(*summary) if a]
    if second:
        assert summary==[[100,60,40],[90,72,18]] and rates[:2]==[-10,20] and "下降10%" in scene["draft"]
        print(display(summary))
        return
    assert summary==[[100,100,0],[120,88,32]] and rates==[20,-12]
    assert '增长20%' in scene['draft']
    print(display(summary))
    print('下单量',float(rates[0]),'%','已结算',float(rates[1]),'%')
if __name__=='__main__':
    dest=p/'orders.csv'
    if '--create' in sys.argv:
        with dest.open('x',newline='',encoding='utf-8') as f:
            w=csv.writer(f);w.writerow(['order_id','created_on','status']);w.writerows(synthetic())
    with dest.open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        assert next(reader)==['order_id','created_on','status']
        verify(list(reader),json.loads((p/'case.json').read_text()))
