import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const errors=[];
try{
 for(const width of [1280,390,320]){
   const page=await browser.newPage({viewport:{width,height:width>500?880:844},isMobile:width<500,hasTouch:width<500});
   await page.context().setOffline(true);page.setDefaultTimeout(7500);
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('console',m=>{if(/Content Security Policy/i.test(m.text()))errors.push(m.text().slice(0,200))});
   for(const name of ['index','evidenze','lab']){
     await page.goto(pathToFileURL(name+'.html').href);
     if(name!=='lab')assert(await page.locator('a[href="./lab.html"]').count()>0);
     const sw=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
     console.log(name,width,sw);if(name==='lab')assert(sw[1]<=sw[0]+1);
     if(process.env.SHOTS&&name==='lab')await page.screenshot({path:process.env.SHOTS+'/'+name+width+'.png'});
   }
   const total=await page.locator('#metrics tr').allInnerTexts();
   assert(total.length===7&&total[0].includes('72,35%')&&total.at(-1).includes('69,42%'));
   await page.click('[data-light="ridotta"]');assert.match(await page.innerText('#metrics'),/69,01%/);
   await page.click('#sample');assert.equal(await page.locator('#boxes rect').count(),2);
   await page.click('#gt');assert.equal(await page.locator('#boxes rect').count(),1);
   await page.click('#close');await page.selectOption('#filter','all');assert.match(await page.innerText('#count'),/1\.?120/);
   for(const f of ['lost','fp']){
     await page.selectOption('#filter',f);
     await page.locator('#grid button').first().click();assert.match(await page.innerText('#info'),/Porte/);
     await page.click('#after');await page.click('#close');
   }
   await page.click('#reset');await page.selectOption('#page',{value:'209'});assert.match(await page.innerText('#count'),/6271–6300/);
   await page.locator('#grid button').last().click();assert(await page.locator('#after').isDisabled());await page.click('#close');
   await page.fill('#search','D1812_CSV09_000');assert.equal(await page.locator('.tile').count(),1);
   await page.close();
 }
 assert.deepEqual(errors,[]);console.log('Foto LAB OK');
}finally{await browser.close()}
