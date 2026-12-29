'use strict';
// Same pure verifier in the companion page and this optional Alma skill.
// Reads only a caller-provided preview and a canonical three-column CSV.
const OrderReview = (() => {
  const day = 86400000;
  const assert = (ok, why) => { if (!ok) throw new Error(why); };
  function iso(s) {
    assert(typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s), '需要 YYYY-MM-DD 日期');
    const t = Date.parse(s + 'T00:00:00Z');
    assert(Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === s, '日期无效');
    return t;
  }
  function load(csv, end) {
    const last=iso(end);
    assert(typeof csv==='string' && csv.length<8*1024*1024, '数据为空或过大');
    const lines=csv.replace(/^\uFEFF/,'').replace(/\r?\n$/,'').split(/\r?\n/);
    assert(lines.shift()==='order_id,created_on,status', '需要三列 order_id,created_on,status');
    assert(lines.length>0 && lines.length<=100000,'请提供 1 至 100000 行订单明细');
    const seen = new Set(), weeks = [0,1].map(()=>({orders:0,settled:0,pending:0}));
    const detail=[];
    for(const [i,r] of lines.entries()) {
      const cols=r.split(','),[id,dt,s]=cols;
      assert(cols.length===3 && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id), '行 '+(i+2)+' 的编号或列数无效');
      assert(!seen.has(id), '存在重复的订单编号');
      seen.add(id);
      assert(['settled','pending'].includes(s), '订单状态超出已支持的两类');
      const age=(last-iso(dt))/day;
      assert(age>=0 && age<14, '存在两周统计范围之外的行');
      const ix=age<7?1:0;
      weeks[ix].orders++;weeks[ix][s]++;detail.push({id,dt,s,ix});
    }
    assert(weeks.every(w=>w.orders>0),'至少一周缺少订单，请先确认数据完整性');
    return {weeks,detail};
  }
  // Never execute content or infer a metric from the handbook or the draft claim.
  // These are two narrow positive allowlists. Unrecognized preferences require confirmation.
  function policy(preview, topic='增长周报') {
    assert(typeof topic==='string' && /^[\p{Script=Han}0-9a-zA-Z]{2,24}$/u.test(topic),'请核对报告名');
    assert(preview && Array.isArray(preview.sources) && Number.isFinite(Date.parse(preview.checkedAt)), '预览记录无效');
    const rows=preview.sources;
    if(preview.reason!=='ready')return {state:'skip'};
    if(!['indexed','markdown','chat'].includes(preview.scope))return {state:'skip'};
    const current=rows.filter(x=>x.kind==='plan' && x.origin==='chat' && x.label==='today' && typeof x.text==='string' && x.text.includes(topic));
    if(current.length!==1 || rows.filter(x=>x.kind==='plan').length!==1)return {state:'skip'};
    const p=current[0], at=Date.parse(preview.checkedAt);
    if(!Number.isFinite(Date.parse(p.at)) || Date.parse(p.at)>at || at-Date.parse(p.at)>day || /取消|已提交|不再|别再|不必|不要|不用/.test(p.text))return {state:'skip'};
    const ask={state:'confirm',question:'这次周报按下单量，还是按已结算订单？'};
    if(/口径|不看|改用|改为|改按|这次|待付款|只算|只看|结算|下单量|[?？]/.test(p.text))return ask;
    const prefs=rows.filter(x=>x.kind==='preference');
    if(prefs.length!==1 || preview.scope==='chat')return ask;
    const x=prefs[0];
    if(x.origin!=='memory' || typeof x.text!=='string' || !x.text.startsWith(topic))return ask;
    const when=Date.parse(x.at);
    if(!Number.isFinite(when) || when>at || at-when>30*day)return ask;
    const txt=x.text.slice(topic.length).replace(/[ 。，、,：:！!]/g,'');
    const settled=/^(?:里|中)?(?:我(?:更喜欢|习惯|偏好)看(?:实际成交|结算量))?(?:以后|今后)?只(?:算|计入|看|统计)已结算(?:的)?(?:订单)?待付款(?:的)?(?:别算|不算|不计入)$/.test(txt);
    const orders=/^(?:里|中)?(?:我(?:更喜欢|习惯|偏好)看下单量)(?:(?:全部|所有)订单都算)?待付款(?:的)?也(?:算|计入)$/.test(txt);
    if(settled===orders)return ask;
    return {state:'ready',metric:settled?'settled':'orders',source:x.at};
  }
  function difference(a,b){
    assert([a,b].every(n=>Number.isSafeInteger(n) && n>=0 && n<=100000),'订单量无效');
    if(!a)return {percentage:null,display:'无基数',words:'上周基数为零，无法计算环比'};
    // Exact half-up rounding to two decimal places. No floating-point tie drift.
    const v=Math.floor((Math.abs(b-a)*20000+a)/(2*a))/100;
    if(a===b)return {percentage:0,display:'0%',words:'与上周持平'};
    const suffix=v===0?'<0.01%':v+'%';
    return {percentage:b>a?v:-v,display:(b>a?'+':'−')+suffix,words:'环比'+(b>a?'增长':'下降')+(v===0?'不足0.01%':suffix)};
  }
  function check(preview,csv,end,topic) {
    const result=policy(preview,topic);
    if(result.state!=='ready')return result;
    const expected = new Date(Date.parse(preview.checkedAt)+8*3600000-day).toISOString().slice(0,10);
    assert(end===expected, '取数截止日应为这次问候在上海时间的前一天');
    const {weeks}=load(csv,end);
    const metric=result.metric, [a,b]=weeks.map(w=>w[metric]);
    if(!a)return {state:'confirm',question:'上周基数为零，先确认是否只写本周笔数。'};
    const delta=difference(a,b);
    const label=metric==='settled'?'已结算订单':'下单量';
    return {...result,label,before:a,after:b,delta,pending:weeks[1].pending,
      draft:'本周'+label+b+'笔，上周'+a+'笔，'+delta.words+'。'};
  }
  return Object.freeze({check, policy, load, difference});
})();
if(typeof module!=='undefined' && module.exports) {
  module.exports=OrderReview;
  if(require.main===module){
    const fs=require('node:fs');
    try{
      const [previewPath,orderPath,end,topic]=process.argv.slice(2);
      if(!previewPath || !orderPath || !end || process.argv.length>6)throw new Error('node check.cjs preview.json orders.csv YYYY-MM-DD [报告名称]');
      const read=(p,limit)=>{
        if(p!=='-'){
          const stat=fs.statSync(p);
          if(!stat.isFile()||stat.size>limit)throw new Error('只读取大小受限的普通文件');
        }
        return fs.readFileSync(p==='-'?0:p,'utf8');
      };
      if(orderPath==='-')throw new Error('明细需要本地文件');
      const preview=JSON.parse(read(previewPath,65536));
      const pick=OrderReview.policy(preview,topic);
      const result=pick.state==='ready'?OrderReview.check(preview,read(orderPath,8*1024*1024),end,topic):pick;
      console.log(JSON.stringify(result,null,2));
    } catch(err) {
      console.error('未生成建议。'+(err.code || (err instanceof SyntaxError?'预览 JSON 无效':err.message)));
      process.exitCode=2;
    }
  }
}
