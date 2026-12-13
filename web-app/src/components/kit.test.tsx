// @vitest-environment jsdom
// The design kit, part 1 (PLAN.md W2.6, DESIGN.md §4): each piece in its states, in both directions.
import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { iconNames } from '@app/components/icons/names';
import { renderIn, wordsIn } from '~/test/render';
import { ConditionTag } from './ConditionTag';
import { Icon } from './icons/Icon';
import { MadmoonLogo, MadmoonMark } from './MadmoonLogo';
import { Price } from './Price';
import { TimeLeft } from './TimeLeft';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Chip } from './ui/Chip';
import { Ltr, ltr } from './ui/Ltr';
import { Select } from './ui/Select';
import { Spinner } from './ui/Spinner';
import { Heading, Text } from './ui/Text';
import { TextField } from './ui/TextField';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Icon', () => {
  it('draws every icon in iconNames', () => {
    const { container } = renderIn(
      'en',
      <>
        {iconNames.map(name => (
          <Icon key={name} name={name} />
        ))}
      </>,
    );
    const drawn = [...container.querySelectorAll('svg')];
    expect(drawn.map(svg => svg.dataset.icon)).toEqual([...iconNames]);
    for (const svg of drawn) expect(svg.children.length, svg.dataset.icon).toBeGreaterThan(0);
  });

  it('is hidden from screen readers beside words, and named when it stands alone', () => {
    renderIn('en', <Icon name="Bell" label="Notifications" />);
    expect(screen.getByRole('img', { name: 'Notifications' })).toBeTruthy();
    const { container } = renderIn('en', <Icon name="Bell" />);
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('turns the chevrons round in Arabic, and nothing else', () => {
    const { container } = renderIn('ar', <Icon name="ChevronLeft" />);
    expect(container.querySelector('svg')!.getAttribute('class')).toContain('rtl:-scale-x-100');
    const other = renderIn('ar', <Icon name="Home" />);
    expect(other.container.querySelector('svg')!.getAttribute('class')).not.toContain('scale-x');
  });

  it('fills when asked (a saved heart), in the colour around it', () => {
    const { container } = renderIn('en', <Icon name="Heart" filled className="text-brand-danger" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('fill')).toBe('currentColor');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
  });
});

describe('the logo', () => {
  it('names the site once, in the page’s language', () => {
    renderIn('ar', <MadmoonLogo />);
    expect(screen.getByRole('img', { name: wordsIn('ar')('common.appName') })).toBeTruthy();
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });

  it('the logo has no inline styles (style-src ’self’ blocks them on a page the server renders), at every size', () => {
    for (const size of [84, 72, 64] as const) {
      const { container, unmount } = renderIn('en', <MadmoonLogo size={size} />);
      expect(container.querySelectorAll('[style]')).toHaveLength(0);
      unmount();
    }
    const { container } = renderIn('en', <MadmoonLogo size={84} />);
    expect(container.querySelector('span')!.className).toContain('text-[30px]');
  });

  it('the mark alone is decorative unless labelled', () => {
    const { container } = renderIn('en', <MadmoonMark />);
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('Text, Heading, Ltr', () => {
  it('Text is the app’s body text unless told otherwise', () => {
    renderIn('en', <Text>{'body'}</Text>);
    expect(screen.getByText('body').className).toContain('font-sans-regular');
    expect(screen.getByText('body').className).toContain('text-brand-espresso');
    renderIn('en', <Text className="font-sans-bold text-brand-primary">{'bold'}</Text>);
    expect(screen.getByText('bold').className).not.toContain('font-sans-regular');
    expect(screen.getByText('bold').className).not.toContain('text-brand-espresso');
  });

  it('Heading is a real heading at the level the page gives', () => {
    renderIn('en', <Heading level={2}>{'Section'}</Heading>);
    expect(screen.getByRole('heading', { level: 2, name: 'Section' }).className).toContain('font-heading-black');
  });

  it('Ltr keeps numbers left to right inside Arabic', () => {
    renderIn('ar', <Ltr>{'4829'}</Ltr>);
    expect(screen.getByText('4829').getAttribute('dir')).toBe('ltr');
    expect(ltr(12)).toBe('⁦12⁩');
  });
});

describe('Price', () => {
  it('shows the amount left to right and the unit in the page’s language', () => {
    const { container } = renderIn('ar', <Price fils={780_000} />);
    expect(container.querySelector('[dir="ltr"]')!.textContent).toBe('780');
    expect(container.textContent).toContain('د.أ');
    const en = renderIn('en', <Price fils={780_500} />);
    expect(en.container.textContent).toBe('780.500 JOD');
  });
});

describe('TimeLeft', () => {
  it('counts down every second and says when the auction ended', () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-01T10:00:00Z') });
    const endsAt = Date.parse('2026-12-01T10:00:02Z');
    renderIn('en', <TimeLeft endsAt={endsAt} />);
    expect(screen.getByText('0m 2s left')).toBeTruthy();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText('0m 1s left')).toBeTruthy();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByText(wordsIn('en')('time.ended'))).toBeTruthy();
  });

  it('without the suffix, just the time', () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-01T10:00:00Z') });
    renderIn('en', <TimeLeft endsAt={Date.parse('2026-12-03T14:00:00Z')} suffix={false} />);
    expect(screen.getByText('2d 4h')).toBeTruthy();
  });
});

