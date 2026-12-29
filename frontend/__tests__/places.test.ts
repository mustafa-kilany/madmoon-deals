import {
  citiesWithin,
  distanceKm,
  matchesPlace,
  nearestCity,
  placeLabel,
} from '@/lib/places';
import { buildItems } from '@/services/mock/catalog';
import { cities } from '@/services/mock/places';

const find = (id: string) => cities.find(c => c.id === id)!;
const en = (text: { en: string }) => text.en;
const ar = (text: { ar: string }) => text.ar;

describe('Jordan places', () => {
  test('all 12 governorates, unique ids', () => {
    expect(new Set(cities.map(c => c.governorate.en)).size).toBe(12);
    expect(new Set(cities.map(c => c.id)).size).toBe(cities.length);
  });

  test('label is "Governorate / Area", or just the city when it is the capital', () => {
    expect(placeLabel(find('salt'), ar)).toBe('البلقاء / السلط');
    expect(placeLabel(find('amman-khalda'), en)).toBe('Amman / Khalda');
    expect(placeLabel(find('irbid'), ar)).toBe('إربد');
  });

  test('GPS position → nearest area', () => {
    // Just outside Salt's centre
    expect(nearestCity(cities, { lat: 32.045, lng: 35.73 })?.id).toBe('salt');
    // Aqaba port
    expect(nearestCity(cities, { lat: 29.52, lng: 35.0 })?.id).toBe('aqaba');
  });

  test('"Near me" radius picks close areas only, nearest first', () => {
    const khalda = find('amman-khalda');
    const near = citiesWithin(cities, khalda, 15).map(c => c.id);
    expect(near[0]).toBe('amman-khalda');
    expect(near).toContain('salt'); // ~11 km away
    expect(near).not.toContain('irbid');
    expect(distanceKm(find('amman'), find('aqaba'))).toBeGreaterThan(250);
  });

  test('search matches area or governorate in either language', () => {
    expect(matchesPlace(find('salt'), 'balqa')).toBe(true);
    expect(matchesPlace(find('salt'), 'السلط')).toBe(true);
    expect(matchesPlace(find('salt'), 'irbid')).toBe(false);
  });

  test('search forgives hamza, taa marbuta and alef maqsura', () => {
    expect(matchesPlace(find('irbid'), 'اربد')).toBe(true);
    expect(matchesPlace(find('amman-ashrafieh'), 'الاشرفيه')).toBe(true);
    expect(matchesPlace(find('amman-um-uthaina'), 'ام اذينة')).toBe(true);
  });

  test('every area sits inside Jordan', () => {
    for (const c of cities) {
      expect(c.lat).toBeGreaterThan(29.1);
      expect(c.lat).toBeLessThan(33.4);
      expect(c.lng).toBeGreaterThan(34.9);
      expect(c.lng).toBeLessThan(39.3);
    }
  });

  test('Amman neighbourhoods resolve from GPS', () => {
    expect(nearestCity(cities, { lat: 32.051, lng: 35.913 })?.id).toBe(
      'amman-shafa-badran',
    );
  });

  test('well-known spots land in their own area', () => {
    // Positions of the places themselves, from OpenStreetMap.
    const spots: [string, number, number][] = [
      ['amman', 31.9502, 35.9354], // Downtown
      ['amman-weibdeh', 31.9557, 35.9279],
      ['amman-abdali', 31.9593, 35.9187],
      ['amman-khalda', 31.9901, 35.8448],
      ['amman-abdoun', 31.9488, 35.8927],
      ['amman-jubeiha', 32.0189, 35.8819],
      ['amman-marj-al-hamam', 31.9017, 35.8517],
      ['amman-naour', 31.8704, 35.8202],
      ['balqa-dead-sea', 31.761, 35.5965],
      ['irbid-huwwara', 32.5346, 35.8926],
      ['zarqa-new-zarqa', 32.0881, 36.0964],
      ['mafraq-zaatari', 32.3107, 36.3013],
      ['shoubak', 30.52, 35.5384],
      ['aqaba-tala-bay', 29.4092, 34.9798],
    ];
    expect(
      spots.map(([, lat, lng]) => nearestCity(cities, { lat, lng })?.id),
    ).toEqual(spots.map(([id]) => id));
  });

  test('listings carry their governorate but never coordinates', () => {
    for (const item of buildItems(0)) {
      expect(item.location.governorate).toBeDefined();
      expect(item.location).not.toHaveProperty('lat');
    }
  });
});
