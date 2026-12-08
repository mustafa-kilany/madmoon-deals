// Couriers on the website (PLAN.md W-D6, W7.4): with the seeded courier signed in, every page shows
// "Drivers use the Madmoon Deals app" with the app's Google Play link, except terms, privacy and
// support; the side menu has only the language and log out; log out works. A guest and a customer see
// the pages as they are.
import { API_URL, expect, test } from './support/fixtures';
import { signUpNewCustomer } from './support/accounts';
import { COURIER, COURIER_VIEWS, LOG_OUT_WAYS, isPhone } from './support/courier';

const GOOGLE_PLAY = 'https://play.google.com/store/apps/details?id=com.madmoondeals';

test('a courier sees “use the app” on every page but terms, privacy and support, and logs out', async ({ page, lang, t, open, shot, signIn }, testInfo) => {
  test.skip(!COURIER_VIEWS.includes(testInfo.project.name), 'the courier signs in at most 3 times a run (support/courier.ts)');
  test.setTimeout(90_000);
  /** Home's menu button on a phone, the top bar's account button on a computer. */
  const openMenu = async () => {
    const opener = isPhone(page) ? page.getByRole('button', { name: t('home.openMenu') }) : page.getByRole('button', { name: t('web.frame.account') });
    await opener.click();
    await expect(page.getByRole('dialog')).toBeVisible();
  };
  await signIn(COURIER);
  const notice = page.getByTestId('courier-notice');
  const noticeTitle = `${t('web.courier.title')} | ${t('common.appName')}`;

  // Every page: the notice instead, with the app's link, the pages a courier may open and log out.
  for (const path of ['/account', '/listing/mobiles-0', '/auctions', '/sell', '/orders', '/c/mobiles']) {
    await open(`/${lang}${path}`);
    await expect(notice, path).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 }), `${path}: one h1, the notice's`).toHaveText(t('web.courier.title'));
    await expect(notice.getByText(t('web.courier.body'))).toBeVisible();
    await expect(notice.getByRole('link', { name: t('web.courier.getApp') })).toHaveAttribute('href', GOOGLE_PLAY);
    const more = notice.getByRole('navigation', { name: t('web.courier.more') });
    await expect(more.getByRole('link')).toHaveText([t('sidebar.support'), t('legal.terms'), t('legal.privacy')]);
    await expect(notice.getByRole('button', { name: t('sidebar.logOut') })).toBeVisible();
    await expect(page, `${path}: the tab's title is the notice's`).toHaveTitle(noticeTitle);
    if (path === '/account') await shot('W7.4-notice');
  }

  // Home: the notice under the frame's header, whose greeting stays the page's one h1.
  await open(`/${lang}`);
  await expect(notice).toBeVisible();
  await expect(notice.getByRole('heading', { level: 2, name: t('web.courier.title') })).toBeVisible();
  await expect(page.locator('h1')).toHaveCount(1);
  // The frame without the shop: no bottom bar on a phone; no search or shop links on a computer.
  await expect(page.getByRole('navigation', { name: t('web.frame.tabs') })).toHaveCount(0);
  if (isPhone(page)) {
    // Home's phone header: no Saved and no bell; and no room kept at the bottom for a bar that isn't there.
    await expect(page.getByRole('banner').getByRole('link', { name: t('home.saved') })).toHaveCount(0);
    await expect(page.getByTestId('notification-bell')).toHaveCount(0);
    await expect(page.getByRole('banner').getByRole('link', { name: t('language.toggleLabel') })).toBeVisible();
    await expect(page.getByTestId('bottom-room')).toHaveCount(0);
  } else {
    const bar = page.getByRole('navigation', { name: t('web.frame.mainNav') });
    await expect(bar.getByRole('search')).toHaveCount(0);
    await expect(bar.getByRole('link', { name: t('tabs.sell') })).toHaveCount(0);
  }
  await shot('W7.4-home');

  // The side menu: only the language, and log out.
  await openMenu();
  const menu = page.getByRole('dialog');
  await expect(menu.getByText(t('courier.role'), { exact: true })).toBeVisible();
  await expect(menu.getByRole('navigation').getByRole('link')).toHaveText([t('language.toggleLabel')]);
  await expect(menu.getByRole('button', { name: t('sidebar.logOut') })).toBeVisible();
  await shot('W7.4-menu');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();

  // Terms, privacy and support open as they are.
  for (const [path, title] of [
    ['/legal/terms', null],
    ['/legal/privacy', null],
    ['/support', t('common.comingSoon')],
  ] as const) {
    await open(`/${lang}${path}`);
    await expect(page.getByRole('heading', { level: 1 }), path).toBeVisible();
    if (title) await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(notice, path).toHaveCount(0);
  }

  // Log out (one sign-in per view, so one way each): from the notice on a signed-in page, from the
  // notice on Home, from the menu on Home. Each ends on Home as a guest, with the shop back.
  const way = LOG_OUT_WAYS[testInfo.project.name]!;
  await open(`/${lang}${way.on}`);
  await expect(notice).toBeVisible();
  const loggedOut = page.waitForResponse(response => response.url() === `${API_URL}/auth/logout`);
  if (way.from === 'notice') {
    await notice.getByRole('button', { name: t('sidebar.logOut') }).click();
  } else {
    await openMenu();
    await page.getByRole('dialog').getByRole('button', { name: t('sidebar.logOut') }).click();
  }
  expect((await loggedOut).ok(), 'the server ends the session').toBe(true);
  await expect(page).toHaveURL(`/${lang}`);
  await expect(notice).toHaveCount(0);
  await expect(page).not.toHaveTitle(noticeTitle);
  if (isPhone(page)) await expect(page.getByRole('navigation', { name: t('web.frame.tabs') })).toBeVisible();
  else await expect(page.getByRole('navigation', { name: t('web.frame.mainNav') }).getByRole('search')).toBeVisible();
  // The move Home may still be settling (on Home the notice goes before it does), and a move closes the
  // menu: open it again until it stays.
  await expect(async () => {
    if (!(await page.getByRole('dialog').isVisible())) await openMenu();
    await expect(page.getByRole('dialog').getByText(t('sidebar.browsingAsGuest'))).toBeVisible({ timeout: 1_000 });
    await expect(page.getByRole('dialog').getByRole('link', { name: t('sidebar.signIn') })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(notice).toHaveCount(0);
  await open(`/${lang}/account`);
  await expect(page).toHaveURL(new RegExp(`/${lang}/account/sign-in`));
});

test('a guest and a customer see the pages, not the notice', async ({ page, lang, t, open, baseURL }) => {
  for (const path of ['', '/listing/mobiles-0']) {
    await open(`/${lang}${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByTestId('courier-notice')).toHaveCount(0);
  }
  await signUpNewCustomer(page, baseURL!, 'Rami');
  for (const path of ['', '/account']) {
    await open(`/${lang}${path}`);
    // Once the page knows who this is (/me), it is still the page.
    await expect(page.getByText(/Rami/).first()).toBeAttached();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByTestId('courier-notice')).toHaveCount(0);
  }
  if (isPhone(page)) await expect(page.getByRole('navigation', { name: t('web.frame.tabs') })).toBeVisible();
  else await expect(page.getByRole('navigation', { name: t('web.frame.mainNav') }).getByRole('search')).toBeVisible();
});
