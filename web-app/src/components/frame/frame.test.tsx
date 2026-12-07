// @vitest-environment jsdom
// The frame's pieces (PLAN.md W3.1, DESIGN.md §3.3): the bottom bar, Home's header, the side menu and the
// footer, in both languages, for a guest, a customer and a courier. The browser test (e2e/frame.spec.ts)
// checks them on real pages.
import { act, cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ChatThread, User } from '@app/lib/types';
import { makeQueryClient, queryKeys } from '~/api/queryClient';
import { useFavoritesStore } from '~/stores/favorites';
import { useSessionStore } from '~/stores/session';
import { useUiStore } from '~/stores/ui';
import { renderIn, wordsIn } from '~/test/render';
import { BottomNav } from './BottomNav';
import { Footer } from './Footer';
import { HomeHeader } from './HomeHeader';
import { SidebarMenu } from './SidebarMenu';

const en = wordsIn('en');
const ar = wordsIn('ar');

const ahmad = { id: 'u1', name: 'Ahmad', email: 'ahmad@madmoondeals.com', avatarUrl: '', verified: true, cityId: 'amman', method: 'email' } as User;
const signIn = (user: User) => useSessionStore.setState({ status: 'signedIn', user, hint: null });

beforeEach(() => {
  useSessionStore.setState({ status: 'guest', user: null, hint: null });
  useFavoritesStore.setState({ ids: [] });
  useUiStore.setState({ isMenuOpen: false });
});

afterEach(cleanup);

describe('the bottom bar', () => {
  it('has the app’s four tabs and the raised Sell, and marks the tab you are on', () => {
    renderIn('ar', <BottomNav />, { path: '/ar/auctions' });
    const bar = screen.getByRole('navigation', { name: ar('web.frame.tabs') });
    const names = within(bar).getAllByRole('link').map(link => link.textContent);
    expect(names).toEqual([ar('tabs.home'), ar('tabs.auctions'), ar('tabs.sell'), ar('tabs.chats'), ar('tabs.profile')]);
    expect(within(bar).getByRole('link', { name: ar('tabs.auctions') }).getAttribute('aria-current')).toBe('page');
    expect(within(bar).getByRole('link', { name: ar('tabs.home') }).getAttribute('aria-current')).toBeNull();
    expect(within(bar).getByRole('link', { name: ar('tabs.sell') }).getAttribute('href')).toBe('/ar/sell');
  });

  it('shows a signed-in customer’s unread chats on the Chats tab, and never a guest’s', () => {
    const client = makeQueryClient();
    client.setQueryData<ChatThread[]>(queryKeys.chats, [{ unreadCount: 2 } as ChatThread, { unreadCount: 1 } as ChatThread]);
    renderIn('en', <BottomNav />, { client });
    expect(screen.getByRole('link', { name: en('tabs.chats') })).toBeTruthy();
    expect(screen.queryByText(en('chats.unread', { count: 3 }))).toBeNull();

    cleanup();
    signIn(ahmad);
    renderIn('en', <BottomNav />, { client });
    expect(screen.getByRole('link', { name: new RegExp(en('chats.unread', { count: 3 })) })).toBeTruthy();
  });
});

