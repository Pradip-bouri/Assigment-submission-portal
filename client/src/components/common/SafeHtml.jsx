import DOMPurify from 'dompurify';

export function SafeHtml({ html, className = '' }) {
  const clean = DOMPurify.sanitize(html || '');
  return <div className={`prose-portal text-sm ${className}`} dangerouslySetInnerHTML={{ __html: clean }} />;
}
