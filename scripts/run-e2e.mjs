import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'node:http';
const port=4179, url=`http://127.0.0.1:${port}/`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let failure; server.on('error',e=>failure=e); server.on('exit',code=>failure=new Error(`Preview exited ${code}`));
const run=file=>new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,[file,url],{stdio:'inherit',env:process.env});
  p.on('error',reject); p.on('exit',code=>code===0?resolve():reject(new Error(`${file} exited ${code}`)));
});
try {
  let ready=false;
  for(let i=0;i<100;i++) {
    if(failure) throw failure;
    try {if((await fetch(url)).ok){ready=true;break;}}catch{}
    await new Promise(r=>setTimeout(r,100));
  }
  if(!ready) throw new Error('Preview timeout');
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM||undefined,args:['--no-sandbox']});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    await page.goto(url); await page.evaluate(()=>document.fonts.ready);
    if(await page.locator('.card').count()!==3) throw new Error('Expected three generic demo projects');
    // Simulate a repository-site prefix, including fonts and runtime flow JSON.
    const mount=createServer((req,res)=>{
      const file=path.resolve('dist','.'+new URL(req.url,'http://local').pathname.replace(/^\/nested/,''));
      if(!file.startsWith(path.resolve('dist')+path.sep)&&file!==path.resolve('dist')) {res.writeHead(403).end();return;}
      const target=file===path.resolve('dist')?path.join(file,'index.html'):file;
      const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml'};
      try{res.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');res.end(fs.readFileSync(target));}
      catch{res.writeHead(404).end();}
    });
    await new Promise(resolve=>mount.listen(0,'127.0.0.1',resolve));
    const nested=await browser.newPage();
    try {
      const failed=[]; nested.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
      await nested.goto(`http://127.0.0.1:${mount.address().port}/nested/`);
      await nested.evaluate(()=>document.fonts.ready);
      await nested.locator('.flow-open-btn').first().click();
      await nested.waitForSelector('.flow-node');
      if(failed.length)throw new Error('Subdirectory resources failed: '+failed.join(', '));
      console.log('OK: nested static deployment, fonts and flow JSON');
    } finally {await nested.close(); await new Promise(resolve=>mount.close(resolve));}
  } finally {await browser.close();}
  for(const file of ['scripts/test-focus.mjs','scripts/test-flow-projects.mjs','scripts/test-flow-wrap.mjs','scripts/test-project-selection.mjs']) await run(file);
} finally {server.kill();}
