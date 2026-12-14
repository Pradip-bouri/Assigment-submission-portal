import { useRef } from 'react';
import { Bold, Code, Italic, List, ListOrdered } from 'lucide-react';

/**
 * Lightweight accessible rich-text HTML snippet editor with formatting toolbar.
 */
export function RichTextEditor({ id, value, onChange, placeholder = 'Write instructions...' }) {
  const textareaRef = useRef(null);

  const wrapSelection = (before, after = before) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || 'text';
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(next);
  };

  return (
    <div className="rounded-lg border border-hairline overflow-hidden bg-surface">
      <div
        className="flex items-center gap-1 px-2 py-1.5 bg-muted/60 border-b border-hairline"
        role="toolbar"
        aria-label="Formatting toolbar"
      >
        <button
          type="button"
          onClick={() => wrapSelection('<strong>', '</strong>')}
          className="p-1.5 rounded hover:bg-muted text-ink-muted hover:text-ink"
          title="Bold"
          aria-label="Bold"
        >
          <Bold className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => wrapSelection('<em>', '</em>')}
          className="p-1.5 rounded hover:bg-muted text-ink-muted hover:text-ink"
          title="Italic"
          aria-label="Italic"
        >
          <Italic className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => wrapSelection('<ul>\n  <li>', '</li>\n</ul>')}
          className="p-1.5 rounded hover:bg-muted text-ink-muted hover:text-ink"
          title="Bullet list"
          aria-label="Bullet list"
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => wrapSelection('<ol>\n  <li>', '</li>\n</ol>')}
          className="p-1.5 rounded hover:bg-muted text-ink-muted hover:text-ink"
          title="Numbered list"
          aria-label="Numbered list"
        >
          <ListOrdered className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => wrapSelection('<code>', '</code>')}
          className="p-1.5 rounded hover:bg-muted text-ink-muted hover:text-ink"
          title="Inline code"
          aria-label="Inline code"
        >
          <Code className="h-4 w-4" />
        </button>
      </div>
      <textarea
        id={id}
        ref={textareaRef}
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 text-sm bg-transparent text-ink focus:outline-none font-sans"
      />
    </div>
  );
}
