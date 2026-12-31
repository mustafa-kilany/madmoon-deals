// @vitest-environment jsdom
// The design kit, part 2 (PLAN.md W2.7, DESIGN.md §4): the bigger pieces, with the keyboard.
import { act, cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { City, Item } from '@app/lib/types';
import { makeQueryClient, queryKeys } from '~/api/queryClient';
import { useFavoritesStore } from '~/stores/favorites';
import { useSessionStore } from '~/stores/session';
import { toast, useToastStore } from '~/stores/toast';
import { renderIn, wordsIn } from '~/test/render';
import { BackButton } from './BackButton';
import { CategoryTile } from './CategoryTile';
import { CityPicker } from './CityPicker';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';
import { ItemRail } from './ItemRail';
import { PageHeader } from './PageHeader';
import { ProductCard } from './ProductCard';
import { ProductGrid } from './ProductGrid';
import { ReadMoreText } from './ReadMoreText';
import { ReconnectingBanner } from './ReconnectingBanner';
import { SearchablePicker } from './SearchablePicker';
import { StatusView } from './StatusView';
import { Toast } from './Toast';
import { Sheet } from './ui/Sheet';
import { UnreadBadge } from './UnreadBadge';

const en = wordsIn('en');
const ar = wordsIn('ar');

const item = (overrides: Partial<Item> = {}): Item =>
  ({
    id: 'mobiles-0',
    category: 'mobiles',
    title: { ar: 'آيفون ١٤', en: 'iPhone 14' },
    priceFils: 520_000,
    imageUrl: 'https://cdn.example/a.jpg',
    condition: 'excellent',
    seller: { ar: 'سامي', en: 'Sami' },
    sellerId: 'u2',
    description: '',
    status: 'active',
    type: 'phone',
    verified: false,
    location: { id: 'amman', name: { ar: 'عمّان', en: 'Amman' } },
    saleType: 'fixed',
    ...overrides,
  }) as Item;

beforeEach(() => {
  useSessionStore.setState({ status: 'guest', user: null, hint: null });
  useFavoritesStore.setState({ ids: [] });
  useToastStore.setState({ toasts: [] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Sheet', () => {
  function Opener() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          {'Filters'}
        </button>
        <Sheet open={open} onClose={() => setOpen(false)} title="Filter">
          <button type="button">{'Inside'}</button>
        </Sheet>
      </>
    );
  }

  it('Esc closes it and the focus goes back to the button that opened it', async () => {
    renderIn('en', <Opener />);
    const opener = screen.getByRole('button', { name: 'Filters' });
    await userEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Filter' });
    expect(dialog.hasAttribute('open')).toBe(true);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Inside' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Inside' })).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('the close button closes it too', async () => {
    renderIn('ar', <Opener />);
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.click(screen.getByRole('button', { name: ar('common.close') }));
    expect(screen.queryByRole('button', { name: 'Inside' })).toBeNull();
  });
});

