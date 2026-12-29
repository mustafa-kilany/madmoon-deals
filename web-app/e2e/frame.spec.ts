// The frame around every page (PLAN.md W3.1, DESIGN.md §3.3, the board's frame contract §4): the top
// bar on a computer, Home's header and the bottom bar on a phone, the side menu, the footer, the skip
// link, the loading bar, the focus after a move, and the language switch that keeps the page.
import type { Page } from '@playwright/test';
import { API_URL, expect, test } from './support/fixtures';
import { signUpNewCustomer } from './support/frame';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

test('the bottom bar shows on a phone and not on a computer, the top bar the other way round', async ({ page, lang, open, t }) => {
  await open(`/${lang}`);
  const bottomBar = page.getByRole('navigation', { name: t('web.frame.tabs') });
  const topBar = page.getByRole('navigation', { name: t('web.frame.mainNav') });
  if (isPhone(page)) {
    await expect(bottomBar).toBeVisible();
    await expect(topBar).toBeHidden();
    for (const tab of ['tabs.home', 'tabs.auctions', 'tabs.sell', 'tabs.chats', 'tabs.profile']) {
      await expect(bottomBar.getByRole('link', { name: t(tab) })).toBeVisible();
    }
    await expect(bottomBar.getByRole('link', { name: t('tabs.home') })).toHaveAttribute('aria-current', 'page');
  } else {
    await expect(topBar).toBeVisible();
    await expect(bottomBar).toBeHidden();
    for (const link of ['tabs.auctions', 'sidebar.refurbished', 'home.saved']) {
      await expect(topBar.getByRole('link', { name: t(link) })).toBeVisible();
    }
    // Chats is the round button in the corner, and Sell is Home's card and the side menu's: neither is a
    // top-bar link (the owner, 2026-12-16).
    await expect(topBar.getByRole('link', { name: t('tabs.chats') })).toHaveCount(0);
    await expect(topBar.getByRole('link', { name: t('tabs.sell') })).toHaveCount(0);
    await expect(topBar.getByRole('searchbox')).toHaveAttribute('placeholder', t('home.searchPlaceholder'));
  }
  // The bottom bar is on the four tabs only, and never on a computer.
  await open(`/${lang}/c/mobiles`);
  await expect(bottomBar).toBeHidden();
  await open(`/${lang}/auctions`);
  if (isPhone(page)) await expect(bottomBar).toBeVisible();
  else await expect(bottomBar).toBeHidden();
});

test("Home's greeting is its one h1: in the header on a phone, for screen readers on a computer", async ({ page, lang, open, t }) => {
  await open(`/${lang}`);
  const greeting = page.getByRole('heading', { level: 1, name: t('home.welcome'), exact: true });
  await expect(greeting).toHaveCount(1);
  if (isPhone(page)) {
    await expect(page.getByRole('banner').filter({ has: greeting })).toBeVisible();
    await expect(greeting).toBeVisible();
  } else {
    await expect(greeting).toHaveClass(/lg:sr-only/);
    expect(await greeting.evaluate(element => getComputedStyle(element).position)).toBe('absolute');
  }
});

test('a guest’s frame never asks for signed-in data, and offers sign-in in the menu', async ({ page, lang, open, t }) => {
  const privateReads: string[] = [];
  page.on('request', request => {
    if (/\/v1\/(chats|me\/notifications)/.test(request.url())) privateReads.push(request.url());
  });
  await open(`/${lang}`);
  await expect(page.getByTestId('notification-bell')).toHaveCount(0);
  await openMenu(page, t);
  const menu = page.getByRole('dialog');
  await expect(menu.getByRole('heading', { name: t('sidebar.guest') })).toBeVisible();
  await expect(menu.getByRole('link', { name: t('sidebar.signIn') })).toHaveAttribute('href', `/${lang}/account/sign-in?next=%2F${lang}`);
  expect(privateReads).toEqual([]);
});

