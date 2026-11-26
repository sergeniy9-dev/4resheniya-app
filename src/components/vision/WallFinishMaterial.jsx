import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {paintWallSample,WALL_MATERIAL_SAMPLES} from './wallMaterialLibrary.js';

// One repeat represents one tile (including its joint), or a 25 cm plaster sample.
export default function WallFinishMaterial({ face, width, height, from, bottom }) {
  const textures = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    paintWallSample(ctx,face);
    const tile = face.finishType === 'tile';
    const plaster = face.finishType === 'decorative-plaster';
    let unitX = .25, unitY = .25;
    if (tile) {
      unitX = Math.max(.02, ((face.tileWidthMm || 600) + (face.jointMm || 0)) / 1000);
      unitY = Math.max(.02, ((face.tileHeightMm || 300) + (face.jointMm || 0)) / 1000);
      ctx.fillStyle = '#dedbd4';
      const sx = 256 * (face.jointMm || 0) / (unitX * 1000);
      const sy = 256 * (face.jointMm || 0) / (unitY * 1000);
      ctx.fillRect(0, 0, sx, 256);
      ctx.fillRect(0, 0, 256, sy);
    } else if(face.finishType==='wallpaper' && !face.texture) {
      unitX=face.rollWidthM||.53;unitY=.53;
    } else if (plaster && !face.texture) {
      let seed = 42;
      for (let i = 0; i < 16000; i++) {
        seed = (1664525 * seed + 1013904223) >>> 0;
        const x = seed % 256;
        seed = (1664525 * seed + 1013904223) >>> 0;
        const y = (seed >>> 16) % 256;
        ctx.fillStyle = i % 2 ? '#ffffff20' : '#00000018';
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    if(face.texture&& !tile){unitX=face.texture.repeatWidthM;unitY=face.texture.repeatHeightM;}
    map.repeat.set(width / unitX, height / unitY);
    map.offset.set((from - face.from) / unitX, bottom / unitY);
    const bump = face.texture?.kind!=='image'&&(tile || plaster || face.finishType==='wallpaper') ? map.clone() : null;
    if (bump) { bump.colorSpace = THREE.NoColorSpace; bump.needsUpdate = true; }
    return { map, bump, canvas };
  }, [face.color, face.finishType, face.tileWidthMm, face.tileHeightMm, face.jointMm, face.rollWidthM, face.texture, face.from, width, height, from, bottom]);
  useEffect(() => {
    let image;
    if(face.texture?.kind==='image'){
      image=new Image();image.onload=()=>{
        const ctx=textures.canvas.getContext('2d');ctx.drawImage(image,0,0,256,256);
        if(face.finishType==='tile'){
          ctx.fillStyle='#dedbd4';
          ctx.fillRect(0,0,256*(face.jointMm||0)/((face.tileWidthMm||600)+(face.jointMm||0)),256);
          ctx.fillRect(0,0,256,256*(face.jointMm||0)/((face.tileHeightMm||300)+(face.jointMm||0)));
        }
        textures.map.needsUpdate=true;
      };image.src=face.texture.imageData;
    }
    return ()=>{if(image)image.onload=null;textures.map.dispose();textures.bump?.dispose();};
  }, [textures,face.texture,face.finishType,face.jointMm,face.tileWidthMm,face.tileHeightMm]);
  const sample=WALL_MATERIAL_SAMPLES.find(s=>s.id===face.texture?.sampleId);
  return <meshStandardMaterial map={textures.map} bumpMap={textures.bump} bumpScale={face.finishType==='wallpaper'?.0003:.001} roughness={sample?.roughness??(face.finishType === 'tile' ? .48 : .92)}/>;
}
