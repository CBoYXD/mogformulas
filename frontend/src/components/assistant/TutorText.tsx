import katex from 'katex';
import { memo } from 'react';

// Only KaTeX generates markup. Plain text, malformed formulae and unrecognized markup
// stay escaped by React. Keep generated LaTeX smaller than trusted catalog entries.
function Formula({ value, display }: { value: string; display: boolean }) {
  if (value.length > 800) return <code>{value}</code>;
  let html: string;
  try {
    html = katex.renderToString(value, {
      trust: false,
      strict: 'error',
      throwOnError: true,
      maxSize: 8,
      maxExpand: 120,
      displayMode: display,
    });
  } catch {
    return <code>{value}</code>;
  }
  return (
    <span
      className={display ? 'tutor-display' : 'tutor-inline'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function blockFormula(part?: string) {
  return part?.startsWith('$$') || part?.startsWith('\\[');
}

export const TutorText = memo(function TutorText({ text }: { text: string }) {
  const chunks = text.split(
    /(\$\$[^$]+\$\$|\$[^$\n]+\$|\\\[[\s\S]{1,800}?\\\]|\\\([^\n]{1,800}?\\\)|\*\*[^*\n]+\*\*)/,
  );
  return (
    <div className="tutor-message">
      {chunks.map((part, index) => {
        if (index % 2 === 0) {
          // Block math supplies its own vertical spacing.
          const value = blockFormula(chunks[index - 1]) ? part.trimStart() : part;
          return blockFormula(chunks[index + 1]) ? value.trimEnd() : value;
        }
        if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
        const display = Boolean(blockFormula(part));
        const trim = display || part.startsWith('\\') ? 2 : 1;
        return <Formula key={index} value={part.slice(trim, -trim)} display={display} />;
      })}
    </div>
  );
});
