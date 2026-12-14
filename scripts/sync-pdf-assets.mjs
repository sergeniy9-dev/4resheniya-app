import fs from 'node:fs';
for(const folder of ['standard_fonts','cmaps','wasm'])fs.cpSync(new URL('../node_modules/pdfjs-dist/'+folder,import.meta.url),new URL('../public/pdfjs/'+folder,import.meta.url),{recursive:true});
fs.copyFileSync(new URL('../node_modules/pdfjs-dist/LICENSE',import.meta.url),new URL('../public/pdfjs/LICENSE',import.meta.url));
console.log('Local PDF resources synced.');