// File validation and security inspection for Verdict
// Blocks executables and scripts, supports rich docs, sheets, images, and data

export const SECURITY_BLACKLIST_EXTENSIONS = new Set([
  'exe', 'bat', 'sh', 'dll', 'com', 'msi', 'app', 'dmg',
  'js', 'jsx', 'ts', 'tsx', 'py', 'php', 'pl', 'rb',
  'bin', 'iso', 'img', 'vbs', 'ps1', 'cmd', 'jar', 'apk'
]);

export const ALLOWED_EXTENSIONS = new Set([
  // Documents
  'pdf', 'docx', 'doc', 'txt', 'md', 'rtf', 'odt',
  // Spreadsheets
  'xlsx', 'xls', 'csv', 'ods', 'tsv',
  // Images
  'jpg', 'jpeg', 'png', 'webp', 'heic',
  // Data
  'json', 'xml', 'yaml', 'yml'
]);

export const ACCEPT_FILE_INPUT = '.pdf,.docx,.doc,.txt,.md,.rtf,.odt,.xlsx,.xls,.csv,.ods,.tsv,.jpg,.jpeg,.png,.webp,.heic,.json,.xml,.yaml,.yml';

export type FileCategory = 'pdf' | 'word' | 'sheet' | 'image' | 'data' | 'text' | 'unknown';

export function getFileCategory(filename: string): FileCategory {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') return 'pdf';
  if (['docx', 'doc', 'odt', 'rtf'].includes(ext)) return 'word';
  if (['xlsx', 'xls', 'csv', 'ods', 'tsv'].includes(ext)) return 'sheet';
  if (['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext)) return 'image';
  if (['json', 'xml', 'yaml', 'yml'].includes(ext)) return 'data';
  if (['txt', 'md'].includes(ext)) return 'text';
  return 'unknown';
}

export function getFileIcon(filename: string): string {
  const cat = getFileCategory(filename);
  switch (cat) {
    case 'pdf': return '📕';
    case 'word': return '📄';
    case 'sheet': return '📊';
    case 'image': return '🖼️';
    case 'data': return '📦';
    case 'text': return '📝';
    default: return '📎';
  }
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  category?: FileCategory;
}

export async function validateFile(file: File): Promise<ValidationResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  // 1. Check blacklist
  if (SECURITY_BLACKLIST_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `File type .${ext} not allowed for security. Please upload PDF, XLSX, CSV, DOCX, JPG, etc.`,
    };
  }

  // 2. Check whitelist
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Unsupported file format .${ext}. Allowed: PDF, DOCX, XLSX, CSV, JPG, PNG, JSON, TXT, MD, etc.`,
    };
  }

  // 3. Max size check (10MB)
  if (file.size > 10 * 1024 * 1024) {
    return {
      valid: false,
      error: `${file.name} exceeds 10MB limit.`,
    };
  }

  // 4. Magic bytes validation
  try {
    const buffer = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(buffer);

    if (ext === 'pdf') {
      // PDF header: %PDF
      const header = String.fromCharCode(...bytes.slice(0, 4));
      if (!header.startsWith('%PDF')) {
        return { valid: false, error: `${file.name} is not a valid PDF file (magic bytes mismatch).` };
      }
    } else if (ext === 'png') {
      // PNG header: 89 50 4E 47
      if (bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) {
        return { valid: false, error: `${file.name} is not a valid PNG image.` };
      }
    } else if (ext === 'jpg' || ext === 'jpeg') {
      // JPEG header: FF D8 FF
      if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
        return { valid: false, error: `${file.name} is not a valid JPEG image.` };
      }
    } else if (ext === 'xlsx' || ext === 'docx') {
      // ZIP header for OpenXML: PK (50 4B 03 04)
      if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        return { valid: false, error: `${file.name} is not a valid ${ext.toUpperCase()} document.` };
      }
    }
  } catch {
    // Non-blocking fallback if slice fails
  }

  return {
    valid: true,
    category: getFileCategory(file.name),
  };
}
