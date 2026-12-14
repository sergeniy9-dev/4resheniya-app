import { extractPdfSegments } from './pdfGeometry.js';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
export function openDrawingPdf(data){
  const base=import.meta.env.BASE_URL+'pdfjs/';
  return pdfjs.getDocument({data,isEvalSupported:false,standardFontDataUrl:base+'standard_fonts/',cMapUrl:base+'cmaps/',cMapPacked:true,wasmUrl:base+'wasm/'});
}
export async function readPdfLines(page, viewport) { return extractPdfSegments(await page.getOperatorList(), pdfjs.OPS, viewport.transform); }