test('the menu opens from the right in Arabic and from the left in English, and closes with Esc', async ({ page, lang, open, t, shot }) => {
  await open(`/${lang}`);
  const opener = await openMenu(page, t);
  const menu = page.getByRole('dialog');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link', { name: t('sidebar.myPurchases') })).toBeVisible();
  const width = page.viewportSize()!.width;
  // Once it has slid in: against the start edge (DESIGN.md §3.3).
  await expect
    .poll(async () => {
      const box = (await menu.boundingBox())!;
      return lang === 'ar' ? Math.round(width - (box.x + box.width)) : Math.round(box.x);
    })
    .toBe(0);
  const box = (await menu.boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(320);
  // The focus is inside while it's open.
  expect(await menu.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await shot('W3.1-sidebar');

  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(opener).toBeFocused();
});

test('signed in: the name in the greeting and the menu, the bell, and log out', async ({ page, lang, open, t, baseURL }) => {
  await signUpNewCustomer(page, baseURL!, 'Ahmad');
  await open(`/${lang}`);
  await expect(page.getByRole('heading', { level: 1, name: t('home.welcomeUser').replace('{{name}}', 'Ahmad') })).toHaveCount(1);
  await expect(page.getByTestId('notification-bell').locator('visible=true')).toHaveCount(1);
  await openMenu(page, t);
  const menu = page.getByRole('dialog');
  await expect(menu.getByRole('heading', { name: 'Ahmad' })).toBeVisible();
  const where = () => page.evaluate(() => (history.state as { key?: string } | null)?.key);
  const before = await where();
  const ended = page.waitForResponse(answer => answer.url() === `${API_URL}/auth/logout` && answer.request().method() === 'POST');
  await menu.getByRole('button', { name: t('sidebar.logOut') }).click();
  await expect(menu).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: t('home.welcome'), exact: true })).toHaveCount(1);
  await expect(page.getByTestId('notification-bell')).toHaveCount(0);
  // Already on Home, log-out doesn't move (hooks/useLogOut.ts): a move, even to the same address, is a
  // new location, which closes the menu. So a menu opened straight after stays open.
  await openMenu(page, t);
  await expect(menu.getByRole('link', { name: t('sidebar.signIn') })).toBeVisible();
  await page.waitForTimeout(1_500);
  await expect(menu).toBeVisible();
  expect(await where(), 'the same location').toBe(before);
  await page.keyboard.press('Escape');
  // The API was told on the click (hooks/useLogOut.ts): once it has answered, the session is over there.
  expect((await ended).ok()).toBe(true);
  expect((await page.request.get(`${API_URL}/me`)).status()).toBe(401);
});

test('the language switch on /ar/c/mobiles?sort=price_asc lands on /en/c/mobiles?sort=price_asc', async ({ page, lang, open, t }) => {
  await open(`/${lang}/c/mobiles?sort=price_asc`);
  const other = lang === 'ar' ? 'en' : 'ar';
  // A computer: the top bar's pill. A phone: the footer (each page's own header comes with its task).
  const link = isPhone(page)
    ? page.getByRole('contentinfo').getByRole('link', { name: t('web.otherLanguage') })
    : page.getByRole('navigation', { name: t('web.frame.mainNav') }).getByRole('link', { name: t('language.toggleLabel') });
  await link.click();
  await expect(page).toHaveURL(`/${other}/c/mobiles?sort=price_asc`);
  await expect(page.locator('html')).toHaveAttribute('lang', other);
  await expect(page.locator('html')).toHaveAttribute('dir', other === 'ar' ? 'rtl' : 'ltr');
});

test('the language pill on Home opens Home in the other language', async ({ page, lang, open, t }) => {
  await open(`/${lang}`);
  await page.getByRole('link', { name: t('language.toggleLabel') }).locator('visible=true').click();
  const other = lang === 'ar' ? 'en' : 'ar';
  await expect(page).toHaveURL(new RegExp(`/${other}$`));
  await expect(page.locator('html')).toHaveAttribute('lang', other);
});

