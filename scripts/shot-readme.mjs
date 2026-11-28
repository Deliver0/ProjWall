// Regenerate README images from synthetic data; never uses a personal browser profile.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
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
  project('research','课题 A · 论文实验',64,96,384,344,stages),
  project('dataset','课题 B · 数据整理',488,96,384,344,[task('source','确认公开数据来源',1,true),task('quality','清洗与质量检查',2,false,true),task('split','划分训练集与验证集',3),task('doc','整理数据集说明',4)],'本周先把数据质量确认清楚，再开始新一轮训练。'),
  project('writing','论文与组会',64,480,384,280,[task('figure','完善方法示意图',1,false,true),task('reading','读两篇相关论文',2),task('slides','整理本周组会材料',3)]),
  project('week','本周待办',488,480,384,280,[task('backup','备份实验与代码',1,true),task('plan','安排下一轮实验',2,false,true),task('review','周末回顾任务进度',3)]),
],archives:[{id:'archive-demo',kind:'task',archivedAt:now,sourceProjectId:'research',sourceProjectTitle:'课题 A · 论文实验',title:history[0].text,payload:{kind:'task',task:history[0],subtree:history,path:[]},stats:{total:2,done:2,active:0}}],
viewport:{x:24,y:0,zoom:1},settings:{theme:'ink',gridSnap:true,focusMode:false},calendar:{},zOrder:{}};
const locations=[[40,100],[280,100],[520,100],[760,100],[760,300],[520,300],[280,300],[40,480],[280,480]];
const nodes=[...stages,...history].map((t,i)=>({key:`N${i+1}`,taskId:t.id,text:t.text,sub:'',x:locations[i][0],y:locations[i][1],w:200,h:70,kind:'main',done:t.done,active:t.active}));
const layout={version:1,nodes,edges:[...stages.slice(1).map((_,i)=>({id:`e${i}`,from:`N${i+1}`,to:`N${i+2}`,label:''})),{id:'history',from:'N8',to:'N9',label:'历史记录'}],pan:{x:0,y:0},zoom:1,updatedAt:now};
try {
  let ready=false;for(let i=0;i<100;i++){if(failure)throw failure;try{if((await fetch(url)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}
  if(!ready)throw new Error('Preview timeout');
  browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM||undefined,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url);fs.mkdirSync('docs/images',{recursive:true});
  const prepare=async theme=>{
    await page.evaluate(({snapshot,layout,theme})=>{
      localStorage.clear();snapshot.settings.theme=theme;
      const date=new Date(),key=n=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(n).padStart(2,'0')}`;
      snapshot.calendar={[key(4)]:'整理本月实验计划',[key(12)]:'完成数据质量检查',[key(19)]:'汇报阶段实验结果',[key(25)]:'组会：讨论消融实验',[key(28)]:'整理图表与下周安排'};
      localStorage.setItem('projwall.board.v1',JSON.stringify(snapshot));
      localStorage.setItem('projwall.flow.storage.v1.research',JSON.stringify(layout));
      localStorage.setItem('projwall.timer.v1',JSON.stringify({visible:false,x:980,y:160,w:304,h:408,durationMs:1500000,remainMs:1080000,endAt:null}));
    },{snapshot,layout,theme});
    await page.reload();await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
  };
  const shot=async(name,locator)=>{
    await page.mouse.move(1380,920);await page.waitForTimeout(180);
    await (locator??page).screenshot({path:`docs/images/${name}.png`});
  };
  await prepare('ink');await shot('overview');
  await page.keyboard.down('Control');await page.mouse.move(70,75);await page.mouse.down();await page.mouse.move(905,455,{steps:12});
  await shot('multiselect');await page.mouse.up();await page.keyboard.up('Control');
  await prepare('glass');await page.getByRole('button',{name:'聚焦',exact:true}).click();
  await page.locator('.task.is-active .task-focus-toggle').first().click();await shot('focus');
  await prepare('glass');await page.locator('[data-project-id="research"] .flow-open-btn').click();
  await page.waitForSelector('.flow-node');await page.waitForTimeout(250);await shot('flowchart',page.locator('.flow-panel'));
  await prepare('blush');await page.getByRole('button',{name:'日历',exact:true}).click();await shot('calendar',page.locator('.cal-panel'));
  await prepare('soft');await page.getByRole('button',{name:'倒计时',exact:true}).click();await shot('countdown');
  await prepare('ink');await page.getByTitle('归档池',{exact:true}).click();await shot('archive',page.locator('.archive-panel'));
  for(const theme of ['blush','glass','soft']){await prepare(theme);await shot(`theme-${theme}`);}
  if(errors.length)throw new Error(errors.join('\n'));
  console.log('OK: ten anonymous feature/theme images generated from the running app');
}finally{await browser?.close();server.kill();}
