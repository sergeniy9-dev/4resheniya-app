import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { wallSceneView } from '../src/components/vision/wallSceneView.js';
import { floorSurfaces } from '../src/components/vision/surfaceCommands.js';
import { wallFinishFaces } from '../src/components/vision/wallFinishFaces.js';
import { createEmptyProject, STORAGE_KEY } from '../src/components/vision/workspaceModel.js';

const browser = await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  await page.evaluateOnNewDocument(()=>{window.__VISION_ISOLATED_QA__=true;});
  await page.setViewport({width:1500,height:950});
  await page.goto((process.env.VISION_TEST_URL || 'http://127.0.0.1:5174')+'/scripts/plan-metadata-qa.html');
  const click = async selector => {
    await page.waitForSelector(selector,{visible:true});
    await page.$eval(selector,el=>el.scrollIntoView({block:'nearest'}));
    await page.click(selector);
  };
  await click('.welcome-primary');
  const saved = () => page.evaluate(()=>window.planSaved());
  const before = await saved();
  const project = before.projects[before.activePlanId];
  const wall = project.geometry.walls.find(item=>item.id==='b86-wet-split');
  const rooms = floorSurfaces(project);
  const faces = wallFinishFaces({...project.geometry,floorSurfaces:rooms},wall);
  assert.ok(faces.length>1);
  const face = faces[0];
  const camera = wallSceneView(wall,face,rooms.find(room=>room.id===face.roomId),project.geometry.height);
  const max = axis => Math.max(0,...project.geometry.walls.flatMap(item=>[item[axis+'1'],item[axis+'2']]));
  const target = [camera.target[0]-max('x')/2,camera.target[1],camera.target[2]-max('z')/2];
  await page.waitForFunction(()=>window.planProbe?.(true).wallPoints.length);
  const overview = await page.evaluate(()=>window.planProbe().camera);
  await page.evaluate(()=>{
    window.wallQaClicks=[];
    for (const kind of ['click','dblclick']) window.addEventListener(kind,event=>{
      window.wallQaClicks.push({kind,detail:event.detail,tag:event.target.tagName,cls:String(event.target.className||'')});
    },true);
  });
  let focused = false;
  for (const point of await page.evaluate(()=>window.planProbe(true).wallPoints)) {
    await page.mouse.click(point.x,point.y);
    await page.mouse.click(point.x,point.y,{clickCount:2});
    focused = await page.waitForFunction(previous=>{
      const probe=window.planProbe();
      return Boolean(document.querySelector('[data-wall-focus]')&&probe.camera.some((v,i)=>Math.abs(v-previous[i])>.35));
    },{timeout:1300},overview).then(()=>true,()=>false);
    if(focused)break;
    if(await page.$('.vw-inspector.is-open'))await click('[aria-label="Закрыть инспектор"]');
  }
  if(!focused)console.log(await page.evaluate(()=>({events:window.wallQaClicks,focus:document.querySelector('[data-wall-focus]')?.dataset.wallFocus,coarse:matchMedia('(pointer: coarse)').matches,heading:document.querySelector('.vw-inspector h2')?.textContent})),errors);
  assert.ok(focused,'Двойной клик в общем 3D должен навести камеру на стену');
  console.log('PASS double-click focus in the main 3D view');
  await click('[data-guide="tool-plan"]');
  await page.waitForSelector('.pe-svg');
  const view = () => page.$eval('.pe-svg',el=>el.getAttribute('viewBox'));
  const initial = await view();
  const point = await page.$eval('.pe-svg',(svg,wall)=>{
    const p=svg.createSVGPoint();p.x=wall.x1+(wall.x2-wall.x1)*.15;p.y=wall.z1+(wall.z2-wall.z1)*.15;
    const q=p.matrixTransform(svg.getScreenCTM());return {x:q.x,y:q.y};
  },wall);
  await page.mouse.click(point.x,point.y);
  await page.waitForSelector('[data-testid="inspect-partition"]');
  const center = await page.$eval('.pe-svg',el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];});
  await page.mouse.move(...center);
  await page.mouse.wheel({deltaY:-260});
  await page.waitForFunction(initial=>document.querySelector('.pe-svg').getAttribute('viewBox')!==initial,{},initial);
  const zoomed = await view();
  await page.select('.pe-wall-scene-link select',face.id);
  await click('[data-testid="plan-wall-open-3d"]');
  await page.waitForFunction(target=>{
    const probe=window.planProbe?.();
    return !probe?.planning&&probe?.target?.every((v,i)=>Math.abs(v-target[i])<.03);
  },{},target);
  assert.match(await page.$eval('.vw-inspector h2',el=>el.textContent),/B86-WET-SPLIT/);
  assert.ok(await page.$('.wmc-current'));
  await click('.wmc-wall-tabs button:nth-child(2)');
  await page.$$eval('.wmc-wall-section button',buttons=>buttons.find(el=>el.textContent.includes('Разнести слои')).click());
  await page.waitForSelector('[data-testid="wall-layers-preview"] canvas');
  await page.$$eval('.wmc-wall-section button',buttons=>buttons.find(el=>el.textContent.includes('Раскрыть перегородку')).click());
  await page.waitForSelector('.wmc-wall-section [aria-label="Положение разреза"]');
  await click('[data-testid="return-to-plan"]');
  assert.equal(await view(),zoomed);
  await page.waitForSelector('[data-testid="inspect-partition"]');
  await page.setViewport({width:390,height:844});
  await click('[data-testid="plan-wall-open-3d"]');
  await click('[data-testid="return-to-plan"]');
  assert.equal(await view(),zoomed);
  assert.deepEqual(await saved(),before);

  const empty = createEmptyProject(before,{name:'Пустой проект · переход QA',width:6,depth:4,height:3});
  await page.evaluate((key,data)=>localStorage.setItem(key,JSON.stringify(data)),STORAGE_KEY,empty);
  await page.setViewport({width:1500,height:950});
  await page.reload();
  await click('.welcome-primary');
  await click('[data-guide="tool-plan"]');
  await page.waitForSelector('.pe-svg');
  const emptyView = await view();
  const emptyWallPoint = await page.$eval('.pe-svg',svg=>{
    const point=svg.createSVGPoint();point.x=3;point.y=0;
    const screen=point.matrixTransform(svg.getScreenCTM());return [screen.x,screen.y];
  });
  await page.mouse.click(...emptyWallPoint);
  await click('[data-testid="plan-wall-open-3d"]');
  assert.match(await page.$eval('.vw-inspector h2',el=>el.textContent),/Стена W1/);
  await click('[data-testid="return-to-plan"]');
  assert.equal(await view(),emptyView);
  await page.waitForSelector('[data-testid="plan-wall-open-3d"]');
  assert.deepEqual(errors,[]);
  console.log('PASS wall navigation: selected face + orbit target, section, return with selection/zoom, mobile, empty project, read-only project');
}finally{await browser.close();}
