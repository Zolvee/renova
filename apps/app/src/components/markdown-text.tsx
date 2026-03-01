import React from 'react';

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

export function MarkdownText({ text, className }: { text: string; className?: string }) {
  const blocks = text.split(/\n\n+/);

  return (
    <div className={className}>
      {blocks.map((block, i) => {
        if (block.startsWith('# ')) {
          return <p key={i} className="font-bold text-base mb-1">{renderInline(block.slice(2))}</p>;
        }
        if (block.startsWith('## ')) {
          return <p key={i} className="font-semibold mb-1">{renderInline(block.slice(3))}</p>;
        }
        if (block.startsWith('### ')) {
          return <p key={i} className="font-medium mb-1">{renderInline(block.slice(4))}</p>;
        }

        // List block
        const lines = block.split('\n');
        const isListBlock = lines.every((l) => l.trim() === '' || /^[-*•\d+\.]/.test(l.trim()));
        if (isListBlock && lines.some((l) => /^[-*•]/.test(l.trim()))) {
          return (
            <ul key={i} className="list-none space-y-0.5 mb-1">
              {lines
                .filter((l) => /^[-*•]/.test(l.trim()))
                .map((line, j) => (
                  <li key={j} className="flex gap-2">
                    <span className="text-current opacity-60 shrink-0">·</span>
                    <span>{renderInline(line.replace(/^[-*•]\s*/, ''))}</span>
                  </li>
                ))}
            </ul>
          );
        }

        // Paragraph with line breaks preserved
        return (
          <p key={i} className="leading-relaxed mb-1">
            {lines.map((line, j) => (
              <span key={j}>
                {renderInline(line)}
                {j < lines.length - 1 && line.trim() !== '' && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
