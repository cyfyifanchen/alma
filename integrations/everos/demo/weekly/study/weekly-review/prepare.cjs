'use strict';
// Prepare two arithmetically verified lines and no recommendation.
// With no remembered preference both lines are still valid.
const {load,difference}=require('./check.cjs');
function options(csv,end){
    const {weeks:[a,b]}=load(csv,end);
    const rows={};
    for(const [key,label] of [['orders','下单量'],['settled','已结算订单']]){
       if(a[key]===0) throw new Error('基数为零，请先确认口径');
       rows[key]='本周'+label+b[key]+'笔，上周'+a[key]+'笔，'+difference(a[key],b[key]).words+'。';
    }
    return rows;
}
module.exports=options;
if(require.main===module){
    const fs=require('node:fs');
    try{
        const path=process.argv[2], stat=fs.statSync(path);
        if(!stat.isFile()||stat.size>8388608)throw new Error();
        console.log(JSON.stringify(options(fs.readFileSync(path,'utf8'),process.argv[3]),null,2));
    }catch{console.error('没有生成选项，请检查订单表、日期和两周基数。');process.exitCode=2}
}