describe("Home's header", () => {
  it('greets without a name until it knows who this is, then by name', () => {
    renderIn('en', <HomeHeader />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(en('home.welcome'));
    cleanup();
    signIn(ahmad);
    renderIn('en', <HomeHeader />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(en('home.welcomeUser', { name: 'Ahmad' }));
  });

  it('the bell is for someone signed in only; Saved shows its count', () => {
    renderIn('en', <HomeHeader />);
    expect(screen.queryByRole('link', { name: en('notifications.open') })).toBeNull();
    cleanup();
    signIn(ahmad);
    useFavoritesStore.setState({ ids: ['a', 'b'] });
    renderIn('en', <HomeHeader />);
    expect(screen.getByRole('link', { name: en('notifications.open') }).getAttribute('href')).toBe('/en/notifications');
    expect(screen.getByTestId('saved-count').textContent).toBe('2');
  });

  it('the language pill opens the same page in the other language, with its choices', () => {
    renderIn('ar', <HomeHeader />, { path: '/ar/c/mobiles?sort=price_asc' });
    expect(screen.getByRole('link', { name: ar('language.toggleLabel') }).getAttribute('href')).toBe('/en/c/mobiles?sort=price_asc');
  });

  it('the menu button opens the side menu', async () => {
    renderIn('en', <HomeHeader />);
    await userEvent.click(screen.getByRole('button', { name: en('home.openMenu') }));
    expect(useUiStore.getState().isMenuOpen).toBe(true);
  });
});

describe('the side menu', () => {
  const open = () => act(() => useUiStore.getState().openMenu());

  it('a guest: browsing as a guest, the app’s links, terms and privacy, and sign in coming back here', () => {
    renderIn('en', <SidebarMenu />, { path: '/en/c/mobiles?sort=price_asc' });
    open();
    expect(screen.getByRole('heading', { name: en('sidebar.guest') })).toBeTruthy();
    expect(screen.getByText(en('sidebar.browsingAsGuest'))).toBeTruthy();
    expect(screen.getByRole('link', { name: en('sidebar.myPurchases') }).getAttribute('href')).toBe('/en/orders');
    expect(screen.getByRole('link', { name: en('legal.terms') }).getAttribute('href')).toBe('/en/legal/terms');
    expect(screen.getByRole('link', { name: en('legal.privacy') }).getAttribute('href')).toBe('/en/legal/privacy');
    expect(screen.getByRole('link', { name: en('sidebar.signIn') }).getAttribute('href')).toBe(
      `/en/account/sign-in?next=${encodeURIComponent('/en/c/mobiles?sort=price_asc')}`,
    );
    expect(screen.queryByRole('button', { name: en('sidebar.logOut') })).toBeNull();
  });

  it('signed in: the name, verified, and log out instead of sign in', () => {
    signIn(ahmad);
    renderIn('ar', <SidebarMenu />);
    open();
    expect(screen.getByRole('heading', { name: 'Ahmad' })).toBeTruthy();
    expect(screen.getByText(ar('sidebar.verifiedIdentity'))).toBeTruthy();
    expect(screen.getByRole('button', { name: ar('sidebar.logOut') })).toBeTruthy();
    expect(screen.queryByRole('link', { name: ar('sidebar.signIn') })).toBeNull();
  });

  it('while it isn’t known yet who this is: neither sign in nor log out', () => {
    useSessionStore.setState({ status: 'unknown' });
    renderIn('en', <SidebarMenu />);
    open();
    expect(screen.queryByRole('link', { name: en('sidebar.signIn') })).toBeNull();
    expect(screen.queryByRole('button', { name: en('sidebar.logOut') })).toBeNull();
  });

  it('a courier: only the language and log out (W-D6, W7.4)', () => {
    signIn({ ...ahmad, role: 'courier' });
    renderIn('en', <SidebarMenu />);
    open();
    const links = within(screen.getByRole('navigation')).getAllByRole('link').map(link => link.textContent);
    expect(links).toEqual([en('language.toggleLabel')]);
    expect(screen.getByRole('button', { name: en('sidebar.logOut') })).toBeTruthy();
  });

  it('Esc and the close button close it', async () => {
    renderIn('en', <SidebarMenu />);
    open();
    // jsdom has no showModal, which would put the focus inside by itself.
    act(() => screen.getByRole('button', { name: en('sidebar.close') }).focus());
    await userEvent.keyboard('{Escape}');
    expect(useUiStore.getState().isMenuOpen).toBe(false);
    open();
    await userEvent.click(screen.getByRole('button', { name: en('sidebar.close') }));
    expect(useUiStore.getState().isMenuOpen).toBe(false);
  });
});

describe('the footer', () => {
  it('terms, privacy, the support email and the other language, keeping the page', () => {
    renderIn('ar', <Footer supportEmail="support@madmoondeals.com" />, { path: '/ar/listing/mobiles-0' });
    const nav = screen.getByRole('navigation', { name: ar('web.frame.footerNav') });
    expect(within(nav).getByRole('link', { name: ar('legal.terms') }).getAttribute('href')).toBe('/ar/legal/terms');
    expect(within(nav).getByRole('link', { name: ar('legal.privacy') }).getAttribute('href')).toBe('/ar/legal/privacy');
    expect(within(nav).getByRole('link', { name: /support@madmoondeals\.com/ }).getAttribute('href')).toBe('mailto:support@madmoondeals.com');
    expect(within(nav).getByRole('link', { name: ar('web.otherLanguage') }).getAttribute('href')).toBe('/en/listing/mobiles-0');
  });

  it('goes without the email when the API didn’t give it', () => {
    renderIn('en', <Footer />);
    expect(screen.queryByRole('link', { name: /@/ })).toBeNull();
  });
});
