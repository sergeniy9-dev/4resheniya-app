export function validateBrackets(v){
 if(!v||!['product','source','bolt','anchor'].every(k=>typeof v[k]==='string'&&v[k].trim()&&v[k].length<=500)||!['widthMm','heightMm','footMm','thicknessMm'].every(k=>Number.isFinite(v[k])&&v[k]>0&&v[k]<=200)||!['boltsPerBracket','anchorsPerBracket'].every(k=>Number.isInteger(v[k])&&v[k]>=1&&v[k]<=8))throw Error('Укажите размеры уголка, изделия крепежа, источник и целое количество креплений 1–8.');
 if(v.thicknessMm>=Math.min(v.widthMm,v.heightMm,v.footMm))throw Error('Толщина уголка должна быть меньше его габаритов.');
 return {...v};
}
export function openingBrackets(node){
 if(!node.quantity||!node.brackets)return {status:'unknown',items:[],quantity:null};
 const config=validateBrackets(node.brackets);
 const items=node.jambs.flatMap(j=>['floor','ceiling'].map(base=>({id:`${j.id}:${base}`,z:j.z,base,y:base==='floor'?0:j.top+.005})));
 return {status:'positions',config,items,quantity:{brackets:items.length,bolts:items.length*config.boltsPerBracket,anchors:items.length*config.anchorsPerBracket},warning:'Позиции и количество по заданному узлу. Несущая способность, отверстия/пазы и момент затяжки не проверены.'};
}