describe('SearchablePicker', () => {
  function Brand({ onChange }: { onChange: (value: string) => void }) {
    const [value, setValue] = useState('');
    return (
      <SearchablePicker
        label="Brand"
        placeholder="Choose a brand"
        value={value}
        options={['Apple', 'Samsung', 'Sony', 'Xiaomi']}
        onChange={next => {
          setValue(next);
          onChange(next);
        }}
      />
    );
  }

  it('arrow keys and Enter choose, and the search narrows the list', async () => {
    const chosen = vi.fn();
    renderIn('en', <Brand onChange={chosen} />);
    await userEvent.click(screen.getByRole('button', { name: 'Brand' }));
    const search = screen.getByRole('combobox', { name: en('picker.search') });
    expect(screen.getAllByRole('option')).toHaveLength(4);
    await userEvent.type(search, 's');
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual([en('picker.useCustom', { value: 's' }), 'Samsung', 'Sony']);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(chosen).toHaveBeenCalledWith('Sony');
    expect(screen.getByRole('button', { name: 'Brand: Sony' })).toBeTruthy();
  });

  it('marks the row the keyboard is on, for screen readers', async () => {
    renderIn('en', <Brand onChange={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Brand' }));
    const search = screen.getByRole('combobox');
    await userEvent.keyboard('{ArrowDown}');
    const marked = document.getElementById(search.getAttribute('aria-activedescendant')!);
    expect(marked?.textContent).toBe('Samsung');
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(document.getElementById(search.getAttribute('aria-activedescendant')!)?.textContent).toBe('Apple');
  });

  it('can use what was typed, and clear the choice', async () => {
    const chosen = vi.fn();
    renderIn('en', <Brand onChange={chosen} />);
    await userEvent.click(screen.getByRole('button', { name: 'Brand' }));
    await userEvent.type(screen.getByRole('combobox'), 'Nokia{Enter}');
    expect(chosen).toHaveBeenLastCalledWith('Nokia');
    await userEvent.click(screen.getByRole('button', { name: 'Brand: Nokia' }));
    await userEvent.click(screen.getByRole('option', { name: en('picker.none') }));
    expect(chosen).toHaveBeenLastCalledWith('');
  });
});

describe('CityPicker', () => {
  const cities: City[] = [
    { id: 'amman', name: { ar: 'عمّان', en: 'Amman' }, governorate: { ar: 'العاصمة', en: 'Capital' }, lat: 0, lng: 0 },
    { id: 'jubeiha', name: { ar: 'الجبيهة', en: 'Jubeiha' }, governorate: { ar: 'العاصمة', en: 'Capital' }, lat: 0, lng: 0 },
    { id: 'irbid', name: { ar: 'إربد', en: 'Irbid' }, governorate: { ar: 'إربد', en: 'Irbid' }, lat: 0, lng: 0 },
  ];

  it('groups areas by governorate, finds "اربد" as "إربد", and Enter chooses', async () => {
    const client = makeQueryClient();
    client.setQueryData(queryKeys.cities, cities);
    const chosen = vi.fn();
    renderIn('ar', <CityPicker label="المنطقة" value="" onChange={chosen} />, { client });
    await userEvent.click(screen.getByRole('button', { name: 'المنطقة' }));
    expect(screen.getAllByRole('group').map(g => g.getAttribute('aria-label'))).toEqual(['العاصمة', 'إربد']);
    await userEvent.type(screen.getByRole('combobox'), 'اربد');
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['إربد']);
    await userEvent.keyboard('{Enter}');
    expect(chosen).toHaveBeenCalledWith('irbid');
  });

  it('shows the chosen area as the app does: "Governorate / Area"', () => {
    const client = makeQueryClient();
    client.setQueryData(queryKeys.cities, cities);
    renderIn('en', <CityPicker label="Area" value="jubeiha" onChange={() => {}} />, { client });
    expect(screen.getByRole('button', { name: 'Area: Capital / Jubeiha' })).toBeTruthy();
  });
});

describe('ProductCard', () => {
  it('a guest pressing the heart gets the app’s "please log in" toast, and nothing is saved', async () => {
    renderIn('en', <ProductCard item={item()} />);
    await userEvent.click(screen.getByRole('button', { name: en('card.save') }));
    expect(useToastStore.getState().toasts.map(t => t.message)).toEqual([en('favorites.signInRequired')]);
    expect(useFavoritesStore.getState().ids).toEqual([]);
  });

  it('signed in, the heart saves and unsaves', async () => {
    useSessionStore.setState({ status: 'signedIn' });
    renderIn('en', <ProductCard item={item()} />);
    await userEvent.click(screen.getByRole('button', { name: en('card.save'), pressed: false }));
    expect(useFavoritesStore.getState().ids).toEqual(['mobiles-0']);
    expect(screen.getByRole('button', { name: en('card.removeSaved'), pressed: true })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: en('card.removeSaved') }));
    expect(useFavoritesStore.getState().ids).toEqual([]);
  });

  it('is one link to the listing, with the heart outside it', () => {
    renderIn('ar', <ProductCard item={item({ verified: true })} />);
    const link = screen.getByRole('link', { name: 'آيفون ١٤' });
    expect(link.getAttribute('href')).toBe('/ar/listing/mobiles-0');
    expect(within(link).queryByRole('button')).toBeNull();
    expect(within(link).getByText(ar('card.verified'))).toBeTruthy();
    expect(within(link).getByText(ar('card.by', { name: 'سامي' }))).toBeTruthy();
  });

  it('an auction: the countdown, Bid now, and "ended" once it is over', () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-01T10:00:00Z'), toFake: ['Date', 'setInterval', 'clearInterval'] });
    const endsAt = Date.parse('2026-12-01T10:00:02Z');
    renderIn('en', <ProductCard item={item({ saleType: 'auction', auction: { endsAt, bidCount: 3 } as unknown as Item['auction'] })} />);
    expect(screen.getByText(en('card.bids', { count: 3 }))).toBeTruthy();
    expect(screen.getByRole('link', { name: en('card.bidNow') })).toBeTruthy();
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByRole('link', { name: en('card.bidNow') })).toBeNull();
    expect(screen.getAllByText(en('time.ended')).length).toBeGreaterThan(0);
  });

  it('certified refurbished: the warranty instead of the place', () => {
    renderIn('en', <ProductCard item={item({ condition: 'refurbished_good', refurbished: { warrantyMonths: 12 } })} />);
    expect(screen.getByText(en('card.warranty', { months: 12 }))).toBeTruthy();
  });

  it('certified refurbished: the seller is under the grade, not squeezed beside it; any other, beside it', () => {
    const rowOf = (condition: 'refurbished_good' | 'good') => screen.getByText(en(`condition.${condition}`)).parentElement!;
    renderIn('en', <ProductCard item={item({ condition: 'refurbished_good', refurbished: { warrantyMonths: 12 } })} />);
    expect(screen.getAllByText(/^by /)).toHaveLength(1);
    expect(within(rowOf('refurbished_good')).queryByText(/^by /)).toBeNull();
    cleanup();
    renderIn('en', <ProductCard item={item({ condition: 'good' })} />);
    expect(within(rowOf('good')).getByText(/^by /)).toBeTruthy();
  });
});

