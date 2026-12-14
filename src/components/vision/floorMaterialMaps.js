import * as THREE from 'three';

// Visual samples only; plank dimensions are not a purchase/layout specification.
export function floorMapScale(covering,tile={}) {
  if(covering==='carpet')return [1,1];
  return covering==='tile' ? [1/(2*(tile.widthMm||600)/1000),1/(2*(tile.heightMm||600)/1000)] : covering==='concrete'?[1/.8,1/.8]:[1/1.8,1/.72];
}
export function createFloorMaterialMaps(covering,tile={}) {
  if(!['tile','board','concrete','carpet'].includes(covering))return null;
  const size=covering==='carpet'?64:512;
  const canvases=Array.from({length:3},()=>{const c=document.createElement('canvas');c.width=c.height=size;return c;});
  const contexts=canvases.map(c=>c.getContext('2d'));
  const images=contexts.map(c=>c.createImageData(size,size));
  let seed=7391;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  const joint=covering==='tile'?Math.min(.12,Math.max(0,(tile.jointMm??2)/Math.min(tile.widthMm||600,tile.heightMm||600))):.004;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,n=random()-.5;
    let rgb,height,roughness;
    if(covering==='board'){
      const row=Math.floor(v*4),along=(u+(row%2)*.5)%1;
      const seam=(v*4)%1<joint||along<joint;
      const grain=Math.sin(v*950+Math.sin(u*Math.PI*2)*3)+Math.sin(v*1800+Math.sin(u*Math.PI*4)*2)*.35;
      const tone=[0,7,-5,3][row];
      rgb=seam?[77,59,40]:[166+tone+grain*8+n*5,126+tone+grain*6+n*4,84+tone+grain*4+n*3];
      height=seam?45:185+grain*5+n*3;roughness=seam?235:165+grain*5+n*8;
    }else if(covering==='carpet'){
      const panelTone=(x<size/2)===(y<size/2)?2:-2;
      const seam=x%(size/2)===0||y%(size/2)===0;
      const tone=panelTone+n*13-(seam?5:0);
      rgb=[191+tone,181+tone,166+tone];height=172+n*32;roughness=247;
    }else if(covering==='concrete'){
      const cloud=Math.sin(u*2*Math.PI)*Math.cos(v*2*Math.PI)*3;
      rgb=[214+cloud+n*8,211+cloud+n*8,204+cloud+n*8];height=185+n*16;roughness=220+n*12;
    }else{
      const offset=tile.pattern==='staggered'&&v>=.5?.25:0;
      const seam=((u+offset)*2)%1<joint||(v*2)%1<joint;
      const cloud=Math.sin(u*2*Math.PI)*Math.cos(v*4*Math.PI)*2;
      rgb=seam?[153,145,132]:[213+cloud+n*3,205+cloud+n*3,191+cloud+n*3];
      height=seam?60:195+n*2;roughness=seam?240:185+n*6;
    }
    const index=(y*size+x)*4;
    [rgb,[height,height,height],[roughness,roughness,roughness]].forEach((values,k)=>{for(let c=0;c<3;c++)images[k].data[index+c]=values[c];images[k].data[index+3]=255;});
  }
  const scale=floorMapScale(covering,tile);
  const textures=canvases.map((canvas,i)=>{
    contexts[i].putImageData(images[i],0,0);
    const texture=new THREE.CanvasTexture(canvas);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(...scale);texture.rotation=(tile.rotationDeg||0)*Math.PI/180;
    texture.anisotropy=4;
    if(i===0)texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  });
  return {map:textures[0],bumpMap:textures[1],roughnessMap:textures[2],dispose:()=>textures.forEach(t=>t.dispose())};
}