test('Tab reaches every link in order, each with a visible ring', async ({ page, lang, open, t, shot }) => {
  await open(`/${lang}`);
  await shot('W3.1-home');
  const footerEmail = (await (await page.request.get(`${API_URL}/legal`)).json()).supportEmail as string;
  // The frame's stops before the page and after it; the page's own (Home's search pill, tiles, …) are
  // W3.2's, so here they only need to be in between, each with its ring.
  const [before, after] = isPhone(page)
    ? [
        [t('web.frame.skipToContent'), t('home.openMenu'), t('home.saved'), t('language.toggleLabel')],
        [
          // The footer, then the bottom bar.
          t('common.appName'),
          t('legal.terms'),
          t('legal.privacy'),
          `${t('web.frame.contactUs')} ${footerEmail}`,
          t('web.otherLanguage'),
          t('tabs.home'),
          t('tabs.auctions'),
          t('tabs.sell'),
          t('tabs.chats'),
          t('tabs.profile'),
        ],
      ]
    : [
        [
          t('web.frame.skipToContent'),
          t('web.frame.business'), // W10: the strip above the top bar, a computer's only
          t('common.appName'),
          t('home.searchPlaceholder'),
          t('tabs.auctions'),
          t('sidebar.refurbished'),
          t('home.saved'),
          t('web.frame.myActivity'),
          t('web.frame.account'),
          t('language.toggleLabel'),
        ],
        // The footer, then the round Chats button in the corner.
        [t('common.appName'), t('legal.terms'), t('legal.privacy'), `${t('web.frame.contactUs')} ${footerEmail}`, t('web.otherLanguage'), t('tabs.chats')],
      ];
  const reached: string[] = [];
  let inPage = 0;
  const next = async () => {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement;
      const name = (element.getAttribute('aria-label') ?? element.getAttribute('placeholder') ?? element.textContent ?? '').replace(/\s+/g, ' ').trim();
      // A field shows its ring on its box (the label around it).
      const ringOn = element.tagName === 'INPUT' ? element.closest('label')! : element;
      const style = getComputedStyle(ringOn);
      const box = ringOn.getBoundingClientRect();
      return {
        name,
        inPage: !!element.closest('main'),
        ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
        shown: box.width > 0 && box.height > 0,
      };
    });
    expect(focused.ring, `a ring on "${focused.name}"`).toBe(true);
    expect(focused.shown, `"${focused.name}" is on the screen`).toBe(true);
    return focused;
  };
  for (let i = 0; i < before.length; i++) reached.push((await next()).name);
  let focused = await next();
  for (; focused.inPage && inPage < 80; inPage++) focused = await next();
  expect(inPage, 'the page has stops of its own').toBeGreaterThan(0);
  reached.push(focused.name);
  for (let i = 1; i < after.length; i++) reached.push((await next()).name);
  expect(reached).toEqual([...before, ...after]);
});

test('skip to content moves the focus to the page', async ({ page, lang, open, t }) => {
  await open(`/${lang}`);
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: t('web.frame.skipToContent') });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();
});

test('after a move, the new page’s heading takes the focus, and the loading bar shows while it loads', async ({ page, lang, open, t }) => {
  await open(`/${lang}/auctions`);
  // The next page's data takes a moment: the thin bar shows meanwhile.
  const pageData = /\.data(\?|$)/;
  await page.route(pageData, async route => {
    await new Promise(done => setTimeout(done, 800));
    await route.continue();
  });
  const home = isPhone(page)
    ? page.getByRole('navigation', { name: t('web.frame.tabs') }).getByRole('link', { name: t('tabs.home') })
    : page.getByRole('navigation', { name: t('web.frame.mainNav') }).getByRole('link', { name: t('common.appName') });
  await home.click();
  const bar = page.getByRole('progressbar', { name: t('web.loading') });
  await expect(bar).toBeVisible();
  await expect(page).toHaveURL(`/${lang}`);
  await expect(bar).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: t('home.welcome'), exact: true })).toBeFocused();

  // And to a page without data of its own: its heading too.
  await page.unroute(pageData);
  const auctions = isPhone(page)
    ? page.getByRole('navigation', { name: t('web.frame.tabs') }).getByRole('link', { name: t('tabs.auctions') })
    : page.getByRole('navigation', { name: t('web.frame.mainNav') }).getByRole('link', { name: t('tabs.auctions') });
  await auctions.click();
  await expect(page).toHaveURL(`/${lang}/auctions`);
  await expect(page.getByRole('heading', { level: 1, name: t('screens.auctions') })).toBeFocused();
});

test('the computer’s search field opens the search page', async ({ page, lang, open }) => {
  test.skip(isPhone(page), 'the phone searches from Home’s pill and the search page (W3.2, W3.3)');
  await open(`/${lang}`);
  const field = page.getByRole('searchbox');
  await field.fill('iPhone 14');
  await field.press('Enter');
  await expect(page).toHaveURL(`/${lang}/search?q=iPhone+14`);
  await expect(field).toHaveValue('iPhone 14');
  // On the search page, typing replaces q in the address (no new history entry).
  await field.fill('Galaxy');
  await expect(page).toHaveURL(`/${lang}/search?q=Galaxy`);
  await page.goBack();
  await expect(page).toHaveURL(`/${lang}`);
});

