export function validateUnderlay(value) {
  if(value == null)return null;
  const finite=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  if(typeof value.name!=='string'||value.name.length>160||typeof value.data!=='string'||value.data.length>1400000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value.data)||!finite(value.width,.01,200)||!finite(value.height,.01,200)||!finite(value.x,-200,200)||!finite(value.z,-200,200)||!finite(value.opacity,.1,1)||typeof value.visible!=='boolean'||!Number.isInteger(value.page)||value.page<1||value.page>10000)throw new Error('Некорректная подложка чертежа.');
  return {name:value.name,data:value.data,width:value.width,height:value.height,x:value.x,z:value.z,opacity:value.opacity,visible:value.visible,page:value.page};
}
export function calibratedSize(width,height,points,length){
  if(points.length!==2||!Number.isFinite(length)||length<=0)throw new Error('Отметьте две точки и задайте расстояние между ними в метрах.');
  const pixels=Math.hypot(points[1][0]-points[0][0],points[1][1]-points[0][1]);
  if(pixels<5)throw new Error('Выберите более длинный отрезок для точного масштаба.');
  const scale=length/pixels;
  if(width*scale>200||height*scale>200)throw new Error('Подложка больше 200 м. Проверьте метры или обрежьте нужную часть листа.');
  return {width:width*scale,height:height*scale};
}