import { strings } from '~/i18n';
import type { Route } from './+types/home';

// Placeholder until W3.2 (the real home page from the API).
export const meta = ({ params }: Route.MetaArgs) => {
  const t = strings(params.lang === 'en' ? 'en' : 'ar');
  return [{ title: t.common.appName }];
};

export default function Home({ params }: Route.ComponentProps) {
  const t = strings(params.lang === 'en' ? 'en' : 'ar');
  return (
    <main className="mx-auto max-w-7xl px-5 py-10">
      <h1 className="font-heading-black text-3xl">{t.common.appName}</h1>
      <p className="mt-3 text-brand-warmgray">{t.common.comingSoon}</p>
    </main>
  );
}
