// OCR & Client Document Extraction Service (Tesseract.js + Mammoth.js)
import mammoth from 'mammoth';
import { createWorker } from 'tesseract.js';

let tesseractWorker: any = null;

async function getTesseractWorker() {
  if (!tesseractWorker) {
    tesseractWorker = await createWorker('eng');
  }
  return tesseractWorker;
}

export async function extractTextFromImage(file: File, onProgress?: (p: number) => void): Promise<string> {
  try {
    const worker = await getTesseractWorker();
    const ret = await worker.recognize(file);
    if (onProgress) onProgress(100);
    return ret?.data?.text || '';
  } catch (err) {
    console.warn('Tesseract OCR error:', err);
    return '';
  }
}

export async function extractTextFromDocx(file: File): Promise<string> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value || '';
  } catch (err) {
    console.warn('Mammoth docx extraction error:', err);
    return '';
  }
}

export async function extractTextFromDataFile(file: File): Promise<string> {
  try {
    const text = await file.text();
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'json') {
      const obj = JSON.parse(text);
      // Flatten JSON object into key: value lines
      const flatten = (data: any, prefix = ''): string[] => {
        const lines: string[] = [];
        if (typeof data === 'object' && data !== null) {
          if (Array.isArray(data)) {
            data.forEach((item, idx) => {
              lines.push(...flatten(item, `${prefix}[${idx}]`));
            });
          } else {
            for (const [k, v] of Object.entries(data)) {
              lines.push(...flatten(v, prefix ? `${prefix}.${k}` : k));
            }
          }
        } else {
          lines.push(`${prefix}: ${data}`);
        }
        return lines;
      };
      return flatten(obj).join('\n');
    }
    return text;
  } catch (err) {
    console.warn('Data file extraction error:', err);
    return '';
  }
}
