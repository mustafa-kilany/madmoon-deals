// Home's two banners (the refurbished store and Sell) turn over when the pointer rests on them or the
// keyboard reaches them (the owner, 2026-12-16): the back is the banner's real photo, full size, under
// a short line, and the way in exactly where the front has it, so the button holds still while the card
// turns around it (the owner, 2026-12-16). Its own named group, so only the card under the pointer turns.
//
// As flip cards are usually made: the link that catches the pointer never moves; the turning layer
// takes no pointer, so while it turns (in 3D it bulges past its edges) it can't take the hover from the
// card beside it. A short pause (150 ms) before turning, so a pointer crossing the card doesn't turn
// it; turning back starts at once. A slow, eased turn (900 ms). Only where a pointer can hover (Tailwind's hover variants are
// `@media (hover: hover)`), so a phone's tap opens the link and never flips; with less motion asked
// for, the flip is instant (app.css). The back repeats the link's words, so screen readers skip it.
import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function FlipCard({
  to,
  label,
  front,
  photo,
  backTitle,
  backCta,
  testId,
  frontClassName = '',
  className = '',
}: {
  to: string;
  /** The link's name for screen readers. */
  label: string;
  front: ReactNode;
  photo: string;
  backTitle: string;
  backCta: string;
  testId?: string;
  /** The front's background. */
  frontClassName?: string;
  className?: string;
}) {
  return (
    <Link
      to={to}
      prefetch="intent"
      aria-label={label}
      data-testid={testId}
      className={`group/flip block rounded-lg [perspective:1200px] active:scale-[0.99] ${className}`}
    >
      <span
        data-flip
        className="pointer-events-none relative grid size-full transition-transform delay-0 duration-800 ease-in-out will-change-transform [transform-style:preserve-3d] group-focus-visible/flip:delay-150 group-hover/flip:delay-150 group-focus-visible/flip:[transform:rotateY(180deg)] group-hover/flip:[transform:rotateY(180deg)]"
      >
        <span className={`flex overflow-hidden rounded-lg border border-brand-border [backface-visibility:hidden] ${frontClassName}`}>{front}</span>
        <span
          aria-hidden
          className="absolute inset-0 overflow-hidden rounded-lg [backface-visibility:hidden] [transform:rotateY(180deg)]"
        >
          <img src={photo} alt="" width={400} height={400} className="absolute inset-0 size-full object-cover" />
          {/* Dark at the start edge, where the words are, clearing toward the photo. */}
          <span className="absolute inset-0 bg-gradient-to-r from-brand-espresso/90 via-brand-espresso/60 to-brand-espresso/10 rtl:bg-gradient-to-l" />
          {/* The front's padding and its button's place: the title at the top, the button at the bottom. */}
          <span className="relative flex size-full flex-col items-start p-3 lg:p-4">
            <span className="max-w-[75%] font-heading-black text-lg leading-snug text-brand-on-primary lg:text-xl">{backTitle}</span>
            <span className="mt-auto pt-3">
              <span className="inline-flex min-h-11 items-center rounded-md bg-brand-primary-text px-4 font-sans-bold text-sm text-brand-on-primary">
                {backCta}
              </span>
            </span>
          </span>
        </span>
      </span>
    </Link>
  );
}
