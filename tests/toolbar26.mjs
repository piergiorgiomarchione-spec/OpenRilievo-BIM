import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 for(const view of [{width:1280,height:800},{width:390,height:844}]){
  const p=await browser.newPage({viewport:view,isMobile:view.width<600,hasTouch:view.width<600});
  try{
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   // Reproduce slow IndexedDB opening independently of CPU load. Delay only
   // the success callback; upgrade transactions must still run normally.
   await p.addInitScript(()=>{
    const open=IDBFactory.prototype.open;
    const desc=Object.getOwnPropertyDescriptor(IDBRequest.prototype,'onsuccess');
    IDBFactory.prototype.open=function(...args){
      const request=open.apply(this,args);
      Object.defineProperty(request,'onsuccess',{
        configurable:true,get(){return desc.get.call(request);},
        set(fn){desc.set.call(request,typeof fn==='function'?event=>setTimeout(()=>fn.call(request,event),1400):fn);}
      });
      return request;
    };
   });
   await p.goto(pathToFileURL('app.html').href);
   await p.waitForTimeout(700);
   assert.equal(await p.locator('#prCoach').isVisible(),false,'Tutorial must wait for boot/launcher selection');
   await p.waitForSelector('#modeLauncher.open');
   await p.click('#orDemo0');await p.click('#openDemo');
   await p.waitForSelector('#prCoach:visible');
   assert.equal(await p.locator('#prRing:visible').count(),1);
   await p.click('#prSkip');
   assert.equal(await p.locator('#prCoach').isVisible(),false);
   assert.deepEqual(errors,[]);
   console.log(view.width,'delayed boot and first-use guide OK');
  } finally {await p.close()}
 }
}finally{await browser.close()}
