// A bid's time on the auction screen: the time alone when it's from today, the day in front when it
// isn't (in the app's language), so a bid from days ago doesn't look like it came in an hour ago.
import { bidTimeLabel } from '@/features/auctions/screens/AuctionBiddingScreen';

describe('a bid’s time', () => {
  const bid = new Date(2026, 11, 2, 14, 7).getTime();

  test('today: the time alone, 24 hours, Latin digits in both languages', () => {
    const tonight = new Date(2026, 11, 2, 23, 0).getTime();
    expect(bidTimeLabel(bid, 'en', tonight)).toBe('14:07');
    expect(bidTimeLabel(bid, 'ar', tonight)).toBe('14:07');
  });

  test('another day: its day in front, in the app’s language', () => {
    const later = new Date(2026, 11, 5, 9, 0).getTime();
    expect(bidTimeLabel(bid, 'en', later)).toBe('2 Dec 14:07');
    expect(bidTimeLabel(bid, 'ar', later)).toBe('2 كانون الأول 14:07');
    // Yesterday late at night is another day too.
    expect(bidTimeLabel(new Date(2026, 11, 1, 23, 59).getTime(), 'en', bid)).toBe('1 Dec 23:59');
  });
});
