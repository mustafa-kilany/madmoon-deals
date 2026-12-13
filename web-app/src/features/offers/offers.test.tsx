// @vitest-environment jsdom
// Offers and chats (PLAN.md W5.2, DESIGN.md §6.8, §6.12): the buttons on an offer follow the turn (the
// seller answers a pending offer, the buyer a counter, only the buyer checks out, only the newest message
// about an offer has buttons); a counter must be above the offer; nothing is answered before the server
// says so; the offer form's breakdown and Send; the chat list; read marks; Enter sends on a computer.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessage, ChatThread, Offer, User } from '@app/lib/types';
import { getQueryClient, queryKeys } from '~/api/queryClient';
import { useSessionStore } from '~/stores/session';
import { useToastStore } from '~/stores/toast';
import { renderIn, wordsIn } from '~/test/render';
import { ChatsPage } from './ChatsPage';
import { actionableMessages } from './components/Conversation';
import { isMyTurn, OfferCard } from './components/OfferCard';

const en = wordsIn('en');
const BUYER = 'user-buyer';
const SELLER = 'user-seller';

const offer = (extra: Partial<Offer> = {}): Offer => ({
  id: 'offer-1',
  itemId: 'listing-1',
  itemTitle: { ar: 'قطار', en: 'Train' },
  itemImageUrl: 'https://example.com/a.jpg',
  buyerId: BUYER,
  buyerName: 'Lina',
  sellerId: SELLER,
  sellerName: 'Sami',
  amountFils: 40_000,
  status: 'pending',
  createdAt: Date.now() - 60_000,
  ...extra,
});

const message = (id: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  chatId: 'chat-1',
  senderId: BUYER,
  senderName: 'Lina',
  text: `Message ${id}`,
  createdAt: Date.now() - 30_000,
  ...extra,
});

const thread = (extra: Partial<ChatThread> = {}): ChatThread => ({
  id: 'chat-1',
  itemId: 'listing-1',
  itemTitle: { ar: 'قطار', en: 'Train' },
  itemImageUrl: 'https://example.com/a.jpg',
  otherPartyId: SELLER,
  otherPartyName: 'Sami',
  lastMessage: 'Is it still available?',
  updatedAt: Date.now() - 10_000,
  unreadCount: 0,
  ...extra,
});

const signedInAs = (id: string) =>
  useSessionStore.setState({ status: 'signedIn', user: { id, name: 'Me', role: 'customer' } as unknown as User, hint: null });

let posted: { url: string; body: unknown }[];
let answers: Record<string, () => Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const iso = <T extends { createdAt: number }>(x: T) => ({ ...x, createdAt: new Date(x.createdAt).toISOString() });

beforeEach(() => {
  posted = [];
  answers = {};
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url).pathname.replace(/^\/v1/, '');
      if (init?.method === 'POST') posted.push({ url: path, body: init.body ? JSON.parse(String(init.body)) : undefined });
      const answer = answers[`${init?.method ?? 'GET'} ${path}`];
      return answer ? answer() : new Response(null, { status: 204 });
    }),
  );
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('1024'), addEventListener() {}, removeEventListener() {} }));
  useToastStore.setState({ toasts: [] });
});

afterEach(() => {
  cleanup();
  getQueryClient().clear();
  vi.unstubAllGlobals();
});

describe('whose turn', () => {
  it('the seller answers a pending offer, the buyer a counter; nobody answers a finished one', () => {
    expect(isMyTurn(offer(), SELLER)).toBe(true);
    expect(isMyTurn(offer(), BUYER)).toBe(false);
    expect(isMyTurn(offer({ status: 'countered', counterAmountFils: 45_000 }), BUYER)).toBe(true);
    expect(isMyTurn(offer({ status: 'countered', counterAmountFils: 45_000 }), SELLER)).toBe(false);
    for (const status of ['accepted', 'rejected'] as const) {
      expect(isMyTurn(offer({ status }), SELLER)).toBe(false);
      expect(isMyTurn(offer({ status }), BUYER)).toBe(false);
    }
    expect(isMyTurn(offer(), undefined)).toBe(false);
  });

  it('only the newest message about each offer carries its buttons', () => {
    const first = offer();
    const later = offer({ id: 'offer-2' });
    const shown = actionableMessages([
      message('m1', { offer: first }),
      message('m2'),
      message('m3', { offer: later }),
      message('m4', { offer: { ...first, status: 'countered', counterAmountFils: 45_000 } }),
    ]);
    expect([...shown].sort()).toEqual(['m3', 'm4']);
  });
});

