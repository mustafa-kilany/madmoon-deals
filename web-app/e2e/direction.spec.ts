// Text people typed, cut to one or two lines, on an Arabic page (DESIGN.md §5): an English title or name
// runs left to right in its own line, so it's cut at its end ("Offer train qa…"), never at its beginning
// ("…train qa-sold 1x7h9"). Checked on every line that cuts a listing's title: a card in search, the
// chats list and a conversation, the offer page, checkout, an order and a sale. Arabic views only.
import type { Page } from '@playwright/test';
import { API_URL, expect, test } from './support/fixtures';
import { listFixed, newSeller, sellerBrowser } from './support/offers';

/** The direction of every line on the page that cuts its text and holds this text: all left to right. */
async function cutAtTheEnd(page: Page, text: string, where: string) {
  const directions = () =>
    page.evaluate(
      text =>
        [...document.querySelectorAll<HTMLElement>('body *')]
          .filter(el => {
            const style = getComputedStyle(el);
            return (style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none') && !!el.textContent?.includes(text);
          })
          .map(el => getComputedStyle(el).direction),
      text,
    );
  await expect.poll(async () => (await directions()).length, { message: `${where}: a cut line with the title`, timeout: 15_000 }).toBeGreaterThan(0);
  const found = await directions();
  expect(found, `${where}: the title runs left to right`).toEqual(found.map(() => 'ltr'));
}

test('an English title on an Arabic page is cut at its end, wherever it is cut', async ({ browser, request, baseURL, lang }, testInfo) => {
  test.skip(lang !== 'ar', 'an English title on an Arabic page');
  test.setTimeout(120_000);
  const seller = await newSeller(request, 'Dir Seller');
  const open = await listFixed(request, seller.token, `dir-open-${testInfo.project.name}`);
  const sold = await listFixed(request, seller.token, `dir-sold-${testInfo.project.name}`);
  const buyer = await newSeller(request, 'Dir Buyer');
  const headers = { Authorization: `Bearer ${buyer.token}` };
  const titleOf = async (id: string) => ((await (await request.get(`${API_URL}/listings/${id}`)).json()) as { title: { ar: string } }).title.ar;
  const openTitle = await titleOf(open);
  const soldTitle = await titleOf(sold);

  const offered = await request.post(`${API_URL}/listings/${open}/offers`, { headers, data: { amountFils: 40_000 } });
  expect(offered.ok(), 'the offer').toBe(true);
  const { chatId } = (await offered.json()) as { chatId: string };
  const ordered = await request.post(`${API_URL}/orders`, {
    headers,
    data: { listingId: sold, delivery: { name: 'Rami', phone: '0791234567', cityId: 'salt', address: 'Main St, building 2' } },
  });
  const { id: orderId } = (await ordered.json()) as { id: string };
  expect((await request.post(`${API_URL}/orders/${orderId}/pay`, { headers, data: { cardToken: 'mock_visa_4242' } })).ok(), 'paying').toBe(true);

  const page = await sellerBrowser(browser, testInfo, baseURL!, buyer.email);
  for (const [where, path, title] of [
    ['search', `/${lang}/search?q=${encodeURIComponent(openTitle)}`, openTitle],
    ['chats', `/${lang}/chats`, openTitle],
    ['conversation', `/${lang}/chats/${chatId}`, openTitle],
    ['offer', `/${lang}/listing/${open}/offer`, openTitle],
    ['checkout', `/${lang}/checkout/${open}`, openTitle],
    ['order', `/${lang}/orders/${orderId}`, soldTitle],
  ] as const) {
    await page.goto(path);
    await cutAtTheEnd(page, title, where);
  }
  await page.context().close();

  const sellerPage = await sellerBrowser(browser, testInfo, baseURL!, seller.email);
  await sellerPage.goto(`/${lang}/sales`);
  await cutAtTheEnd(sellerPage, soldTitle, 'sales');
  await sellerPage.context().close();
});
