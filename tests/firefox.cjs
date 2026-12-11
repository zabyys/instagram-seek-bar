/* Real temporary Firefox WebExtension install; local fixtures only. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { Builder, By, Key } = require('selenium-webdriver');
const firefox = require('selenium-webdriver/firefox');
const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'quiet-seek-fixture-'));
const capture = path.join(__dirname, 'captures');
fs.mkdirSync(capture, { recursive:true });
const time = (d,id) => d.executeScript('return document.getElementById(arguments[0]).currentTime',id);
const pos = (d,id) => d.executeScript(`
  const r = document.getElementById(arguments[0]).getBoundingClientRect();
  return {x:Math.floor(r.left+r.width/2),y:Math.floor(r.bottom-15)};
`, id);
const basics = async (d,url,id='first') => {
  await d.get(url);
  await d.wait(() => d.executeScript('return document.getElementById(arguments[0])?.seekable.length > 0',id),7000);
  await d.wait(() => d.executeScript('return !!document.querySelector("quiet-seek-overlay")'),7000);
};
const clickAt = (d, p) => d.actions().move(p).press().release().perform();
const screenshot = async (d,n) => fs.writeFileSync(path.join(capture,n+'.png'),Buffer.from(await d.takeScreenshot(),'base64'));
const server = http.createServer((req,res) => {
  const name = new URL(req.url,'http://127.0.0.1').pathname;
  if(name==='/fixture.webm'){
    const data=fs.readFileSync(path.join(__dirname,'fixture.webm'));
    const request=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
    res.setHeader('Accept-Ranges','bytes');
    res.setHeader('Content-Type','video/webm');
    if(request){
      const start=+request[1],end=Math.min(data.length-1,request[2]?+request[2]:data.length-1);
      res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${data.length}`,'Content-Length':end-start+1});
      return res.end(data.subarray(start,end+1));
    }
    res.setHeader('Content-Length',data.length);
    return res.end(data);
  }
  if(name==='/icon.png'){
    res.setHeader('Content-Type','image/png');
    return res.end(fs.readFileSync(path.join(root,'extension/icons/32.png')));
  }
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(fs.readFileSync(path.join(__dirname,'fixture.html')));
});
(async()=>{
  let d;
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    const src=path.join(root,'extension');
    const manifest=JSON.parse(fs.readFileSync(path.join(src,'manifest.json')));
    // Only the match pattern changes so the exact shipped JS can run on fixtures.
    manifest.content_scripts[0].matches=['http://127.0.0.1/*'];
    fs.cpSync(src,tmp,{recursive:true});
    fs.writeFileSync(path.join(tmp,'manifest.json'),JSON.stringify(manifest));
    const options=new firefox.Options().addArguments('-headless');
    if(process.env.FIREFOX_BIN) options.setBinary(process.env.FIREFOX_BIN);
    const service=new firefox.ServiceBuilder(process.env.GECKODRIVER || 'geckodriver');
    const builder=new Builder().forBrowser('firefox').setFirefoxOptions(options);
    d=await (process.env.GECKO_URL ? builder.usingServer(process.env.GECKO_URL) : builder.setFirefoxService(service)).build();
    console.log('Firefox', (await d.getCapabilities()).get('browserVersion'));
    execFileSync('zip',['-qr',path.join(tmp,'fixture.xpi'),'manifest.json','seek.js','icons'],{cwd:tmp});
    await d.installAddon(path.join(tmp,'fixture.xpi'),true);
    await d.manage().window().setRect({width:1100,height:850});
    await basics(d,origin+'/p/post/');
    let p=await pos(d,'first');
    await clickAt(d,p);
    await d.wait(async()=>Math.abs(await time(d,'first')-12)<.6,5000);
    await d.sleep(190);
    await screenshot(d,'01-post-hover');
    await d.actions().sendKeys(Key.ARROW_RIGHT).perform();
    await d.wait(async()=>Math.abs(await time(d,'first')-17)<.7,5000);
    await d.actions().sendKeys(Key.HOME).perform();
    await d.wait(async()=>await time(d,'first')<.1,5000);
    console.log('PASS post click, keyboard advance, Home');
    await basics(d,origin+'/reel/example/');
    p=await pos(d,'first');
    await d.actions().move(p).press().move({x:p.x+86,y:p.y,duration:200}).release().perform();
    await d.wait(async()=>await time(d,'first')>16,5000);
    await d.actions().move({x:900,y:160}).perform();
    await new Promise(resolve=>setTimeout(resolve,250));
    await screenshot(d,'02-reel-rest');
    console.log('PASS Reel drag');
    await basics(d,origin+'/p/carousel/');
    await d.findElement(By.id('next')).click();
    await d.wait(()=>d.executeScript("return Math.abs(document.querySelector('#second').getBoundingClientRect().left-document.querySelector('.clip').getBoundingClientRect().left)<2 && document.querySelector('#second').seekable.length>0"),5000);
    await clickAt(d,await pos(d,'second'));
    await d.wait(async()=>Math.abs(await time(d,'second')-12)<.6,5000);
    assert.ok(await time(d,'first')<.1);
    await d.sleep(190);
    await screenshot(d,'03-carousel-hover');
    console.log('PASS carousel targets only visible clip');
    await d.executeScript("document.querySelector('#more').click()");
    await d.wait(()=>d.executeScript("return document.querySelector('#new')?.seekable.length>0"),5000);
    let newpos=await pos(d,'new');
    if(newpos.y>720){
      await d.executeScript("window.scrollBy(0,250)");
      newpos=await pos(d,'new');
    }
    await clickAt(d,newpos);
    await d.wait(async()=>Math.abs(await time(d,'new')-12)<.6,5000);
    console.log('PASS dynamic replacement');
    await basics(d,origin+'/direct/inbox/');
    await clickAt(d,await pos(d,'first'));
    assert.ok(await time(d,'first')<.1);
    console.log('PASS no seeking on Direct route');
    await d.get('about:blank');
    assert.equal(await d.executeScript('return !!document.querySelector("quiet-seek-overlay")'),false);
    console.log('PASS no injection off allowed origin');
  }finally{
    if(d) await d.quit();
    server.close();
    fs.rmSync(tmp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1});