test('on a phone, Home’s search pill opens the search page with its field focused, not the heading', async ({ page, lang, open, t }) => {
  test.skip(!isPhone(page), 'a computer searches from the top bar (the test above)');
  await open(`/${lang}`);
  await page.getByRole('link', { name: t('home.searchPlaceholder') }).click();
  await expect(page).toHaveURL(`/${lang}/search`);
  // The search page focuses its field; the frame's focus-the-heading after a move leaves it there.
  await expect(page.getByRole('main').getByRole('searchbox', { name: t('search.label') })).toBeFocused();
});

test('the footer is on browsing pages, not on chats; the support email is the API’s', async ({ page, lang, open, baseURL }) => {
  await open(`/${lang}/legal/terms`);
  const footer = page.getByRole('contentinfo');
  await expect(footer).toBeVisible();
  const legal = await (await page.request.get(`${API_URL}/legal`)).json();
  await expect(footer.getByRole('link', { name: new RegExp(legal.supportEmail) })).toHaveAttribute('href', `mailto:${legal.supportEmail}`);
  await signUpNewCustomer(page, baseURL!, 'Sara');
  await open(`/${lang}/chats`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(footer).toHaveCount(0);
});

test('an address that doesn’t exist: 404, the words and the way home', async ({ page, lang, t, allowProblem }) => {
  allowProblem(/status of 404/);
  const answer = await page.goto(`/${lang}/no-such-page`);
  expect(answer?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: t('web.notFound') })).toBeVisible();
  await expect(page.getByRole('link', { name: t('web.goHome') })).toHaveAttribute('href', `/${lang}`);
});

test('at 1280 px the top bar fits: nothing scrolls sideways and the language switch is on screen', async ({ page, baseURL, lang, open, t }) => {
  test.skip(isPhone(page), 'the top bar is a computer’s');
  await page.setViewportSize({ width: 1280, height: 800 });
  await signUpNewCustomer(page, baseURL!, 'Wide Check');
  for (const path of [`/${lang}`, `/${lang}/listing/mobiles-0`, `/${lang}/account`, `/${lang}/sell`]) {
    await open(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth, `${path} scrolls sideways`).toBeLessThanOrEqual(clientWidth);
    const pill = page.getByRole('navigation', { name: t('web.frame.mainNav') }).getByRole('link', { name: t('language.toggleLabel') });
    const box = (await pill.boundingBox())!;
    expect(box.x, `${path}: the language switch starts on screen`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${path}: the language switch ends on screen`).toBeLessThanOrEqual(clientWidth);
    // The search field gives way, but stays wide enough to use.
    const search = (await page.getByRole('navigation', { name: t('web.frame.mainNav') }).getByRole('search').boundingBox())!;
    expect(search.width, `${path}: the search field's width`).toBeGreaterThanOrEqual(160);
  }
});

/** Home's menu button on a phone, the top bar's account button on a computer: both open the side menu. */
async function openMenu(page: Page, t: (key: string) => string) {
  const opener = isPhone(page) ? page.getByRole('button', { name: t('home.openMenu') }) : page.getByRole('button', { name: t('web.frame.account') });
  await opener.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  return opener;
}

test('a computer reaches Chats by the round button in the bottom corner, on the end side; a phone by the bottom bar', async ({ page, baseURL, lang, open, t }) => {
  await open(`/${lang}`);
  const button = page.getByTestId('chat-button');
  if (isPhone(page)) {
    await expect(button).toBeHidden();
    return;
  }
  await expect(button).toBeVisible();
  await expect(button).toHaveAccessibleName(t('tabs.chats'));
  // Fixed in the bottom corner on the end side: the right in English, the left in Arabic.
  const box = (await button.boundingBox())!;
  const view = page.viewportSize()!;
  expect(view.height - (box.y + box.height), 'from the bottom').toBeLessThanOrEqual(32);
  const fromEnd = lang === 'ar' ? box.x : view.width - (box.x + box.width);
  expect(fromEnd, 'from the end side').toBeLessThanOrEqual(32);
  await page.mouse.wheel(0, 1500);
  await expect(button).toBeInViewport();
  // A guest is asked to sign in first; the button isn't on the chats pages themselves.
  await button.click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/account/sign-in\\?next=%2F${lang}%2Fchats`));
  // A new customer, not the demo buyer: the test API allows 10 sign-ins per email per 15 minutes.
  await signUpNewCustomer(page, baseURL!, 'Chat Corner');
  await open(`/${lang}/chats`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(button).toHaveCount(0);
});