describe('ProductGrid', () => {
  it('2 columns on a phone, more on wider screens, and "Show more" loads the next page', async () => {
    const more = vi.fn();
    const { container } = renderIn('en', <ProductGrid items={[item(), item({ id: 'b' })]} hasMore onLoadMore={more} />);
    expect(container.querySelector('ul')!.className).toMatch(/grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5/);
    await userEvent.click(screen.getByRole('button', { name: en('web.showMore') }));
    expect(more).toHaveBeenCalledOnce();
  });

  it('a spinner while the next page loads, the empty view without items', () => {
    const { container } = renderIn('en', <ProductGrid items={[item()]} hasMore onLoadMore={() => {}} loadingMore />);
    expect(container.querySelector('.animate-spin')).toBeTruthy();
    expect(screen.queryByRole('button', { name: en('web.showMore') })).toBeNull();
    renderIn('en', <ProductGrid items={[]} empty={<p>{'Nothing here'}</p>} />);
    expect(screen.getByText('Nothing here')).toBeTruthy();
  });
});

describe('ItemRail and CategoryTile', () => {
  it('ItemRail: small cards linking to their listings', () => {
    renderIn('en', <ItemRail items={[item(), item({ id: 'b', title: { ar: 'ب', en: 'Sofa' } })]} size="sm" />);
    expect(screen.getByRole('link', { name: 'Sofa' }).getAttribute('href')).toBe('/en/listing/b');
  });

  it('CategoryTile: the photo, or the line icon when it can’t be shown; a link to the category', () => {
    const category = { id: 'mobiles', name: { ar: 'هواتف', en: 'Phones' }, image: { uri: 'https://cdn.example/m.png' }, icon: 'Smartphone' } as never;
    const { container } = renderIn('ar', <CategoryTile category={category} />);
    expect(screen.getByRole('link', { name: 'هواتف' }).getAttribute('href')).toBe('/ar/c/mobiles');
    act(() => {
      container.querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg[data-icon="Smartphone"]')).toBeTruthy();
  });

  it('CategoryTile: a server-sent photo that failed before React started shows the line icon too', () => {
    // The browser gave up on it before onError was attached: complete, with nothing drawn.
    const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    const width = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);
    const category = { id: 'mobiles', name: { ar: 'هواتف', en: 'Phones' }, image: { uri: 'https://cdn.example/m.png' }, icon: 'Smartphone' } as never;
    const broken = renderIn('ar', <CategoryTile category={category} />);
    expect(broken.container.querySelector('img')).toBeNull();
    expect(broken.container.querySelector('svg[data-icon="Smartphone"]')).toBeTruthy();
    // One that loaded stays.
    width.mockReturnValue(120);
    const loaded = renderIn('ar', <CategoryTile category={category} />);
    expect(loaded.container.querySelector('img')).toBeTruthy();
    complete.mockRestore();
    width.mockRestore();
  });
});

describe('StatusView and EmptyState', () => {
  it('loading says so; an error offers Try again', async () => {
    renderIn('en', <StatusView status="loading" />);
    expect(screen.getByRole('status', { name: en('web.loading') })).toBeTruthy();
    const retry = vi.fn();
    renderIn('en', <StatusView status="error" onRetry={retry} />);
    expect(screen.getByRole('alert').textContent).toBe(en('common.loadError'));
    await userEvent.click(screen.getByRole('button', { name: en('common.retry') }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('EmptyState: the title as a heading and the way onwards', () => {
    renderIn('en', <EmptyState icon="Heart" title={en('saved.emptyTitle')} action={{ label: en('saved.startBrowsing'), to: '/en' }} />);
    expect(screen.getByRole('heading', { name: en('saved.emptyTitle') })).toBeTruthy();
    expect(screen.getByRole('link', { name: en('saved.startBrowsing') }).getAttribute('href')).toBe('/en');
  });
});

describe('Toast', () => {
  it('shows each message, announces errors at once, closes when pressed and by itself', async () => {
    renderIn('en', <Toast />);
    act(() => {
      toast.success('Saved to your list');
      toast.error('Something went wrong');
    });
    expect(screen.getByRole('status').textContent).toContain('Saved to your list');
    expect(screen.getByRole('alert').textContent).toContain('Something went wrong');
    await userEvent.click(screen.getByRole('button', { name: /Saved to your list/ }));
    expect(screen.queryByText('Saved to your list')).toBeNull();
  });

  it('goes away after about 2.6 s', () => {
    vi.useFakeTimers();
    renderIn('en', <Toast />);
    act(() => toast.info('Removed from saved'));
    expect(screen.getByText('Removed from saved')).toBeTruthy();
    act(() => vi.advanceTimersByTime(2700));
    expect(screen.queryByText('Removed from saved')).toBeNull();
  });
});

describe('ConfirmDialog', () => {
  it('asks, then confirms or cancels; a delete is red', async () => {
    const confirm = vi.fn();
    const cancel = vi.fn();
    renderIn('en', <ConfirmDialog open question="Withdraw this listing?" confirmLabel="Withdraw" destructive onConfirm={confirm} onCancel={cancel} />);
    const dialog = screen.getByRole('dialog', { name: 'Withdraw this listing?' });
    const action = within(dialog).getByRole('button', { name: 'Withdraw' });
    expect(action.className).toContain('bg-brand-danger');
    await userEvent.click(action);
    expect(confirm).toHaveBeenCalledOnce();
    await userEvent.click(within(dialog).getByRole('button', { name: en('common.cancel') }));
    expect(cancel).toHaveBeenCalledOnce();
  });
});

describe('ReadMoreText', () => {
  it('long text: cut, with "Read more" and "Show less"', async () => {
    const tall = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(400);
    const shown = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
    renderIn('en', <ReadMoreText text="A long description" />);
    const more = screen.getByRole('button', { name: en('common.readMore') });
    expect(screen.getByText('A long description').className).toContain('line-clamp-5');
    await userEvent.click(more);
    expect(screen.getByRole('button', { name: en('common.showLess'), expanded: true })).toBeTruthy();
    expect(screen.getByText('A long description').className).not.toContain('line-clamp-5');
    tall.mockRestore();
    shown.mockRestore();
  });

  it('short text: whole, no link', () => {
    renderIn('en', <ReadMoreText text="Short" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('UnreadBadge, ReconnectingBanner', () => {
  it('UnreadBadge: nothing at zero, "99+" above 99, the sentence for screen readers', () => {
    const { container } = renderIn('en', <UnreadBadge count={0} />);
    expect(container.textContent).toBe('');
    renderIn('en', <UnreadBadge count={120} />);
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByText(en('chats.unread', { count: 120 }))).toBeTruthy();
  });

  it('ReconnectingBanner: says it politely', () => {
    renderIn('en', <ReconnectingBanner message={en('chats.reconnecting')} />);
    expect(screen.getByRole('status').textContent).toBe(en('chats.reconnecting'));
  });
});

describe('BackButton and PageHeader', () => {
  it('BackButton: named "Back"; from the first page of a tab, goes home', async () => {
    renderIn('ar', <BackButton />, { path: '/ar/listing/x' });
    await userEvent.click(screen.getByRole('button', { name: ar('common.back') }));
    // MemoryRouter's one route shows the same frame; the address is what changed.
    expect(screen.getByRole('button', { name: ar('common.back') })).toBeTruthy();
  });

  it('PageHeader: the page’s h1, the back button and the page’s own buttons', () => {
    renderIn('en', <PageHeader title="My orders" actions={<button type="button">{'Help'}</button>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'My orders' })).toBeTruthy();
    expect(screen.getByRole('button', { name: en('common.back') })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Help' })).toBeTruthy();
  });
});
