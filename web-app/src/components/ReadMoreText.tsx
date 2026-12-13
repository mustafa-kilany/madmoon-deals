// The app's frontend/src/components/ReadMoreText.tsx: long text cut to a few lines with "Read more" /
// "Show less" (a listing's description). Short text shows whole, with no link. Text people typed reads
// in its own direction (dir="auto").
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const clamp = { 3: 'line-clamp-3', 5: 'line-clamp-5' } as const;

type ReadMoreTextProps = {
  text: string;
  /** Lines shown while cut. */
  lines?: keyof typeof clamp;
  className?: string;
};

export function ReadMoreText({ text, lines = 5, className = '' }: ReadMoreTextProps) {
  const { t } = useTranslation();
  const box = useRef<HTMLParagraphElement>(null);
  const [long, setLong] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // Is there more than fits? Measured once the page has laid the text out (and again if it changes).
  useEffect(() => {
    const element = box.current;
    if (element && !expanded) setLong(element.scrollHeight > element.clientHeight + 1);
  }, [text, expanded]);

  return (
    <div>
      <p ref={box} dir="auto" className={`whitespace-pre-line ${expanded ? '' : clamp[lines]} ${className}`}>
        {text}
      </p>
      {(long || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}
          className="mt-1 flex min-h-11 items-center font-sans-bold text-sm text-brand-primary-text hover:underline"
        >
          {t(expanded ? 'common.showLess' : 'common.readMore')}
        </button>
      )}
    </div>
  );
}
