"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({acceptDownloads:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:8765/");
  await page.locator("#zip").waitFor();
  await page.waitForFunction(()=>!document.querySelector("#zip").disabled);
  await page.getByText("Наша конфигурация",{exact:true}).locator("..").getByRole("button",{name:"Выбрать"}).click();
  assert.match(await page.locator("#count").innerText(),/4 \/ 12/);
  await page.locator("#file").selectOption("yt-auto.ps1");
  assert.match(await page.locator("#preview").inputValue(),/1280/);
  const event=page.waitForEvent("download");await page.locator("#zip").click();const dl=await event;await dl.saveAs("/tmp/yt-atlas-browser.zip");
  assert.equal(fs.readFileSync("/tmp/yt-atlas-browser.zip").readUInt32LE(0),0x04034b50);
  await page.locator("#lang").selectOption("en");
  await page.getByRole("button",{name:"Commands",exact:true}).click();
  await page.locator("#content select").selectOption("auto");
  await page.locator("#content input").fill("D:\\My Video.mp4");
  assert.equal(await page.locator("#content pre").innerText(),"yt auto 'D:\\My Video.mp4'");
  await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.locator("#lang").selectOption("ru");
  assert.equal(await page.locator("#content h2").innerText(),"Расширенные настройки");
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
