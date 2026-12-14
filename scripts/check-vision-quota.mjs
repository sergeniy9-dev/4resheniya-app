import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true});
try {
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:5391/vision');
 const result=await page.evaluate(async()=>{
  const {createWorkspace,STORAGE_KEY}=await import('/src/components/vision/workspaceModel.js');
  const {createWorkspacePersistence,PREVIOUS_KEY}=await import('/src/components/vision/projectStorage.js');
  const db=createWorkspacePersistence(), w=createWorkspace();
  const first=await db.save(w);
  const old=localStorage.getItem(STORAGE_KEY);
  for(let size=8*1024*1024;size>0;size=Math.floor(size/2)){
   try{localStorage.setItem('pad'+size,'x'.repeat(size))}catch{}
  }
  const next=structuredClone(w);
  next.projects[w.activePlanId].name='Тест сохранения большой квартиры';
  const last=await db.save(next);
  return [first.backend,last.backend,old===localStorage.getItem(STORAGE_KEY),old===await db.readBackup(PREVIOUS_KEY)];
 });
 assert.deepEqual(result,['localStorage','indexeddb',true,true]);
 await page.reload();
 const name=await page.evaluate(async()=>{
  const {createWorkspacePersistence}=await import('/src/components/vision/projectStorage.js');
  const {workspace:w}=await createWorkspacePersistence().load();
  return w.projects[w.activePlanId].name;
 });
 assert.equal(name,'Тест сохранения большой квартиры');
 console.log('PASS quota, backup and reload');
} finally {await browser.close()}
