const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js');
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:9});
const effects=(owner,id)=>E.technologyEffects(s,owner,T.find(id));
near(effects('shu','jf_shu_laomin').grain,-.25);near(effects('shu','jf_shu_mindlow').supportRecovery,-.5);near(effects('wei','jf_wei_beijiang').rearProduction,-.3);
s.time=800;E.tick(s,0);E.tick(s,0);
// 本用例单独验证北疆的刀与收拾旧山河；杨仪失势和大将军开府也改善同一组科技，须从对照中隔离。
s.research.shu.completed=s.research.shu.completed.filter(id=>!['jf_yangyi','jf_dajiangjun'].includes(id));
delete s.research.shu.eventAt.jf_yangyi;delete s.research.shu.eventAt.jf_dajiangjun;
assert(s.research.shu.completed.includes('jf_guobing'));assert(s.research.wei.completed.includes('jf_wei_hanlong'));assert(s.research.shu.completed.includes('jf_shu_hanlong'));
s.research.shu.completed.push('jf_shu_shoushi');
near(effects('shu','jf_shu_laomin').grain,-.15);near(effects('shu','jf_shu_laomin').supportRecovery,-.1);near(effects('shu','jf_shu_laomin').money,-.3);
near(effects('shu','jf_shu_mindlow').supportRecovery,-.3);near(effects('wei','jf_wei_beijiang').rearProduction,-.15);
near(E.technologyBonus(s,'shu','grain'),-.4);near(E.technologyBonus(s,'shu','supportRecovery'),-.4);near(E.technologyBonus(s,'wei','rearProduction'),-.15);
const saved=E.validate(copy(s)),again=E.validate(copy(saved));
near(E.technologyEffects(again,'shu',T.find('jf_shu_laomin')).grain,-.15);near(E.technologyEffects(again,'shu',T.find('jf_shu_mindlow')).supportRecovery,-.3);near(E.technologyEffects(again,'wei',T.find('jf_wei_beijiang')).rearProduction,-.15);
near(E.technologyBonus(again,'shu','grain'),-.4);near(E.technologyBonus(again,'shu','supportRecovery'),-.4);near(E.technologyBonus(again,'wei','rearProduction'),-.15);
const missing=copy(again);missing.research.wei.completed=missing.research.wei.completed.filter(id=>id!=='jf_wei_beijiang');near(E.technologyBonus(missing,'wei','rearProduction'),0);
console.log('PASS 九伐改善目标、原有效果、汇总与重复读档');
