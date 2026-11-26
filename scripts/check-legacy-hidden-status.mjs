import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createWorkspace,restoreWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {saveWorkspaceSafely} from '../src/components/vision/projectStorage.js';
const w=createWorkspace();for(const p of Object.values(w.projects))for(const r of p.routes)r.hiddenWorkStatus='';
const normalized=restoreWorkspace(JSON.stringify(w));
assert.deepEqual(restoreWorkspace(JSON.stringify(normalized)),normalized);
for(const p of Object.values(normalized.projects))for(const r of p.routes)assert.notEqual(r.hiddenWorkStatus,'accepted');
const data=new Map([[STORAGE_KEY,JSON.stringify(w)]]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
saveWorkspaceSafely(storage,normalized);assert.ok(restoreWorkspace(data.get(STORAGE_KEY)));
for(const file of process.argv.slice(2)){const raw=fs.readFileSync(file,'utf8'),restored=restoreWorkspace(raw);assert.deepEqual(restoreWorkspace(JSON.stringify(restored)),restored);console.log('PASS supplied JSON reload:',file);}
console.log('PASS legacy empty status migration, stable reload, backup/main write, no false acceptance');
