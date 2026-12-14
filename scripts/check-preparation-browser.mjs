import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import {createWorkspace,createEmptyProject,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {defaultFinishes} from '../src/components/vision/projectWorkflow.js';
import {floorSurfaces} from '../src/components/vision/surfaceCommands.js';
import {wallFinishFaces} from '../src/components/vision/wallFinishFaces.js';
const workspace=createEmptyProject(createWorkspace(),{name:'Preparation browser QA',width:6,depth:4,height:3});
const project=workspace.projects[workspace.activePlanId];
const plan={...project.geometry,floorSurfaces:floorSurfaces(project)};
project.finishes=defaultFinishes();
project.finishes.wallAssignments=plan.walls.slice(0,2).map(w=>{
 const f=wallFinishFaces(plan,w)[0];
 return {...f,faceId:f.id,color:'#ffffff',heightM:3,preparation:{material:'QA plaster',source:'Test only',thicknessMm:10,kgM2At10Mm:8,bagKg:30,wastePct:5,chaseFillLitres:2,fillProduct:{material:'QA fill',source:'Test only',kgPerLitre:1.5,bagKg:5,wastePct:0}}};
});
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
 const page=await browser.newPage(),errors=[];page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5174/vision',{waitUntil:'domcontentloaded'});await page.waitForSelector('.vw-outputs-launch');
 await page.evaluate((k,v)=>localStorage.setItem(k,v),STORAGE_KEY,JSON.stringify(workspace));
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('.vw-outputs-launch');
 await page.$eval('.vw-outputs-launch',e=>e.click());await page.waitForSelector('.po-dialog');
 const text=await page.$eval('.po-dialog',e=>e.textContent);
 assert(text.includes('Сводная закупка подготовки стен'));assert(text.includes('QA plaster'));assert(text.includes('QA fill'));assert(text.includes('2 меш. × 5 кг'));
 assert.deepEqual(errors,[]);
 console.log('PASS browser: saved separate products and grouped purchase displayed without runtime errors');
}finally{await browser.close();}
