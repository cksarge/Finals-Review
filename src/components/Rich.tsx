import { memo, useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function md(s: string) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>')
    .replace(/_\{([^}]+)\}/g, '<sub>$1</sub>')
    .replace(/\n/g, '<br/>');
}

const cache = new Map<string, string>();

/** Render text with $inline$ / $$display$$ LaTeX and light markdown. */
export function richHtml(text: string): string {
  const hit = cache.get(text);
  if (hit) return hit;
  let out = '';
  const re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    out += md(text.slice(last, m.index));
    const display = m[1] !== undefined;
    try {
      out += katex.renderToString(display ? m[1] : m[2], { displayMode: display, throwOnError: false });
    } catch { out += esc(m[0]); }
    last = m.index! + m[0].length;
  }
  out += md(text.slice(last));
  if (cache.size > 2000) cache.clear();
  cache.set(text, out);
  return out;
}

export const Rich = memo(function Rich({ text, as: Tag = 'span', className }: { text: string; as?: 'span' | 'div' | 'p'; className?: string }) {
  const html = useMemo(() => richHtml(text), [text]);
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});
