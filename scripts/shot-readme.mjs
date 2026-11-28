// Anonymous, reproducible screenshots from the real application.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const port=4189,url=`http://127.0.0.1:${port}/`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let failure,browser;server.on('error',e=>failure=e);server.on('exit',code=>failure=new Error(`Preview exited ${code}`));
const now=Date.now();
const task=(id,text,order,done=false,active=false,parentId=null)=>({id,text,projectId:'research',parentId,order,done,doneAt:done?now:null,active,activeAt:active?now:null,createdAt:now});
const project=(id,title,x,y,w,h,tasks,note='')=>({id,title,x,y,w,h,note,color:null,collapsed:false,z:1,createdAt:now,updatedAt:now,tasks:tasks.map(t=>({...t,projectId:id}))});
const steps=[
 ['review','调研现有工作',20,46],['needs','梳理合作方需求',28,286],
 ['sample','获取一批样例数据',222,454],['compare','对比现有方法与局限',214,90],
 ['access','询问数据获取条件',224,272],['quality','检查数据质量与标注',424,438],
 ['gap','寻找可验证的切入点',414,30],['feasibility','评估数据获取可行性',422,222],
 ['baseline','跑通最小基线',624,398],['position','明确问题与项目定位',626,140],
 ['ablation','设计对照与消融',842,46],['collection','制定数据收集计划',842,254],
 ['roles','安排分工与计算资源',1038,398],
];
const flowTasks=steps.map(([id,text],i)=>task(id,text,i+1,i<5,i===7));
const pairs=[[0,3],[3,6],[6,9],[1,4],[4,7],[2,5],[5,7],[7,9],[5,8],[9,10],[9,11],[8,12],[11,12]];
const layout={version:1,nodes:steps.map(([id,text,x,y],i)=>({key:`N${i+1}`,taskId:id,text,sub:'',x,y,w:144,h:76,kind:'main',done:flowTasks[i].done,active:flowTasks[i].active})),
 edges:pairs.map(([a,b],i)=>({id:`edge-${i}`,from:`N${a+1}`,to:`N${b+1}`,label:''})),pan:{x:0,y:0},zoom:1,updatedAt:now};
