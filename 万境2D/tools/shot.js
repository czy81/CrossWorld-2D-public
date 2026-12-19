// 自查用：无界面浏览器打开某一景并截图。node tools/shot.js atrium shots/x.jpg [宽 高]
const path=require('path');const puppeteer=require(path.join(__dirname,'..','..','布展系统','node_modules','puppeteer-core'));
(async()=>{const [scene,out,w,h]=process.argv.slice(2);const b=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new'});const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.setViewport({width:+w||1440,height:+h||810});await pg.goto('http://localhost:4400/?skip&scene='+scene,{waitUntil:'networkidle0'});await pg.waitForFunction('window.__game && window.__game.me',{timeout:20000});
await new Promise(r=>setTimeout(r,+process.env.W||4300));await pg.screenshot({path:path.join(__dirname,'..',out),type:'jpeg',quality:85});console.log('ok',JSON.stringify(errs));await b.close();})();
