// Regenerate README images from synthetic data; never uses a personal browser profile.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const port=4189, url=`http://127.0.0.1:${port}/`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let failure;server.on('error',e=>failure=e);server.on('exit',code=>failure=new Error(`Preview exited ${code}`));
let browser;
const now=Date.now();
const task=(id,text,order,done=false,active=false)=>({id,text,projectId:'research',parentId:null,order,done,doneAt:done?now:null,active,activeAt:active?now:null,createdAt:now});
const stages=[
  task('question','确定研究问题',1,true),task('data','整理并检查数据',2,true),
  task('baseline','完成基线复现',3,true),task('ablation','设计消融与对照实验',4,false,true),
  task('metrics','汇总结果与关键指标',5),task('paper','整理图表并撰写论文',6),task('talk','准备组会汇报',7),
];
const project=(id,title,x,y,w,h,tasks,note='')=>({id,title,x,y,w,h,note,color:null,collapsed:false,z:1,createdAt:now,updatedAt:now,tasks:tasks.map(t=>({...t,projectId:id}))});
const history=[task('old-baseline','第一版基线评估记录',1,true),task('old-metrics','第一轮实验结果归档',2,true)];
const snapshot={schemaVersion:1,projects:[
  project('slides','杂活 · 导师 PPT',24,80,360,232,[
    task('outline','确认汇报提纲和需要的图',1,true),task('redraw','重画两张技术路线图',2,false,true),
    task('layout','统一版式、字体和页码',3),task('send','发导师看第一版',4)]),
  project('response','论文返修 · Response',24,336,360,344,[
    task('comments','逐条拆解审稿意见',1,true),task('extra','补做审稿人要求的对照',2,true),
    task('reply','写 Reviewer 2 的回复',3,false,true),task('figures','替换正文图表及图注',4),
    task('changes','核对修改标记和引用',5),task('submit','检查返修材料并提交',6)],'进入收尾阶段：每条回复都要对应正文修改。'),
  project('submission','论文投稿 · 收尾',24,704,360,160,[
    task('cover','检查 cover letter 和附件',1,true),task('upload','确认投稿文件版本',2)]),
  project('dataset','合作课题 · 数据收集',408,80,392,344,[
    task('contact','和合作方约一次需求讨论',1,true),task('fields','列清需要的数据字段',2,false,true),
    task('example','请对方先提供一小批样例',3),task('quality','检查样例质量与缺失情况',4),
    task('plan','确认分批交付和沟通安排',5)],'项目刚开始，先把数据范围和可用性聊清楚。'),
  project('research','新方法 · 消融与对照',408,448,392,416,stages,'当前推进：把对照设置想清楚，再开下一轮实验。'),
  project('mentoring','带师弟师妹 · 入门',840,80,336,280,[
    task('topic','一起讨论一个可做的小问题',1,true),task('baseline-demo','带着跑通最小复现实验',2,false,true),
    task('feedback','看一次结果，给出下一步建议',3),task('weekly','约好下次沟通的时间',4)]),
  project('servers','服务器与存储管理',840,384,336,480,[
    task('inventory','盘点各台机器与账号',1,true),task('space','整理磁盘占用情况',2,true),
    task('owners','请使用者确认数据去留',3,false,true),task('backup','备份需要保留的实验结果',4),
    task('cleanup','清理已经确认的重复文件',5),task('permissions','梳理共享目录和访问权限',6),
    task('rules','写一份存储使用说明',7)],'先确认、再备份、最后清理；操作结果记下来。'),
  project('meeting','文献阅读与组会',1216,80,336,360,[
    task('read-a','精读一篇相关工作',1,true),task('read-b','补读它引用的关键方法',2),
    task('method-figure','画清楚方法与证据链',3,false,true),task('notes','整理值得讨论的问题',4),
    task('group-slides','准备组会的三张核心图',5),task('rehearsal','提前过一遍汇报逻辑',6)]),
  project('admin','杂活 · 报销与安排',1216,464,336,248,[
    task('receipts','整理本月票据',1,true),task('reimburse','核对报销材料是否齐全',2,false,true),
    task('equipment','确认下周设备使用时间',3),task('forms','补交需要签字的表格',4)]),
  project('reminders','本周提醒',1216,736,264,128,[task('weekly-review','周末留半小时回顾进度',1)]),
],archives:[{id:'archive-demo',kind:'task',archivedAt:now,sourceProjectId:'research',sourceProjectTitle:'新方法 · 消融与对照',title:history[0].text,payload:{kind:'task',task:history[0],subtree:history,path:[]},stats:{total:2,done:2,active:0}}],
viewport:{x:0,y:0,zoom:1},settings:{theme:'soft',gridSnap:true,focusMode:false},calendar:{},zOrder:{}};
const locations=[[40,100],[280,100],[520,100],[760,100],[760,300],[520,300],[280,300],[40,480],[280,480]];
const nodes=[...stages,...history].map((t,i)=>({key:`N${i+1}`,taskId:t.id,text:t.text,sub:'',x:locations[i][0],y:locations[i][1],w:200,h:70,kind:'main',done:t.done,active:t.active}));
const layout={version:1,nodes,edges:[...stages.slice(1).map((_,i)=>({id:`e${i}`,from:`N${i+1}`,to:`N${i+2}`,label:''})),{id:'history',from:'N8',to:'N9',label:'历史记录'}],pan:{x:0,y:0},zoom:1,updatedAt:now};
try {
  let ready=false;for(let i=0;i<100;i++){if(failure)throw failure;try{if((await fetch(url)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}
  if(!ready)throw new Error('Preview timeout');
  browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM||undefined,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url);fs.mkdirSync('docs/images',{recursive:true});
  const prepare=async(theme='soft',timer=false)=>{
    await page.evaluate(({snapshot,layout,theme,timer})=>{
      localStorage.clear();snapshot.settings.theme=theme;
      if(timer) snapshot.projects=snapshot.projects.filter(p=>p.id!=='meeting');
      const date=new Date(),key=n=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(n).padStart(2,'0')}`;
      snapshot.calendar={[key(4)]:'合作方讨论数据字段',[key(9)]:'导师 PPT 发第一版',[key(12)]:'和师弟师妹看复现结果',[key(19)]:'组会：讨论消融实验',[key(25)]:'检查 response 返修材料',[key(28)]:'整理存储清理确认记录'};
      localStorage.setItem('projwall.board.v1',JSON.stringify(snapshot));
      localStorage.setItem('projwall.flow.storage.v1.research',JSON.stringify(layout));
      localStorage.setItem('projwall.timer.v1',JSON.stringify({visible:timer,x:1216,y:80,w:336,h:360,durationMs:1500000,remainMs:1080000,endAt:null}));
    },{snapshot,layout,theme,timer});
    await page.reload();await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
  };
  const shot=async name=>{
    if(name!=='multiselect')await page.mouse.move(1590,890);
    await page.waitForTimeout(180);
    if(!name.startsWith('theme-'))assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'soft');
    const png=await page.screenshot({path:`docs/images/${name}.png`});
    assert.equal(png.readUInt32BE(16),1600);assert.equal(png.readUInt32BE(20),900);
  };
  await prepare();await shot('overview');
  const geometry=await page.locator('.card').evaluateAll(cards=>cards.map(el=>{const r=el.getBoundingClientRect();return {w:r.width,h:r.height,right:r.right,bottom:r.bottom,x:r.x,y:r.y};}));
  assert.equal(geometry.length,10);assert.ok(new Set(geometry.map(r=>`${r.w}x${r.h}`)).size>=8);
  assert.ok(geometry.every(r=>r.x>=0&&r.y>=48&&r.right<=1600&&r.bottom<=900));
  await page.keyboard.down('Control');await page.mouse.move(12,68);await page.mouse.down();await page.mouse.move(816,324,{steps:12});
  assert.equal(await page.locator('.card.is-selected').count(),2);
  await shot('multiselect');await page.mouse.up();await page.keyboard.up('Control');
  await prepare();await page.getByRole('button',{name:'聚焦',exact:true}).click();
  await page.locator('.task.is-active .task-focus-toggle').first().click();await shot('focus');
  await prepare();await page.locator('[data-project-id="research"] .flow-open-btn').click();
  await page.waitForSelector('.flow-node');await page.waitForTimeout(250);await shot('flowchart');
  await prepare();await page.getByRole('button',{name:'日历',exact:true}).click();await shot('calendar');
  await prepare('soft',true);await shot('countdown');
  for(const theme of ['soft','ink','blush','glass']){await prepare(theme);await shot(`theme-${theme}`);}
  if(errors.length)throw new Error(errors.join('\n'));
  console.log('OK: six porcelain feature images + four themes, 1600x900 each, ten varied anonymous project cards');
}finally{await browser?.close();server.kill();}
