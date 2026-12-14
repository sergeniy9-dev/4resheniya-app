// Generic visual samples, not branded products or installation specifications.
export const WALL_MATERIAL_SAMPLES = [
 {id:'paint-matte',type:'paint',name:'Матовая краска',pattern:'fine',roughness:.95},
 {id:'paint-satin',type:'paint',name:'Сатиновая краска',pattern:'fine',roughness:.55},
 {id:'paint-sage',type:'paint',name:'Матовая краска · шалфей',pattern:'fine',roughness:.95,color:'#9ca791'},
 {id:'paint-chalk',type:'paint',name:'Матовая краска · мел',pattern:'fine',roughness:.97,color:'#e7dfd0'},
 {id:'tile-plain',type:'tile',name:'Однотонная плитка',pattern:'fine',roughness:.48},
 {id:'tile-stone',type:'tile',name:'Каменная фактура',pattern:'stone',roughness:.8},
 {id:'tile-veins',type:'tile',name:'Светлый камень с прожилками',pattern:'veins',roughness:.38},
 {id:'wallpaper-linen',type:'wallpaper',name:'Обои: лён',pattern:'linen',roughness:.95},
 {id:'wallpaper-sand',type:'wallpaper',name:'Обои · песочный лён',pattern:'linen',roughness:.95,color:'#bcaa91'},
 {id:'wallpaper-stripes',type:'wallpaper',name:'Обои: полосы',pattern:'stripes',roughness:.9},
 {id:'plaster-fine',type:'decorative-plaster',name:'Мелкозернистая штукатурка',pattern:'fine',roughness:.95},
 {id:'plaster-concrete',type:'decorative-plaster',name:'Штукатурка: бетонная фактура',pattern:'stone',roughness:.95},
 {id:'plaster-clay',type:'decorative-plaster',name:'Штукатурка · тёплая глина',pattern:'stone',roughness:.92,color:'#b58671'},
];

export function validateWallTexture(texture) {
 if(texture===undefined)return;
 if(!texture||typeof texture!=='object'||!['sample','image'].includes(texture.kind))throw new Error('Некорректная текстура стены.');
 if(texture.kind==='sample'&&!WALL_MATERIAL_SAMPLES.some(s=>s.id===texture.sampleId))throw new Error('Неизвестный образец стены.');
 if(texture.kind==='image'&&(typeof texture.imageData!=='string'||texture.imageData.length>700000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(texture.imageData)))throw new Error('Текстура: допустимы только небольшие PNG, JPEG или WebP.');
 for(const key of ['repeatWidthM','repeatHeightM'])if(!Number.isFinite(texture[key])||texture[key]<.02||texture[key]>20)throw new Error('Размер образца должен быть от 0,02 до 20 м.');
 for(const key of ['name','source'])if(typeof texture[key]!=='string'||texture[key].length>500)throw new Error('Некорректное название или источник текстуры.');
}

export function sampleTexture(sample) {
 return {kind:'sample',sampleId:sample.id,name:sample.name,source:'Эскизный образец VISION; не изделие производителя',repeatWidthM:.53,repeatHeightM:.53};
}

export function paintWallSample(ctx,face,size=256) {
 ctx.fillStyle=face.color||'#ded8cd';ctx.fillRect(0,0,size,size);
 const sample=WALL_MATERIAL_SAMPLES.find(s=>s.id===face.texture?.sampleId);
 const pattern=sample?.pattern||(face.finishType==='wallpaper'?'linen':face.finishType==='decorative-plaster'?'stone':'fine');
 let seed=42;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
 if(pattern==='stripes'){ctx.fillStyle='#ffffff24';for(let x=0;x<size;x+=size/4)ctx.fillRect(x,0,size/8,size);}
 else if(pattern==='linen'){ctx.lineWidth=1;for(let i=0;i<size;i+=4){ctx.strokeStyle='#ffffff28';ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,size);ctx.stroke();ctx.strokeStyle='#00000012';ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(size,i);ctx.stroke();}}
 else if(pattern==='veins'){ctx.strokeStyle='#ffffff55';ctx.lineWidth=1.8;for(let n=0;n<6;n++){ctx.beginPath();for(let x=0;x<=size;x+=4){const y=(n*43+Math.sin(x/55+n)*16+x*.18)%size;if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}}
 else {for(let i=0;i<12000;i++){ctx.fillStyle=i%2?(pattern==='stone'?'#ffffff15':'#ffffff08'):(pattern==='stone'?'#00000012':'#00000005');ctx.fillRect(rand()*size,rand()*size,pattern==='stone'?2:1,pattern==='stone'?2:1);}}
 return sample;
}
