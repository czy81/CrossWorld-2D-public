// 出「商家入驻全流程」的 7 张图。node tools/mock2.js
const path=require('path');const puppeteer=require(path.join(__dirname,'..','..','布展系统','node_modules','puppeteer-core'));const root=path.join(__dirname,'..');
(async()=>{const b=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--allow-file-access-from-files']});const pg=await b.newPage();await pg.setViewport({width:1280,height:720,deviceScaleFactor:1.5});
await pg.goto('file:///'+path.join(root,'tools','mock2.html').split(path.sep).join('/'),{waitUntil:'load'});await new Promise(r=>setTimeout(r,800));
const names={s0:'入驻流程_0_总览',s1:'入驻流程_1_注册',s2:'入驻流程_2_贴链接自动搭好',s3:'入驻流程_3_在展位上改',s4:'入驻流程_4_提交发布和核验',s5:'入驻流程_5_上线后访客看到',s6:'入驻流程_6_名片夹'};
for(const [id,n] of Object.entries(names)) await (await pg.$('#'+id)).screenshot({path:path.join(root,'shots',n+'.jpg'),type:'jpeg',quality:86});console.log('ok');await b.close();process.exit(0);})();
