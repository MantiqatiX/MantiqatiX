import React, { useMemo, useState } from "react";
import { highlightSourceCode } from "../../lib/aiStudioSyntax";

type Props = {
  path: string;
  value: string;
  onChange: (value: string) => void;
  onScrollPositionChange?: (scrollTop: number) => void;
  ariaLabel: string;
  maxLength?: number;
};

export const SyntaxHighlightedEditor: React.FC<Props> = ({
  path,
  value,
  onChange,
  onScrollPositionChange,
  ariaLabel,
  maxLength = 180000,
}) => {
  const [scrollPosition, setScrollPosition] = useState({ top: 0, left: 0 });
  const highlighted = useMemo(() => highlightSourceCode(value, path), [value, path]);

  return (
    <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[#101217]">
      <pre
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-0 overflow-visible whitespace-pre p-4 text-left font-mono text-[11px] leading-6 text-slate-200"
        style={{ transform: 'translate(' + -scrollPosition.left + 'px,' + -scrollPosition.top + 'px)' }}
      >
        <code dangerouslySetInnerHTML={{ __html: highlighted }} />
      </pre>
      <textarea
        aria-label={ariaLabel}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          const next = { top: event.currentTarget.scrollTop, left: event.currentTarget.scrollLeft };
          setScrollPosition(next);
          onScrollPositionChange?.(next.top);
        }}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
        className="absolute inset-0 h-full w-full resize-none overflow-auto bg-transparent p-4 text-left font-mono text-[11px] leading-6 text-transparent caret-slate-100 outline-none selection:bg-indigo-500/40"
        style={{ WebkitTextFillColor: 'transparent', tabSize: 2 }}
        dir="ltr"
      />
    </div>
  );
};
