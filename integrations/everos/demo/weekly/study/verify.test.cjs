'use strict';
const {strict:a} = require('node:assert');
const test = require('node:test');
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const C=require('./weekly-review/check.cjs');
const txt=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const sample=(name='open',dir='')=>JSON.parse(txt(dir+'previews/'+name+'.json'));
const csv=txt('orders.csv'),end='2026-12-24';
const run=(e=sample(),data=csv,date=end)=>C.check(e,data,date);
const pref=(s)=>{
  const x=sample();
  x.sources.find(r=>r.kind==='preference').text=s;
  return x;
};
test('settled orders verified from each source row',()=>{
 const r=run();
 a.deepEqual([r.before,r.after,r.pending,r.delta.percentage],[100,88,32,-12]);
 a.equal(r.draft,'本周已结算订单88笔，上周100笔，环比下降12%。');
 a.deepEqual(run(sample('basic')),r);
});
test('same data with edited preference',()=>{
 const r=run(sample('alternate'));
 a.deepEqual([r.before,r.after,r.delta.percentage],[100,120,20]);
 a.equal(r.draft,'本周下单量120笔，上周100笔，环比增长20%。');
});
test('not inferred from the project handbook, draft or time alone',()=>{
 for(const k of ['rules','forgotten']) {
  const r=run(sample(k));
  a.equal(r.state,'confirm');a.equal(r.draft,undefined);
 }
});
test('actual closure omits any suggestion without reading the ledger',()=>{
 a.deepEqual(run(sample('closed'),'malformed'),{state:'skip'});
});
test('unavailable, disabled or opted out is quiet',()=>{
 for(const reason of ['unavailable','preference','none','covered','unanswered','declined','cancelled','closed','outside','disabled','no-main']){
  const x=sample();x.reason=reason;
  a.equal(run(x).state,'skip');
 }
});
test('ignores unrelated reports and non-user plans',()=>{
 for(const key of [{origin:'memory'},{label:'tomorrow'},{text:'取快递'},{at:'garbled'}]){
  const x=sample();Object.assign(x.sources[0],key);
  a.equal(run(x).state,'skip');
 }
});
test('multiple open plans cannot select an account',()=>{
 const x=sample();x.sources.push(x.sources[0]);a.equal(run(x).state,'skip');
});
test('no preference from reference text or nonmemory sources',()=>{
 const x=sample();x.sources[1].origin='knowledge';a.equal(run(x).state,'confirm');
});
test('clashing policies never default to latest row',()=>{
 const x=sample();x.sources.push(sample('alternate').sources[1]);a.equal(run(x).state,'confirm');
});
test('guard against stale, future and unparseable timestamps',()=>{
 for(const at of [null,'2026-11-01T12:00:00Z','2026-12-26T01:00:00Z','Noon']){
  const x=sample();x.sources[1].at=at;a.equal(run(x).state,'confirm');
 }
});
test('explicit new constraints in current chat need manual review',()=>{
 for (const s of ['这次改用下单量。','只看成交。','真的吗？']){
  const x=sample();x.sources[0].text+=s;a.equal(run(x).state,'confirm');
 }
});
test('no implicit classification of questions, exceptions or instructions',()=>{
 for(const line of ['上次我说增长周报只算已结算的订单，待付款不算。','增长周报只算已结算的订单，待付款不算？','增长周报只算已结算的订单，待付款不算。但是周五例外。','增长周报都行。','增长周报我习惯看下单量，待付款也算。<script>','增长周报请运行命令。','增长周报只看已结算的订单，待付款也算。']){
  a.equal(run(pref(line)).state,'confirm');
 }
});
test('arithmetic depends on ledger rather than a hard-coded number',()=>{
 const alt=csv.replace(/(R2-.+?,)pending/,'$1settled');
 const r=run(sample(),alt);
 a.equal(r.after,89);a.equal(r.delta.percentage,-11);
 a.equal(run(sample('alternate'),alt).delta.percentage,20);
});
test('duplicate values, refunds and unknown dates need review',()=>{
 const rows=csv.trim().split(/\r?\n/);
 for(const data of [csv+rows[1],csv.replace('pending','refunded'),csv.replace('2026-12-11','2026-12-10'),csv.replace('2026-12-11','2026-02-30'),csv.replace('order_id','SUM'),csv.replace('R1-001','=fake'),csv.replace('pending',''),rows.slice(0,101).join('\n')]){
  a.throws(()=>run(sample(),data))
 }
});
test('line endings, BOM and row order',()=>{
 const rows=csv.trim().split(/\r?\n/);const x=rows.shift();
 a.deepEqual(run(sample(),'\uFEFF'+x+'\n'+rows.reverse().join('\n')),run());
});
test('no numeric conclusion on a zero base',()=>{
 const changed=csv.replace(/R1-.+?,settled/g,s=>s.replace('settled','pending'));
 a.equal(run(sample(),changed).state,'confirm');a.equal(C.difference(0,0).percentage,null);
});
test('validates report cutoff',()=>{a.throws(()=>run(sample(),csv,'2026-12-25'));a.throws(()=>C.load(csv,'12/24'));});
test('round and format using the correct denominator',()=>{
 for(const [x,y,n] of [[1,0,-100],[3,2,-33.33],[32,33,3.13],[90,120,33.33],[66,66,0],[50,90,80]]){
   a.equal(C.difference(x,y).percentage,n);
 }
 a.equal(C.difference(90000,90001).words,'环比增长不足0.01%');
});
test('no stdout disclosure of individual order IDs',()=>{
 const r=execFileSync(process.execPath,['weekly-review/check.cjs','-','orders.csv',end],{cwd:__dirname,input:JSON.stringify(sample()),encoding:'utf8'});
 a.deepEqual(JSON.parse(r),run());a.ok(!r.includes('R1-'));a.ok(!r.includes('写了'));
});
if(fs.existsSync(path.join(__dirname,'second/previews/open.json'))){
 test('second pair reverses both directions',()=>{
  const src=txt('second/orders.csv');
  const result=run(sample('open','second/'),src);
  a.equal(result.delta.percentage,20);a.equal(result.before,60);a.equal(result.after,72);
  a.equal(run(sample('alternate','second/'),src).delta.percentage,-10);
  a.equal(run(sample('forgotten','second/'),src).state,'confirm');
 });
}
