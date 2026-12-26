import katex from 'katex';
import {useMemo} from 'react';

interface MathBlockProps {
  latex: string;
  fallback: string;
  displayMode?: boolean;
  className?: string;
}

export function MathBlock({
  latex,
  fallback,
  displayMode = true,
  className = '',
}: MathBlockProps) {
  const rendered = useMemo(() => {
    try {
      return {
        html: katex.renderToString(latex, {
          displayMode,
          throwOnError: false,
          strict: false,
          trust: false,
        }),
        failed: false,
      };
    } catch {
      return {html: '', failed: true};
    }
  }, [latex, displayMode]);

  if (rendered.failed) {
    return (
      <span className={`font-mono-data text-base text-[var(--text-primary)] ${className}`}>
        {fallback}
      </span>
    );
  }

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{__html: rendered.html}}
    />
  );
}
