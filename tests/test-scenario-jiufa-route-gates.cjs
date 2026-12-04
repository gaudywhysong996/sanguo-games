const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jiufa-route-gates-'));
try{
  fs.cpSync(path.join(__dirname,'../src'),path.join(dir,'src'),{recursive:true});
  const file=path.join(dir,'src/technologies.js');let source=fs.readFileSync(file,'utf8');
  const original="conditionText:'239年6月自动触发',trigger:{type:'scenarioCalendar',year:239,month:6,once:true}";
  const modified="conditionText:'239年6月自动触发',trigger:{type:'scenarioCalendar',year:239,month:6,once:true,chosenOption:{owner:'shu',tech:'jf_shu_route_choice',option:'alternate'}}";
  assert.equal(source.split(original).length,2);fs.writeFileSync(file,source.replace(original,modified));
  const E=require(path.join(dir,'src/engine.js'));
  for(const option of [null,'normal','alternate']){
    const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:37});s.time=5200;E.tick(s,0);
    if(option)assert(E.chooseEventOption(s,'shu','jf_shu_route_choice',option).ok);
    s.time=5600;E.tick(s,0);
    assert.equal(s.research.shu.completed.includes('jf_jiangwan_illness'),option==='alternate');
    if(option!=='alternate'){
      const bad=JSON.parse(JSON.stringify(s));bad.research.shu.completed.push('jf_jiangwan_illness');bad.research.shu.eventAt.jf_jiangwan_illness=5600;
      assert.throws(()=>E.validate(bad),/科技前置缺失/);
    }else E.validate(JSON.parse(JSON.stringify(s)));
  }
  console.log('PASS 路线二功业门控与存档校验');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
