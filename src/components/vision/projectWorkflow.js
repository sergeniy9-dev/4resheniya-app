import { defaultFinishAssemblies, defaultWetZones } from './finishSystem.js';

export function defaultFinishes() {
  return {
    floor:{material:'Напольное покрытие',thicknessMm:12,color:'#a58b69'},
    wall:{material:'Финишная отделка',thicknessMm:10,color:'#e8e2d8'},
    ceiling:{material:'Потолок',thicknessMm:10,color:'#f2eee6'},
    rates:Object.fromEntries(['floor','wall','ceiling','electric','cws','hws','vent','heating','sewer','data'].map(id=>[id,0])),
    assemblies: defaultFinishAssemblies(),
    wetZones: defaultWetZones(),
    tileLayouts: [],
    showerZones: [],
  };
}
export function defaultReview() {
  return [
    ['dimensions','Проверить обмеры, высоты и проёмы'],
    ['routes','Согласовать трассы и доступ для обслуживания'],
    ['electric','Проверить группы, соединения и маркировку электрики'],
    ['water','Зафиксировать результат испытаний водоснабжения'],
    ['drainage','Проверить отметки и уклоны канализации'],
    ['ventilation','Проверить вентиляцию и доступ к оборудованию'],
    ['hidden','Сохранить подтверждения осмотра до закрытия работ'],
    ['finishes','Согласовать материалы и подготовку оснований'],
  ].map(([id,title])=>({id,title,status:'todo',note:''}));
}
