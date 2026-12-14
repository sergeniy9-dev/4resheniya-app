export const GUIDE_STORAGE_KEY='4solutions.vision.guide.v1';
export const GUIDE_STEPS=[
 {id:'overview',context:'workspace',title:'Осмотритесь в проекте',action:'Показать обзор',text:'Перед вами одна модель. Приближайте колесом; в туре выбирайте комнату на мини-карте. «Проект» — работа, «Контроль» — вопросы, «Тур» — прогулка.',target:['.vw-scene-toolbar','.vw-mode-nav']},
 {id:'plan',context:'plan',title:'Планировка — начало модели',action:'Открыть планировку',text:'Поставьте стены и проёмы. Нажмите на название помещения, чтобы переименовать его. Контуры и площади дальше подхватятся сами.',target:['[data-testid="room-name-form"]','.pe-toolbar']},
 {id:'pour',context:'floor',title:'Один уровень для всей заливки',action:'Открыть общую заливку',text:'Выберите комнаты вместе, задайте верх чернового слоя и измеренное основание. Посмотрите разрез и объём в 3D. Смесь нужна для расхода и мешков; проект меняется только после «Применить».',target:['[data-testid="pour-top"]','[data-testid="open-floor-pour"]']},
 {id:'floor',context:'floor',title:'Покрытие и местные исключения',action:'Открыть полы комнат',text:'После заливки откройте «Состав одной комнаты»: выберите пол на плане, покрытие и формат плитки. Душевая — отдельный участок с уклоном и трапом. Размеры комнаты вводить повторно не нужно.',target:['[data-guide="floor-covering"]','[data-guide="floor-room-editor"]']},
 {id:'ceiling',context:'ceiling',title:'Потолок и место для инженерии',action:'Открыть потолки',text:'Выберите помещение, задайте конструкцию и высоту потолка. Связанные участки и отверстия смотрите в этом же проекте; неизвестные характеристики не подставляются как нормы.',target:['.pe-toolbar','.ce-toolbar']},
 {id:'engineering',context:'engineering',title:'Подключайте реальные приборы',action:'Открыть инженерию',text:'Выберите электрику или воду и климат. Разместите оборудование, соединяйте трассы с его портами. Линия рядом с прибором ещё не означает подключение. Проверяйте связь и способ монтажа.',target:['.pe-toolbar']},
 {id:'finishes',context:'workflow',title:'Отделка тех же поверхностей',action:'Открыть отделку',text:'Выберите комнату и грань стены. Меняйте покрытие только выбранной стороны. «Полы и душевые проекта» показывает реальные участки и ведёт в их редактор — второго расчёта размеров здесь нет.',target:['[data-workflow-tab="tile"]','[data-workflow-tab="finishes"]']},
 {id:'checks',context:'workspace',title:'Отделяйте ошибки от неизвестного',action:'Открыть проверки',text:'Откройте вопрос, чтобы перейти к объекту. «Нет данных» не равно «правильно». Галочки журнала — заметки команды, а не автоматическая приёмка или акт скрытых работ.',target:['.vw-inspector-tabs','[data-guide="mode-control"]']},
 {id:'reports',context:'outputs',title:'Количества из той же модели',action:'Открыть ведомость',text:'Площади и объёмы берутся из проектных объектов. Для расхода нужны характеристики выбранного изделия и источник. Проверьте неизвестные данные, затем выгрузите документы или JSON.',target:['.po-tabs','.po-header','.pe-header']},
 {id:'tour',context:'workspace',title:'Покажите результат в 3D',action:'Перейти в тур',text:'Пройдите по комнатам, сравните готовый вид и скрытые системы. Завершение знакомства не делает проект монтажным эталоном: для этого нужны обмеры, подбор и проверка специалистом.',target:['.vw-tour-navigator','[data-guide="mode-tour"]']},
];
export function normalizeGuide(value){
 const ids=new Set(GUIDE_STEPS.map(s=>s.id));
 return {step:ids.has(value?.step)?value.step:GUIDE_STEPS[0].id,active:value?.active===true,folded:value?.folded===true,
  seen:[...new Set(Array.isArray(value?.seen)?value.seen.filter(id=>ids.has(id)):[])]};
}
export function readGuide(storage,projectId){
 try{return normalizeGuide(JSON.parse(storage?.getItem(GUIDE_STORAGE_KEY)||'{}')?.[projectId]);}catch{return normalizeGuide();}
}
export function writeGuide(storage,projectId,state){
 if(!storage)return false;
 try{
  let all;try{all=JSON.parse(storage.getItem(GUIDE_STORAGE_KEY)||'{}');}catch{all={};}
  if(!all||typeof all!=='object'||Array.isArray(all))all={};
  // UI state only; never stored in the project, review or quantity model.
  const entries=Object.entries(all).filter(([id])=>id!==projectId).slice(-99);
  storage.setItem(GUIDE_STORAGE_KEY,JSON.stringify(Object.fromEntries([...entries,[projectId,normalizeGuide(state)]])));return true;
 }catch{return false;}
}
