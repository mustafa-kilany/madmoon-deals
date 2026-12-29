// @vitest-environment jsdom
// Couriers on the website (PLAN.md W-D6, W7.4): a courier account sees "Drivers use the Madmoon Deals
// app" instead of every page but terms, privacy and support, and the frame drops the shop's parts for
// them. A guest and a customer see the page and the frame as they are. The browser test
// (e2e/courier.spec.ts) checks it on real pages with the seeded courier.
import { act, cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@app/lib/types';
import { BottomNav } from '~/components/frame/BottomNav';
import { HomeHeader } from '~/components/frame/HomeHeader';
import { TopBar } from '~/components/frame/TopBar';
import { useSessionStore } from '~/stores/session';
import { renderIn, wordsIn } from '~/test/render';
import { GOOGLE_PLAY_URL, courierMayOpen } from './courier';
import { CourierGate } from './CourierGate';

const en = wordsIn('en');
const ar = wordsIn('ar');

const customer = { id: 'u1', name: 'Ahmad', email: 'ahmad@madmoondeals.com', avatarUrl: '', verified: true, cityId: 'amman', method: 'email' } as User;
const courier = { ...customer, id: 'c1', name: 'Khaled', role: 'courier' } as User;
const signIn = (user: User) => useSessionStore.setState({ status: 'signedIn', user, hint: null });
const page = <h1>The page</h1>;

beforeEach(() => {
  useSessionStore.setState({ status: 'guest', user: null, hint: null, leaving: false });
});

afterEach(cleanup);

describe('courierMayOpen', () => {
  it('terms, privacy and support only', () => {
    for (const path of ['/ar/legal/terms', '/en/legal/privacy', '/ar/support', '/en/support/']) expect(courierMayOpen(path)).toBe(true);
    for (const path of ['/ar', '/en/', '/ar/account', '/ar/orders', '/en/listing/mobiles-0', '/ar/legal', '/ar/legal/other', '/ar/sell', '/ar/c/support'])
      expect(courierMayOpen(path)).toBe(false);
  });
});

describe('the courier notice', () => {
  it('a guest and a customer see the page', () => {
    renderIn('en', <CourierGate>{page}</CourierGate>, { path: '/en/orders' });
    expect(screen.getByRole('heading', { name: 'The page' })).toBeTruthy();
    cleanup();
    signIn(customer);
    renderIn('en', <CourierGate>{page}</CourierGate>, { path: '/en/orders' });
    expect(screen.getByRole('heading', { name: 'The page' })).toBeTruthy();
    expect(screen.queryByTestId('courier-notice')).toBeNull();
  });

  it('a courier sees "use the app" instead, with Google Play, support, terms, privacy and log out', () => {
    signIn(courier);
    renderIn('ar', <CourierGate>{page}</CourierGate>, { path: '/ar/orders' });
    expect(screen.queryByRole('heading', { name: 'The page' })).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: ar('web.courier.title') })).toBeTruthy();
    expect(screen.getByText(ar('web.courier.body'))).toBeTruthy();
    expect(screen.getByRole('link', { name: ar('web.courier.getApp') }).getAttribute('href')).toBe(GOOGLE_PLAY_URL);
    const more = screen.getByRole('navigation', { name: ar('web.courier.more') });
    expect(within(more).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/ar/support', '/ar/legal/terms', '/ar/legal/privacy']);
    expect(screen.getByRole('button', { name: ar('sidebar.logOut') })).toBeTruthy();
  });

  it('on Home the notice’s title is an h2: the frame’s header has the page’s h1', () => {
    signIn(courier);
    renderIn('en', <CourierGate>{page}</CourierGate>, { path: '/en' });
    expect(screen.getByRole('heading', { level: 2, name: en('web.courier.title') })).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('a courier still opens terms, privacy and support', () => {
    signIn(courier);
    for (const path of ['/en/legal/terms', '/en/legal/privacy', '/en/support']) {
      renderIn('en', <CourierGate>{page}</CourierGate>, { path });
      expect(screen.getByRole('heading', { name: 'The page' })).toBeTruthy();
      cleanup();
    }
  });

  it('while a courier logs out, the notice stays until Home comes (no sign-in page from the page under it)', () => {
    signIn(courier);
    renderIn('en', <CourierGate>{page}</CourierGate>, { path: '/en/account' });
    act(() => useSessionStore.setState({ status: 'guest', user: null, hint: null, leaving: true }));
    expect(screen.getByTestId('courier-notice')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'The page' })).toBeNull();
    // The move didn't happen (useLogOut ends `leaving`): the page, for the guest.
    act(() => useSessionStore.setState({ leaving: false }));
    expect(screen.getByRole('heading', { name: 'The page' })).toBeTruthy();
  });

  it('logging out on Home: Home as a guest at once, and the log-out is over (no move to wait for)', () => {
    signIn(courier);
    renderIn('en', <CourierGate>{page}</CourierGate>, { path: '/en' });
    expect(screen.getByTestId('courier-notice')).toBeTruthy();
    act(() => useSessionStore.setState({ status: 'guest', user: null, hint: null, leaving: true }));
    expect(screen.getByRole('heading', { name: 'The page' })).toBeTruthy();
    expect(useSessionStore.getState().leaving).toBe(false);
  });

  it('the tab shows the notice’s title, and the page’s comes back when the notice goes', () => {
    const title = document.createElement('title');
    title.textContent = 'My orders | Madmoon Deals';
    document.head.append(title);
    signIn(courier);
    renderIn('en', <CourierGate>{page}</CourierGate>, { path: '/en/orders' });
    expect(document.title).toBe(`${en('web.courier.title')} | ${en('common.appName')}`);
    act(() => useSessionStore.setState({ status: 'guest', user: null, hint: null }));
    expect(document.title).toBe('My orders | Madmoon Deals');
    title.remove();
  });

  it('until /me answers, the hint kept from last time decides; /me is the truth', () => {
    useSessionStore.setState({ status: 'unknown', user: null, hint: { id: 'c1', name: 'Khaled', avatarUrl: '', role: 'courier', verified: false } });
    renderIn('en', <CourierGate>{page}</CourierGate>, { path: '/en/orders' });
    expect(screen.getByTestId('courier-notice')).toBeTruthy();
    cleanup();
    // The session had ended: a guest now, whatever the hint said.
    useSessionStore.setState({ status: 'guest', user: null, hint: { id: 'c1', name: 'Khaled', avatarUrl: '', role: 'courier', verified: false } });
    renderIn('en', <CourierGate>{page}</CourierGate>, { path: '/en/orders' });
    expect(screen.getByRole('heading', { name: 'The page' })).toBeTruthy();
  });
});

