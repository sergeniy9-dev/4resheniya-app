import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Copy, Download, FolderOpen, Plus, Upload, X } from 'lucide-react';
import { createEmptyProject, duplicateProject, MAX_IMPORT_BYTES, MAX_PROJECTS, mergeWorkspaceCopies, restoreWorkspace } from './workspaceModel.js';
import { planBounds } from './planGeometry.js';
import { downloadRawBackup, downloadWorkspaceBackup, readBrowserWorkspaceBackup, PREVIOUS_KEY, RECOVERY_KEY } from './projectStorage.js';
import './ProjectLibrary.css';
import {EXHIBITION_ID,openExhibition} from './visionExhibition.js';
import {readRetiredDemos} from './demoLibrary.js';

const fmt = number => number.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
export default function ProjectLibrary({ workspace, onChange, onClose,guide }) {
  const dialog = useRef();
  const request = useRef(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(null);
  const [selected, setSelected] = useState([]);
  const [reading, setReading] = useState(false);
  const [retiredDemos]=useState(()=>{
    try{return readRetiredDemos(localStorage);}
    catch{return [];}
  });
  const count = Object.keys(workspace.projects).length;
  const available = MAX_PROJECTS - count;
  const current = workspace.projects[workspace.activePlanId];

  useEffect(() => {
    const previous = document.activeElement;
    dialog.current.querySelector('button').focus();
    return () => { request.current += 1; if (previous?.isConnected) previous.focus(); };
  }, []);
  const apply = operation => {
    try { const next = operation(); onChange(next); setError(''); return true; }
    catch (cause) { setError(cause.message); return false; }
  };
  const prepare = (imported, label) => {
    if (!imported) throw new Error('Резервной версии пока нет. Она появится после следующего изменения проекта.');
    setPreview({ workspace: imported, label });
    setSelected(Object.keys(imported.projects));
    setError(''); setNotice('');
  };
  const readFile = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const ticket = ++request.current;
    setReading(true); setPreview(null); setSelected([]); setError(''); setNotice('');
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error('Выберите JSON размером не более 20 МБ.');
      const raw = await file.text();
      if (ticket === request.current) prepare(restoreWorkspace(raw), file.name);
    } catch (cause) { if (ticket === request.current) setError('Импорт не выполнен: ' + cause.message); }
    finally { if (ticket === request.current) setReading(false); }
  };
  const previewBackup = async key => {
    const ticket = ++request.current;
    setReading(true); setPreview(null); setSelected([]); setError(''); setNotice('');
    try {
      const raw = await readBrowserWorkspaceBackup(key);
      if (ticket === request.current) {
        prepare(raw === null ? null : restoreWorkspace(raw), key === PREVIOUS_KEY ? 'Предыдущее сохранение' : 'Исходное сохранение');
      }
    } catch (cause) {
      if (ticket === request.current) setError('Не удалось прочитать резерв: ' + cause.message);
    } finally { if (ticket === request.current) setReading(false); }
  };
  const mergeSelected = () => {
    if (!preview || !selected.length) return;
    if (apply(() => mergeWorkspaceCopies(workspace, {
      ...preview.workspace, activePlanId: selected.includes(preview.workspace.activePlanId) ? preview.workspace.activePlanId : selected[0],
      projects: Object.fromEntries(selected.map(id => [id, preview.workspace.projects[id]])),
    }))) {
      setNotice('Добавлено копий: ' + selected.length + '. Текущие проекты сохранены.');
      setPreview(null); setSelected([]);
    }
  };
  const keyDown = event => {
    if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
    if (event.key !== 'Tab') return;
    const targets = [...dialog.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')].filter(node => node.getClientRects().length);
    if (event.shiftKey && document.activeElement === targets[0]) { event.preventDefault(); targets.at(-1)?.focus(); }
    else if (!event.shiftKey && document.activeElement === targets.at(-1)) { event.preventDefault(); targets[0]?.focus(); }
  };

  return <div className="pl-overlay"><section className="pl-dialog" role="dialog" aria-modal="true" aria-labelledby="pl-title" ref={dialog} onKeyDown={keyDown}>
    <header className="pl-header"><div><span>4SOLUTIONS VISION</span><h2 id="pl-title">Библиотека проектов</h2><p>{count} из {MAX_PROJECTS} проектов · на этом устройстве</p></div><button type="button" className="pl-icon-button" aria-label="Закрыть библиотеку проектов" onClick={onClose}><X size={22} /></button></header>
    <div className="pl-scroll">
      {error && <div className="pl-alert" role="alert">{error}<button type="button" aria-label="Закрыть ошибку библиотеки" onClick={() => setError('')}><X size={16} /></button></div>}
      {notice && <p className="pl-notice" role="status">{notice}</p>}
      <div className="pl-columns"><section className="pl-projects"><h3>Мои проекты</h3>
        <div className="pl-project-list">{Object.entries(workspace.projects).map(([id, project]) => {
          const bounds = planBounds(project.geometry);
          return <button type="button" key={id} data-library-project={id} className={id === workspace.activePlanId ? 'is-current' : ''} onClick={() => {
            if (apply(() => ({ ...workspace, activePlanId: id }))) onClose();
          }}><FolderOpen size={20} /><span><strong>{project.name || 'Без названия'}</strong><small>{fmt(bounds.width)} × {fmt(bounds.depth)} м · {project.routes.length} трасс</small>{id === workspace.activePlanId && <em>Открыт сейчас</em>}</span><ArrowRight size={15} /></button>;
        })}</div>
        <button type="button" className="pl-button pl-duplicate" disabled={!available} onClick={() => {
          if (apply(() => duplicateProject(workspace, workspace.activePlanId))) setNotice('Создана независимая копия текущего проекта.');
        }}><Copy size={16} />Копия текущего проекта</button><p className="pl-hint">Копируется «{current.name || 'Без названия'}» вместе с планировкой, приборами, линиями и проверками.</p>
      </section>
      <section className="pl-create"><h3>Новый проект</h3><p className="pl-hint">Начните с прямоугольного помещения. Размеры и перегородки можно изменить в редакторе планировки.</p>
        <form className="pl-create-form" onSubmit={event => {
          event.preventDefault(); const values = new FormData(event.currentTarget);
          if (apply(() => createEmptyProject(workspace, { name: values.get('name'), width: Number(values.get('width')), depth: Number(values.get('depth')), height: Number(values.get('height')) }))) {
            setNotice('Создан новый проект. Нажмите его название слева, чтобы открыть.');
          }
        }}>
          <button type="button" className="pl-button" data-testid="library-exhibition" disabled={!available&&!workspace.projects[EXHIBITION_ID]}
            onClick={()=>{if(apply(()=>openExhibition(workspace)))onClose();}}>Открыть выставочный проект</button>
          <label>Название<input name="name" maxLength={160} required defaultValue="Мой проект" /></label>
          <div className="pl-dimensions"><label>Ширина, м<input name="width" type="number" min="2" max="100" step=".1" defaultValue="6" required /></label><label>Глубина, м<input name="depth" type="number" min="2" max="100" step=".1" defaultValue="5" required /></label><label>Высота, м<input name="height" type="number" min="2" max="6" step=".1" defaultValue="2.7" required /></label></div>
          <button className="pl-button pl-primary" disabled={!available} type="submit"><Plus size={16} />Создать пустой проект</button>
          {!available && <p className="pl-hint">Достигнут предел библиотеки — 20 проектов.</p>}
        </form>
      </section></div>

      <section className="pl-backup"><div><h3>Перенос и резервные копии</h3><p className="pl-hint">JSON содержит всю библиотеку. При загрузке выбранные проекты добавляются отдельными копиями.</p></div>
        <div className="pl-backup-actions"><button className="pl-button" type="button" onClick={() => downloadWorkspaceBackup(workspace)}><Download size={16} />Скачать всю библиотеку</button>
          <label className="pl-file"><Upload size={16} />Загрузить JSON<input className="pl-import-input" type="file" accept=".json,application/json" onChange={readFile} /></label>
          <button className="pl-button" type="button" onClick={() => previewBackup(PREVIOUS_KEY)}>Предыдущее сохранение</button>
          <button className="pl-button" type="button" onClick={() => previewBackup(RECOVERY_KEY)}>Исходное сохранение</button>
          <button className="pl-button pl-muted-button" type="button" onClick={async () => {
            try {
              const raw = await readBrowserWorkspaceBackup(RECOVERY_KEY);
              if (raw === null) throw new Error('Исходного сохранения пока нет.');
              downloadRawBackup(raw);
              setError('');
            } catch (cause) { setError(cause.message); }
          }}>Скачать исходное сохранение</button>
        </div>
        <p className="pl-hint">Предыдущее сохранение обновляется при изменениях. Исходное сохраняется один раз, если обнаружены повреждённые данные. Файл JSON позволяет перенести работу на другой компьютер.</p>
        {!!retiredDemos.length&&<details>
          <summary>Архив прежних демонстраций</summary>
          <div className="pl-backup-actions">{retiredDemos.map((raw,index)=><button type="button" key={index} className="pl-button"
            onClick={()=>downloadRawBackup(raw,'4solutions-vision-demo-archive-'+(index+1)+'.json')}>
            <Download size={16}/>Скачать архив{retiredDemos.length>1?' '+(index+1):''}
          </button>)}</div>
        </details>}
      </section>
      {reading && <p className="pl-notice" role="status">Читаем и проверяем JSON…</p>}
      {preview && <section className="pl-import-preview" aria-label="Предпросмотр импорта"><h3>Проверено: {preview.label}</h3><p className="pl-hint">Выберите проекты для добавления. Свободных мест: {available}.</p>
        <div className="pl-import-list">{Object.entries(preview.workspace.projects).map(([id, project]) => <label key={id}><input type="checkbox" checked={selected.includes(id)} onChange={event => setSelected(ids => event.target.checked ? [...ids, id] : ids.filter(item => item !== id))} /><span><strong>{project.name || 'Без названия'}</strong><small>{project.geometry.walls.length} стен · {project.devices.length} приборов · {project.routes.length} трасс{project.finishes ? ' · отделка' : ''}{project.review?.length ? ' · проверки: ' + project.review.length : ''}</small></span></label>)}</div>
        {selected.length > available && <p className="pl-capacity" role="status">Выбрано слишком много проектов. Снимите {selected.length - available} отметок.</p>}
        <div className="pl-import-actions"><button className="pl-button pl-primary pl-import-apply" type="button" disabled={!selected.length || selected.length > available} onClick={mergeSelected}>Добавить копии ({selected.length})</button><button className="pl-button" type="button" onClick={() => { setPreview(null); setSelected([]); }}>Отменить импорт</button></div>
      </section>}
    </div>
    {guide}
  </section></div>;
}
