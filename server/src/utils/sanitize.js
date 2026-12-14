import path from 'path';
import xss from 'xss';

const richTextFilter = new xss.FilterXSS({
  whiteList: {
    p: [],
    br: [],
    strong: [],
    b: [],
    em: [],
    i: [],
    u: [],
    ul: [],
    ol: [],
    li: [],
    code: [],
    pre: [],
    blockquote: [],
    h3: [],
    h4: [],
    a: ['href', 'target', 'rel'],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
  onTagAttr(tag, name, value) {
    if (tag === 'a' && name === 'href') {
      if (!/^(https?:|mailto:)/i.test(value.trim())) {
        return '';
      }
      return `href="${xss.escapeAttrValue(value)}" target="_blank" rel="noopener noreferrer"`;
    }
    return undefined;
  },
});

/**
 * Sanitizes rich-text HTML input to strip XSS vectors while preserving safe formatting.
 */
export function sanitizeRichText(html = '') {
  return richTextFilter.process(String(html)).trim();
}

/**
 * Normalizes an uploaded filename to strip directory traversal and unsafe characters.
 */
export function sanitizeFilename(originalName = 'file') {
  const base = Array.from(path.basename(String(originalName)))
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.');
  return cleaned.slice(0, 120) || 'file';
}

/**
 * Escapes CSV cell values and neutralizes spreadsheet formula injection (=, +, -, @, \t, \r).
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
