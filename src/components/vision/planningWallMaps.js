import * as THREE from 'three';

// Four bounded, shared procedural samples. These are not manufacturer assets.
const maps=new Map();
export function planningWallMaps(material='concrete') {
  const kind=['concrete','block','brick','gkl'].includes(material)?material:'concrete';
  if(maps.has(kind))return maps.get(kind);
  if(typeof document==='undefined')return {};
  const n=256,canvases=[0,1].map(()=>{const c=document.createElement('canvas');c.width=c.height=n;return c;});
  const contexts=canvases.map(c=>c.getContext('2d')),data=contexts.map(c=>c.createImageData(n,n));
  let seed=71;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/4294967296-.5;
    // One texture repeat = 1.2 m, so blocks/bricks remain at architectural scale.
    const rows=kind==='block'?5:kind==='brick'?18:0,columns=kind==='block'?2:5;
    const row=Math.floor(y/n*rows),u=(x/n*columns+(row%2)*.5)%1;
    const joint=rows && ((y/n*rows)%1<.025 || u<.012);
    const value=joint?180:kind==='gkl'?246+noise*5:238+noise*16;
    const bump=joint?100:190+noise*(kind==='gkl'?8:40),k=(y*n+x)*4;
    for(let c=0;c<3;c++){data[0].data[k+c]=value;data[1].data[k+c]=bump;}data[0].data[k+3]=data[1].data[k+3]=255;
  }
  const textures=canvases.map((canvas,i)=>{contexts[i].putImageData(data[i],0,0);const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1/1.2,1/1.2);t.anisotropy=4;if(!i)t.colorSpace=THREE.SRGBColorSpace;return t;});
  const result={map:textures[0],bumpMap:textures[1]};maps.set(kind,result);return result;
}

export function metricWallUV(geometry,along=0) {
  const p=geometry.attributes.position,normal=geometry.attributes.normal,uv=geometry.attributes.uv;
  for(let i=0;i<p.count;i++){
    if(Math.abs(normal.getX(i))>.5)uv.setXY(i,p.getZ(i)+along,p.getY(i));
    else if(Math.abs(normal.getY(i))>.5)uv.setXY(i,p.getZ(i)+along,p.getX(i));
    else uv.setXY(i,p.getX(i),p.getY(i));
  }
  uv.needsUpdate=true;
}