describe('Spinner', () => {
  it('stands for a loading area when labelled, and is decoration otherwise', () => {
    renderIn('en', <Spinner size="large" label="Loading" />);
    expect(screen.getByRole('status', { name: 'Loading' }).className).toContain('size-9');
    const { container } = renderIn('en', <Spinner />);
    expect(container.querySelector('span[aria-hidden="true"]')!.className).toContain('size-5');
  });
});

describe('Button', () => {
  it('presses', async () => {
    const pressed = vi.fn();
    renderIn('en', <Button label="Pay now" onClick={pressed} icon="CreditCard" />);
    await userEvent.click(screen.getByRole('button', { name: 'Pay now' }));
    expect(pressed).toHaveBeenCalledOnce();
  });

  it('disabled: faded and can’t be pressed', async () => {
    const pressed = vi.fn();
    renderIn('en', <Button label="Pay now" onClick={pressed} disabled />);
    const button = screen.getByRole('button', { name: 'Pay now' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.className).toContain('opacity-40');
    await userEvent.click(button);
    expect(pressed).not.toHaveBeenCalled();
  });

  it('loading: a spinner instead of the icon, busy, and presses are blocked', async () => {
    const pressed = vi.fn();
    const { container } = renderIn('en', <Button label="Pay now" onClick={pressed} icon="CreditCard" loading />);
    const button = screen.getByRole('button', { name: 'Pay now' });
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('.animate-spin')).toBeTruthy();
    expect(container.querySelector('svg')).toBeNull();
    await userEvent.click(button);
    expect(pressed).not.toHaveBeenCalled();
  });

  it('with `to`, a link that looks the same', () => {
    renderIn('ar', <Button label="Sell" to="/ar/sell" variant="secondary" />);
    const link = screen.getByRole('link', { name: 'Sell' });
    expect(link.getAttribute('href')).toBe('/ar/sell');
    expect(link.className).toContain('border-brand-border');
  });
});

describe('TextField', () => {
  it('has a real label, and an error linked to the field', () => {
    renderIn('en', <TextField label="Email" error="Enter a valid email" defaultValue="x" />);
    const field = screen.getByLabelText('Email');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(field.getAttribute('aria-describedby')!)!.textContent).toBe('Enter a valid email');
    expect(field.className).toContain('border-brand-danger');
  });

  it('shows the hint without an error, and the count', async () => {
    renderIn('en', <TextField label="Title" hint="Short and clear" showCount maxLength={80} value="iPhone" onChange={() => {}} />);
    const field = screen.getByLabelText('Title');
    expect(field.getAttribute('aria-invalid')).toBeNull();
    expect(screen.getByText('Short and clear')).toBeTruthy();
    expect(screen.getByText('6 / 80')).toBeTruthy();
  });

  it('numbers are typed left to right, even in Arabic', () => {
    renderIn('ar', <TextField label="السعر" ltr inputMode="decimal" />);
    expect(screen.getByLabelText('السعر').getAttribute('dir')).toBe('ltr');
  });

  it('multiline is a textarea', async () => {
    renderIn('en', <TextField label="Description" multiline rows={4} />);
    const area = screen.getByLabelText('Description');
    expect(area.tagName).toBe('TEXTAREA');
    await userEvent.type(area, 'Two lines{enter}here');
    expect((area as HTMLTextAreaElement).value).toBe('Two lines\nhere');
  });
});

describe('Select', () => {
  it('is the browser’s own list, named, and says what was chosen', async () => {
    const chosen = vi.fn();
    renderIn(
      'en',
      <Select
        label="Sort"
        value="recommended"
        onChange={chosen}
        options={[
          { value: 'recommended', label: 'Recommended' },
          { value: 'price_asc', label: 'Price: low to high' },
        ]}
      />,
    );
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sort' }), 'price_asc');
    expect(chosen).toHaveBeenCalledWith('price_asc');
  });
});

describe('Chip', () => {
  it('says whether it’s on, and looks it', async () => {
    const toggled = vi.fn();
    renderIn('en', <Chip label="Apple" selected onClick={toggled} />);
    const chip = screen.getByRole('button', { name: 'Apple', pressed: true });
    expect(chip.className).toContain('bg-brand-success-soft');
    await userEvent.click(chip);
    expect(toggled).toHaveBeenCalledOnce();
    renderIn('en', <Chip label="Samsung" onClick={toggled} />);
    expect(screen.getByRole('button', { name: 'Samsung', pressed: false }).className).toContain('text-brand-warmgray');
  });
});

describe('Badge and ConditionTag', () => {
  it('Badge: the tone’s colours, and the dot', () => {
    const { container } = renderIn('en', <Badge label="Live" tone="danger" dot />);
    expect(screen.getByText('Live').className).toContain('bg-brand-danger-soft');
    expect(container.querySelector('.bg-brand-danger')).toBeTruthy();
  });

  it('ConditionTag: the app’s words and colours; refurbished grades in espresso', () => {
    renderIn('ar', <ConditionTag condition="excellent" />);
    expect(screen.getByText(wordsIn('ar')('condition.excellent')).className).toContain('text-brand-info-text');
    renderIn('en', <ConditionTag condition="refurbished_good" size="md" />);
    const tag = screen.getByText(wordsIn('en')('condition.refurbished_good'));
    expect(tag.className).toContain('bg-brand-espresso');
    expect(tag.className).toContain('px-2');
  });
});

describe('Card', () => {
  it('is the app’s white card, as the element asked for', () => {
    renderIn('en', <Card as="article">{'inside'}</Card>);
    const card = screen.getByRole('article');
    expect(card.className).toContain('rounded-2xl');
    expect(card.className).toContain('bg-brand-surface');
  });
});