const snapshot={schemaVersion:1,projects:[
 project('misc','杂活',16,56,336,328,[
  task('ppt','给导师做 PPT',1),task('outline','整理汇报结构',1,true,false,'ppt'),
  task('redraw','重画技术路线图',2,false,true,'ppt'),task('verify-step','核对图中研究步骤',1,false,false,'redraw'),
  task('grant','给导师写本子',2),task('research-content','补齐研究内容',1,false,false,'grant'),task('foundation','整理研究基础',2,false,false,'grant')]),
 project('response','论文返修',16,408,336,192,[task('comments','拆解审稿意见并补实验',1,true),task('reply','写 Reviewer 2 的回复',2,false,true),task('submit','核对修改标记并提交',3)]),
 project('dataset','合作课题 · 数据收集',376,56,360,248,[task('contact','和合作方约一次需求讨论',1,true),task('fields','列清需要的数据字段',2,false,true),task('example','先获取一小批样例数据',3),task('delivery','确认分批交付与沟通安排',4)]),
 project('research','新课题 · 项目定位',376,328,360,272,[flowTasks[0],flowTasks[1],flowTasks[7],flowTasks[8],flowTasks[9]]),
 project('mentoring','带师弟师妹',760,56,312,248,[task('topic','一起讨论一个可做的小问题',1,true),task('replication','带着跑通最小复现实验',2,false,true),task('feedback','看一次结果，给出下一步建议',3)]),
 project('servers','服务器管理',760,328,312,272,[task('inventory','盘点机器与账号',1,true),task('owners','请使用者确认数据去留',2,false,true),task('backup','备份需要保留的实验',3),task('cleanup','清理确认过的重复文件',4),task('permissions','梳理目录与访问权限',5)]),
],archives:[],viewport:{x:8,y:0,zoom:1.1},settings:{theme:'soft',gridSnap:true,focusMode:false},calendar:{},zOrder:{}};
try{
 let ready=false;for(let i=0;i<100;i++){if(failure)throw failure;try{if((await fetch(url)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}if(!ready)throw new Error('Preview timeout');
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM||undefined,args:['--no-sandbox']});
 // A smaller logical desktop plus pixel scaling keeps 16:9 output while enlarging all UI text.
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1.25});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto(url);fs.mkdirSync('docs/images',{recursive:true});
 const prepare=async(theme='soft',{flow=false}={})=>{
  await page.evaluate(({snapshot,layout,flowTasks,theme,flow})=>{
   localStorage.clear();snapshot.settings.theme=theme;
   if(flow)snapshot.projects.find(p=>p.id==='research').tasks=flowTasks;
   const d=new Date(),key=n=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(n).padStart(2,'0')}`;
   snapshot.calendar={[key(4)]:'合作方讨论数据字段',[key(9)]:'导师 PPT 发第一版',[key(12)]:'和师弟师妹看复现结果',[key(19)]:'讨论课题定位',[key(25)]:'检查 response 材料',[key(28)]:'确认数据与存储计划'};
   localStorage.setItem('projwall.board.v1',JSON.stringify(snapshot));
   localStorage.setItem('projwall.flow.storage.v1.research',JSON.stringify(layout));
  },{snapshot,layout,flowTasks,theme,flow});
  await page.reload();await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
 };
 const shot=async name=>{
  await page.mouse.move(1270,710);await page.waitForTimeout(180);
  if(!name.startsWith('theme-'))assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'soft');
  const png=await page.screenshot({path:`docs/images/${name}.png`});assert.equal(png.readUInt32BE(16),1600);assert.equal(png.readUInt32BE(20),900);
 };
 await prepare();
 const geometry=await page.locator('.card').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};}));
 assert.equal(geometry.length,6);assert.ok(new Set(geometry.map(r=>`${r.w}x${r.h}`)).size>=5);
 assert.ok(geometry.every(r=>r.x>=0&&r.y>=48&&r.right<=1280&&r.bottom<=720));
 const indent=async id=>page.locator(`.task[data-task-id="${id}"]`).evaluate(el=>parseFloat(getComputedStyle(el).paddingLeft));
 assert.ok(await indent('verify-step')>await indent('redraw'));assert.ok(await indent('redraw')>await indent('ppt'));
 await shot('overview');
 const emphasizeFocus=async()=>{
  await page.getByRole('button',{name:'聚焦',exact:true}).click();
  for(const id of ['misc','response','dataset'])await page.locator(`[data-project-id="${id}"] .task.is-active .task-focus-toggle`).first().click();
  const highlighted=await page.locator('.task:has(.task-focus-toggle[aria-pressed="true"])').evaluateAll(els=>els.map(el=>el.dataset.taskId).sort());
  assert.deepEqual(highlighted,['fields','redraw','reply']);
  return highlighted;
 };
 const focusTasks=await emphasizeFocus();await shot('focus');
 await prepare('soft',{flow:true});await page.locator('[data-project-id="research"] .flow-open-btn').click();
 await page.waitForSelector('.flow-node');await page.waitForTimeout(300);assert.equal(await page.locator('.flow-node').count(),13);
 assert.equal(await page.locator('.flow-edge-group').count(),pairs.length);assert.ok(steps.every((a,i)=>steps.every((b,j)=>i===j || Math.abs(a[2]-b[2])>=144 || Math.abs(a[3]-b[3])>=76)));await shot('flowchart');
 await prepare();await page.getByRole('button',{name:'日历',exact:true}).click();await shot('calendar');
 await prepare();
 assert.deepEqual(await emphasizeFocus(),focusTasks);
 // Use the actual toolbar-created timer; never seed custom screenshot geometry.
 await page.getByRole('button',{name:'倒计时',exact:true}).click();
 const timerBox=await page.locator('.cd-card').boundingBox();
 assert.ok(timerBox.height>timerBox.width);
 assert.ok(Math.abs(timerBox.width/timerBox.height-208/280)<0.01);
 assert.ok(timerBox.x>=0 && timerBox.y>=48 && timerBox.x+timerBox.width<=1280 && timerBox.y+timerBox.height<=720);
 // Move the default card into free canvas space without resizing or hiding tasks.
 const header=await page.locator('.cd-header').boundingBox();
 await page.mouse.move(header.x+32,header.y+16);await page.mouse.down();
 await page.mouse.move(header.x+32+(192-928)*1.1,header.y+16+(216-104)*1.1,{steps:12});await page.mouse.up();
 const movedTimer=await page.locator('.cd-card').boundingBox();
 const texts=await page.locator('.task.is-active .task-text').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};}));
 assert.ok(texts.every(r=>r.x+r.width<=movedTimer.x || r.x>=movedTimer.x+movedTimer.width || r.y+r.height<=movedTimer.y || r.y>=movedTimer.y+movedTimer.height),'Timer must not cover focus tasks');
 await page.locator('.cd-main').click();
 assert.equal(await page.locator('.cd-card').evaluate(el=>getComputedStyle(el).visibility),'visible');
 assert.equal(await page.locator('.cd-card').getAttribute('data-phase'),'running');
 await shot('countdown');
 for(const theme of ['soft','ink','blush','glass']){await prepare(theme);await shot(`theme-${theme}`);}
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('OK: 9 large-text desktop images; 6 varied cards; 3 hierarchy levels; same 3 emphasized focus/countdown tasks; default portrait timer; 13-node asymmetric branching graph');
}finally{await browser?.close();server.kill();}
