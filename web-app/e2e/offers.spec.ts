// W5.2 (DESIGN.md §6.8, §6.12) against the real API, with a buyer and a seller in two browsers, each a new
// customer: the buyer makes an offer from the listing (the breakdown as it's typed), the conversation
// opens with it; the seller sees the conversation arrive and the unread count go up, live, and opening it
// clears the count; the seller counters, the buyer sees it live and accepts, the seller sees that live,
// and only the buyer gets Proceed to Checkout, at the offer. Neither page is loaded again. Then: messages
// both ways, and blocking from the conversation's menu takes the conversation away.
import type { Page } from '@playwright/test';
import { signUpNewCustomer } from './support/accounts';
import { jodText } from './support/auctions';
import { expect, test } from './support/fixtures';
import { ASKING_FILS, chatsLink, fitsScreen, listFixed, liveUp, markPage, newSeller, samePage, sellerBrowser } from './support/offers';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

test('an offer, a counter and an accept, each seen by the other side live; the unread count goes up and clears', async ({
  page,
  browser,
  request,
  baseURL,
  lang,
  open,
  t,
  shot,
}, testInfo) => {
  test.setTimeout(120_000);
  const seller = await newSeller(request, 'Sami Seller');
  const listingId = await listFixed(request, seller.token, testInfo.project.name);
  // As the app's formatAmount: whole dinars as they are, otherwise all three decimals ("1.200").
  const amountText = (fils: number) => (fils % 1000 ? (fils / 1000).toFixed(3) : jodText(fils));
  const jod = (fils: number) => `${amountText(fils)} ${lang === 'ar' ? 'د.أ' : 'JOD'}`;
  const unread = (count: number) => t(count === 1 ? 'chats.unread_one' : 'chats.unread_other').replace('{{count}}', String(count));

  // The seller waits on the Chats page: nothing yet.
  const other = await sellerBrowser(browser, testInfo, baseURL!, seller.email);
  await other.goto(`/${lang}/chats`);
  await expect(other.getByText(t('chats.emptyTitle'))).toBeVisible();
  await liveUp(other);
  await markPage(other);

  // The buyer: from the listing to Make an Offer.
  await signUpNewCustomer(page, baseURL!, 'Lina Buyer');
  await open(`/${lang}/listing/${listingId}`);
  // The buy bar's on a phone, the listing column's on a computer (the other is hidden; the seller card's Chat link goes there too).
  const makeOffer = page.locator(`a[href="/${lang}/listing/${listingId}/offer"]:visible`, { hasText: t('product.makeOffer') }).first();
  await makeOffer.click();
  await expect(page).toHaveURL(`/${lang}/listing/${listingId}/offer`);
  await expect(page.getByRole('heading', { level: 1, name: t('offers.title') })).toBeVisible();
  const send = page.getByRole('button', { name: t('offers.sendOffer') });
  await expect(send).toBeDisabled();
  await expect(page.getByTestId('offer-breakdown')).toHaveCount(0);

  // The breakdown as it's typed: 40 + 3% (1.2) + 2 = 43.2 JOD.
  const amount = page.getByRole('textbox', { name: t('offers.offerAmount') });
  await expect(amount).toHaveAttribute('placeholder', jodText(ASKING_FILS));
  await amount.fill('40');
  const breakdown = page.getByTestId('offer-breakdown');
  await expect(breakdown).toContainText(jod(40_000));
  await expect(breakdown).toContainText(jod(1_200));
  await expect(breakdown).toContainText(jod(2_000));
  await expect(breakdown).toContainText(jod(43_200));
  if (isPhone(page)) await shot('W5.2-make-offer');

  // Send: the conversation opens, with the offer waiting for the seller.
  await send.click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/chats/[^/?]+$`));
  const chatId = page.url().split('/').pop()!;
  await expect(page.getByText(t('offers.offerSent'))).toBeVisible();
  const buyerCard = page.getByTestId('offer-card').last();
  await expect(buyerCard).toHaveAttribute('data-status', 'pending');
  await expect(buyerCard).toContainText(t('offers.waitingSeller'));
  await expect(buyerCard.getByRole('button')).toHaveCount(0);
  await liveUp(page);
  await markPage(page);

  // The seller, without reloading: the conversation arrives with 1 unread, on the row and the Chats link.
  const row = other.getByTestId(`chat-${chatId}`);
  await expect(row).toBeVisible();
  await expect(row).toContainText('Lina Buyer');
  await expect(row).toContainText(unread(1));
  await expectChatsCount(other, lang, unread(1), true);

  // Opening it shows the offer with the seller's buttons, and clears the count.
  await row.click();
  await expect(other).toHaveURL(`/${lang}/chats/${chatId}`);
  const sellerCard = other.getByTestId('offer-card').last();
  await expect(sellerCard).toContainText(t('offers.statusPending'));
  await expect(sellerCard.getByRole('button', { name: t('offers.accept') })).toBeVisible();
  await expect(sellerCard.getByRole('button', { name: t('offers.reject') })).toBeVisible();
  // The count clears: on the row (a computer shows the list beside the conversation) and the Chats link.
  await other.goto(`/${lang}/chats`);
  await expect(other.getByTestId(`chat-${chatId}`)).not.toContainText(unread(1));
  await expectChatsCount(other, lang, unread(1), false);
  await other.getByTestId(`chat-${chatId}`).click();
  await liveUp(other);
  await markPage(other);

  // The seller counters at 45: too little first (the app's message), then 45.
  await sellerCard.getByRole('button', { name: t('offers.counter') }).click();
  const counter = other.getByRole('textbox', { name: t('offers.counterPrice') });
  await counter.fill('40');
  await expect(counter).toHaveAccessibleDescription(t('validation.counterTooLow'));
  await expect(other.getByRole('button', { name: t('offers.sendCounter') })).toBeDisabled();
  await counter.fill('45');
  await other.getByRole('button', { name: t('offers.sendCounter') }).click();
  await expect(other.getByTestId('offer-card').last()).toContainText(t('offers.waitingBuyer'));

  // The buyer sees the counter live, and accepts it.
  const counterCard = page.getByTestId('offer-card').last();
  await expect(counterCard).toHaveAttribute('data-status', 'countered');
  await expect(counterCard).toContainText(t('offers.statusCountered').replace('{{amount}}', jod(45_000)));
  await expect(counterCard.getByRole('button', { name: t('offers.counter') })).toHaveCount(0);
  await fitsScreen(page);
  await shot('W5.2-chat');
  await counterCard.getByRole('button', { name: t('offers.acceptCounter').replace('{{amount}}', jod(45_000)) }).click();

  // Accepted, on both sides, live. Only the buyer checks out, at this offer.
  await expect(page.getByTestId('offer-card').last()).toHaveAttribute('data-status', 'accepted');
  const checkout = page.getByRole('link', { name: t('offers.proceedToCheckout') });
  await expect(checkout).toHaveAttribute('href', new RegExp(`^/${lang}/checkout/${listingId}\\?offer=`));
  await expect(other.getByTestId('offer-card').last()).toHaveAttribute('data-status', 'accepted');
  await expect(other.getByTestId('offer-card').last()).toContainText(t('offers.statusAccepted'));
  await expect(other.getByRole('link', { name: t('offers.proceedToCheckout') })).toHaveCount(0);

  expect(await samePage(page)).toBe(true);
  expect(await samePage(other)).toBe(true);
  await other.context().close();
});

test('messages both ways, live; blocking from the menu takes the conversation away', async ({ page, browser, request, baseURL, lang, open, t }, testInfo) => {
  test.skip(!['phone-ar', 'computer-en'].includes(testInfo.project.name), 'a phone in Arabic and a computer in English');
  test.setTimeout(120_000);
  const seller = await newSeller(request, 'Rami Seller');
  const listingId = await listFixed(request, seller.token, `${testInfo.project.name}-block`);

  // A guest is sent to sign in first, and back to the offer afterwards.
  await open(`/${lang}/listing/${listingId}/offer`);
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/listing/${listingId}/offer`)}`);

  await signUpNewCustomer(page, baseURL!, 'Huda Buyer');
  await open(`/${lang}/listing/${listingId}/offer`);
  await page.getByRole('textbox', { name: t('offers.offerAmount') }).fill('30');
  await page.getByRole('button', { name: t('offers.sendOffer') }).click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/chats/[^/?]+$`));
  const chatId = page.url().split('/').pop()!;
  await liveUp(page);

  const other = await sellerBrowser(browser, testInfo, baseURL!, seller.email);
  await other.goto(`/${lang}/chats/${chatId}`);
  await expect(other.getByTestId('offer-card').last()).toBeVisible();
  await liveUp(other);

  // The buyer writes; the seller sees it live (theirs at the start), and answers.
  const box = (p: Page) => p.getByRole('textbox', { name: t('chats.typeMessage') });
  await box(page).fill('Is it still available?');
  await page.getByRole('button', { name: t('chats.send'), exact: true }).click();
  await expect(box(page)).toHaveValue('');
  await expect(page.getByTestId('message').last()).toHaveAttribute('data-mine', 'true');
  const arrived = other.getByTestId('message').last();
  await expect(arrived).toContainText('Is it still available?');
  await expect(arrived).not.toHaveAttribute('data-mine', 'true');
  await box(other).fill('Yes, it is.');
  if (isPhone(other)) await other.getByRole('button', { name: t('chats.send'), exact: true }).click();
  else await box(other).press('Enter');
  await expect(page.getByTestId('message').last()).toContainText('Yes, it is.');

  // Nothing makes the page wider than the screen (the message box grows with its words, never sideways).
  await fitsScreen(page);
  await fitsScreen(other);

  // Block the seller from the menu: asked first, then the conversation is gone.
  await page.getByRole('button', { name: t('chats.options') }).click();
  await page.getByRole('button', { name: t('chats.block') }).click();
  const question = page.getByRole('dialog', { name: t('chats.blockTitle').replace('{{name}}', 'Rami Seller') });
  await expect(question).toContainText(t('chats.blockBody'));
  await question.getByRole('button', { name: t('chats.block') }).click();
  await expect(page).toHaveURL(`/${lang}/chats`);
  await expect(page.getByText(t('chats.blocked').replace('{{name}}', 'Rami Seller'))).toBeVisible();
  await expect(page.getByTestId(`chat-${chatId}`)).toHaveCount(0);
  await expect(page.getByText(t('chats.emptyTitle'))).toBeVisible();
  // Its old address says it's gone.
  await open(`/${lang}/chats/${chatId}`);
  await expect(page.getByTestId('chat-gone')).toContainText(t('web.chats.gone'));
  await other.context().close();
});

/**
 * The Chats count outside the list: the bottom bar's tab on a phone; on a computer the round button in the
 * corner, which isn't on the chats pages, so it's read on Home and the page comes back to the chats.
 */
async function expectChatsCount(page: Page, lang: string, count: string, shown: boolean) {
  if (isPhone(page)) {
    if (shown) await expect(chatsLink(page, lang)).toContainText(count);
    else await expect(chatsLink(page, lang)).not.toContainText(count);
    return;
  }
  await page.goto(`/${lang}`);
  const button = page.getByTestId('chat-button');
  if (shown) await expect(button).toContainText(count);
  else await expect(button).not.toContainText(count);
  await page.goto(`/${lang}/chats`);
}