describe('the frame for a courier', () => {
  it('the top bar: no search and none of the shop’s links; the account button and the language', () => {
    signIn(courier);
    renderIn('en', <TopBar />);
    const bar = screen.getByRole('navigation', { name: en('web.frame.mainNav') });
    expect(within(bar).queryByRole('search')).toBeNull();
    expect(within(bar).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/en', '/ar']);
    expect(within(bar).getByRole('button', { name: en('web.frame.account') })).toBeTruthy();
  });

  it('a customer’s top bar keeps the search and the shop’s links', () => {
    signIn(customer);
    renderIn('en', <TopBar />);
    const bar = screen.getByRole('navigation', { name: en('web.frame.mainNav') });
    expect(within(bar).getByRole('search')).toBeTruthy();
    expect(within(bar).getByRole('link', { name: en('tabs.auctions') })).toBeTruthy();
    // Sell is Home's card and the side menu's, not the top bar's (the owner, 2026-12-16).
    expect(within(bar).queryByRole('link', { name: en('tabs.sell') })).toBeNull();
  });

  it('Home’s phone header: no Saved and no bell for a courier; a customer’s stay', () => {
    signIn(courier);
    renderIn('en', <HomeHeader />);
    expect(screen.queryByRole('link', { name: en('home.saved') })).toBeNull();
    expect(screen.queryByTestId('notification-bell')).toBeNull();
    expect(screen.getByRole('button', { name: en('home.openMenu') })).toBeTruthy();
    cleanup();
    signIn(customer);
    renderIn('en', <HomeHeader />);
    expect(screen.getByRole('link', { name: en('home.saved') })).toBeTruthy();
    expect(screen.getByTestId('notification-bell')).toBeTruthy();
  });

  it('no bottom bar for a courier; a customer’s stays', () => {
    signIn(courier);
    renderIn('en', <BottomNav />);
    expect(screen.queryByRole('navigation', { name: en('web.frame.tabs') })).toBeNull();
    cleanup();
    signIn(customer);
    renderIn('en', <BottomNav />);
    expect(screen.getByRole('navigation', { name: en('web.frame.tabs') })).toBeTruthy();
  });
});
