import * as THREE from 'three';
export const CONSTRUCTION_COLORS={insulation:'#c2ae7c',screed:'#7e878a',leveling:'#a8b4a7',waterproofing:'#65929b',adhesive:'#dbcbb2',underlay:'#8b9d85',finish:'#b28b63',preparation:'#98928b',other:'#a99aaa'};
// Generated visual samples, not product textures or an adhesive installation specification.
export function createConstructionMaterialMaps(role) {
 if(typeof document==='undefined')return null;
 const n=128,canvas=document.createElement('canvas');canvas.width=canvas.height=n;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 const pixels=ctx.createImageData(n,n);let seed=19;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const grain=(seed/4294967296-.5)*40;
  const wave=role==='adhesive'?Math.sin(x*Math.PI/8)*34:role==='insulation'?Math.sin((x+y)*1.7)*12:0;
  const c=180+grain+wave,k=(y*n+x)*4;
  pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=c;pixels.data[k+3]=255;
 }
 ctx.putImageData(pixels,0,0);
 const bumpMap=new THREE.CanvasTexture(canvas);bumpMap.wrapS=bumpMap.wrapT=THREE.RepeatWrapping;bumpMap.repeat.set(2,2);
 return {bumpMap,bumpScale:role==='waterproofing'?.00015:.0006,roughness:role==='waterproofing'?.65:.92,dispose:()=>bumpMap.dispose()};
}