describe('the offer card', () => {
  const card = (o: Offer, myId: string, showActions = true) => renderIn('en', <OfferCard offer={o} myId={myId} showActions={showActions} />);

  it('the seller of a pending offer gets Accept, Reject and Counter; the buyer only waits', () => {
    card(offer(), SELLER);
    expect(screen.getByText(en('offers.statusPending'))).toBeTruthy();
    for (const name of ['offers.accept', 'offers.reject', 'offers.counter'] as const) expect(screen.getByRole('button', { name: en(name) })).toBeTruthy();
    cleanup();
    card(offer(), BUYER);
    expect(screen.getByText(en('offers.waitingSeller'))).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('an older message about the offer shows its state but no buttons', () => {
    card(offer(), SELLER, false);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('the buyer answers a counter: Accept at the counter price, or Reject; no Counter', () => {
    card(offer({ status: 'countered', counterAmountFils: 45_000 }), BUYER);
    expect(screen.getByText(en('offers.statusCountered', { amount: '45 JOD' }))).toBeTruthy();
    expect(screen.getByRole('button', { name: en('offers.acceptCounter', { amount: '45 JOD' }) })).toBeTruthy();
    expect(screen.getByRole('button', { name: en('offers.reject') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: en('offers.counter') })).toBeNull();
  });

  it('a counter must be above the offer: the app’s message, and Send counter stays off', async () => {
    answers['POST /offers/offer-1/respond'] = () => json(iso(offer({ status: 'countered', counterAmountFils: 45_000 })));
    card(offer(), SELLER);
    fireEvent.click(screen.getByRole('button', { name: en('offers.counter') }));
    const field = screen.getByRole('textbox', { name: en('offers.counterPrice') });
    expect(field.getAttribute('dir')).toBe('ltr');
    const send = screen.getByRole('button', { name: en('offers.sendCounter') }) as HTMLButtonElement;
    for (const typed of ['40', '39.5', 'abc']) {
      fireEvent.change(field, { target: { value: typed } });
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(document.getElementById(field.getAttribute('aria-describedby')!)?.textContent).toBe(en('validation.counterTooLow'));
      expect(send.disabled).toBe(true);
      fireEvent.submit(field.closest('form')!);
    }
    expect(posted).toEqual([]);
    fireEvent.change(field, { target: { value: '45' } });
    expect(send.disabled).toBe(false);
    fireEvent.click(send);
    await waitFor(() => expect(posted).toEqual([{ url: '/offers/offer-1/respond', body: { status: 'countered', counterAmountFils: 45_000 } }]));
  });

  it('accepting waits for the server: the card changes only when the chat is read again', async () => {
    let answer!: (r: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        posted.push({ url: new URL(url).pathname.replace(/^\/v1/, ''), body: JSON.parse(String(init?.body)) });
        return new Promise<Response>(resolve => (answer = resolve));
      }),
    );
    card(offer(), SELLER);
    fireEvent.click(screen.getByRole('button', { name: en('offers.accept') }));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]!.body).toEqual({ status: 'accepted' });
    // Still pending on screen, and Reject is off while it's sent.
    expect(screen.getByText(en('offers.statusPending'))).toBeTruthy();
    expect((screen.getByRole('button', { name: en('offers.reject') }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => answer(json(iso(offer({ status: 'accepted' })))));
    await waitFor(() => expect(useToastStore.getState().toasts.map(t => t.message)).toEqual([en('offers.statusAccepted')]));
  });

  it('only the buyer of an accepted offer checks out, at the offer', () => {
    card(offer({ status: 'accepted' }), BUYER);
    const checkout = screen.getByRole('link', { name: en('offers.proceedToCheckout') });
    expect(checkout.getAttribute('href')).toBe('/en/checkout/listing-1?offer=offer-1');
    cleanup();
    card(offer({ status: 'accepted' }), SELLER);
    expect(screen.queryByRole('link', { name: en('offers.proceedToCheckout') })).toBeNull();
  });
});

describe('the chats page', () => {
  const page = (chatId?: string) =>
    renderIn('en', <ChatsPage chatId={chatId} />, { path: chatId ? `/en/chats/${chatId}` : '/en/chats', client: getQueryClient() });

  it('lists the conversations with the other person, the item, the last message and the unread count', async () => {
    signedInAs(BUYER);
    answers['GET /chats'] = () => json([{ ...thread({ unreadCount: 3 }), updatedAt: new Date().toISOString() }]);
    page();
    const row = await screen.findByTestId('chat-chat-1');
    expect(row.getAttribute('href')).toBe('/en/chats/chat-1');
    expect(within(row).getByText('Sami')).toBeTruthy();
    expect(within(row).getByText('Train')).toBeTruthy();
    expect(within(row).getByText('Is it still available?').parentElement!.className).toContain('font-sans-bold');
    expect(within(row).getByText(en('chats.unread', { count: 3 }))).toBeTruthy();
  });

  it('with no conversations: the app’s empty view', async () => {
    signedInAs(BUYER);
    answers['GET /chats'] = () => json([]);
    page();
    expect(await screen.findByText(en('chats.emptyTitle'))).toBeTruthy();
    expect(screen.getByText(en('chats.emptyBody'))).toBeTruthy();
  });

  it('an open conversation with unread messages is marked read up to the newest, and its count clears', async () => {
    signedInAs(BUYER);
    answers['GET /chats'] = () => json([{ ...thread({ unreadCount: 2 }), updatedAt: new Date().toISOString() }]);
    answers['GET /chats/chat-1/messages'] = () =>
      json([iso(message('m1', { senderId: SELLER, senderName: 'Sami' })), iso(message('m2', { senderId: SELLER, senderName: 'Sami' }))]);
    page('chat-1');
    await waitFor(() => expect(posted).toContainEqual({ url: '/chats/chat-1/read', body: { messageId: 'm2' } }));
    await waitFor(() => expect(getQueryClient().getQueryData<ChatThread[]>(queryKeys.chats)?.[0]?.unreadCount).toBe(0));
  });

  it('a conversation that isn’t in the list (blocked, or an old link) says so', async () => {
    signedInAs(BUYER);
    answers['GET /chats'] = () => json([]);
    page('chat-9');
    expect(await screen.findByText(en('web.chats.gone'))).toBeTruthy();
  });

  it('on a computer Enter sends and Shift+Enter doesn’t; an empty message is never sent', async () => {
    signedInAs(BUYER);
    answers['GET /chats'] = () => json([{ ...thread(), updatedAt: new Date().toISOString() }]);
    answers['GET /chats/chat-1/messages'] = () => json([iso(message('m1'))]);
    answers['POST /chats/chat-1/messages'] = () => json(iso(message('m2', { text: 'Hello' })), 201);
    page('chat-1');
    const box = await screen.findByRole('textbox', { name: en('chats.typeMessage') });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.change(box, { target: { value: 'Hello' } });
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(posted.filter(p => p.url.endsWith('/messages'))).toEqual([]);
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(posted).toContainEqual({ url: '/chats/chat-1/messages', body: { text: 'Hello' } }));
    await waitFor(() => expect((box as HTMLTextAreaElement).value).toBe(''));
  });
});
