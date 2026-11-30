// Every TanStack Query key in one place, so cached data can be refreshed or cleared from anywhere
// (e.g. on sign-out). Apart from the client (queryClient.ts, which needs React Native), so the
// customer website uses the same keys (web-app/PLAN.md W-D17, PATTERNS.md §4.2).

export const queryKeys = {
  categories: ['categories'],
  categoryFilters: ['categoryFilters'],
  cities: ['cities'],
  items: ['items'],
  listings: (query: object) => ['items', 'listings', query],
  item: (id: string) => ['items', id],
  me: ['me'],
  myListings: ['me', 'listings'],
  chats: ['chats'],
  chatMessages: (chatId: string) => ['chats', chatId, 'messages'],
  offer: (offerId: string) => ['offers', offerId],
  blocked: ['me', 'blocked'],
  orders: ['me', 'orders'],
  deliveries: ['courier', 'deliveries'],
  support: ['support'],
  notifications: (lang: string) => ['notifications', lang],
} as const;
