// What a courier account sees instead of a page (PLAN.md W-D6, W7.4): drivers work on the road from the
// phone app (the deliveries, the pickup and drop-off, the buyer's PIN), so the website sends them there,
// with the app's Google Play link, the pages they may still open (support, terms, privacy) and Log out.
// On Home the frame's header already has the page's h1 (the greeting), so the notice's title is an h2
// there and the page keeps one h1. The tab's title is the notice's, not the page's underneath.
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { iconSize } from '@app/theme/spacing';
import { Icon } from '~/components/icons/Icon';
import { useWordsLang } from '~/hooks/useLang';
import { useLogOut } from '~/hooks/useLogOut';
import { frameFor } from '~/lib/frame';
import { urls } from '~/lib/urls';
import { GOOGLE_PLAY_URL } from './courier';

const smallLink = 'inline-flex min-h-11 items-center rounded-lg px-2 font-sans-semibold text-sm text-brand-primary-text hover:underline';

export function CourierNotice() {
  const { t } = useTranslation();
  const lang = useWordsLang();
  const { pathname } = useLocation();
  const logOut = useLogOut();
  const Title = frameFor(pathname).homeHeader ? 'h2' : 'h1';
  return (
    <section
      data-testid="courier-notice"
      aria-labelledby="courier-notice-title"
      className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center gap-4 px-5 py-10 text-center"
    >
      {/* React puts it in <head>, before the page's own title, and takes it away when the notice goes. */}
      <title>{`${t('web.courier.title')} | ${t('common.appName')}`}</title>
      <span className="flex size-20 items-center justify-center rounded-full bg-brand-lightgray text-brand-primary-text">
        <Icon name="Truck" size={40} />
      </span>
      <p className="flex items-center gap-1 font-sans-bold text-sm text-brand-primary-text">{t('courier.role')}</p>
      <Title id="courier-notice-title" className="font-heading-black text-2xl text-brand-espresso">
        {t('web.courier.title')}
      </Title>
      <p className="text-base text-brand-warmgray">{t('web.courier.body')}</p>
      <a
        href={GOOGLE_PLAY_URL}
        rel="noopener noreferrer"
        className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-primary-text py-4 font-sans-bold text-lg text-brand-on-primary shadow-lg shadow-brand-primary/20 hover:brightness-95 active:scale-[0.98]"
      >
        <Icon name="Smartphone" size={iconSize.nav} />
        {t('web.courier.getApp')}
      </a>
      <button
        type="button"
        onClick={() => void logOut(lang)}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-lightgray py-4 font-sans-bold text-brand-espresso hover:bg-brand-muted active:bg-brand-muted"
      >
        {t('sidebar.logOut')}
      </button>
      <nav aria-label={t('web.courier.more')} className="flex flex-wrap justify-center gap-x-2">
        <Link to={urls.support(lang)} className={smallLink}>
          {t('sidebar.support')}
        </Link>
        <Link to={urls.legal(lang, 'terms')} className={smallLink}>
          {t('legal.terms')}
        </Link>
        <Link to={urls.legal(lang, 'privacy')} className={smallLink}>
          {t('legal.privacy')}
        </Link>
      </nav>
    </section>
  );
}
