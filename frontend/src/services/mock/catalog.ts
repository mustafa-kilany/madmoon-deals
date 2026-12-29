// Seed catalog: the 21 categories people expect on a Jordanian marketplace
// (mobiles first, gaming under Electronics, watches under Fashion), 4
// fixed-price listings each, plus one demo auction per category (id
// `auction-<category>`, built from one of that category's listings). Listing
// photos stay remote, like real listing images will; category tiles and the
// phones' and electronics' shop test certificates are bundled.

import { jod } from '@/lib/money';
import { categoryFilters, categoryInfo } from './filters';
import { cities } from './places';

export { categoryFilters };
import type {
  Category,
  CategoryId,
  Condition,
  Item,
  Localized,
} from '@/lib/types';

const unsplash = (photo: string) =>
  `https://images.unsplash.com/${photo}?w=400&h=400&fit=crop`;
// The later categories' photos are StockSnap's (CC0), named by their id there.
const photoUrl = (photo: string) =>
  photo.startsWith('photo-')
    ? unsplash(photo)
    : `https://cdn.stocksnap.io/img-thumbs/960w/${photo}.jpg`;

// Bundled category tiles (Metro needs each require written out).
const categoryImages: Record<CategoryId, Category['image']> = {
  mobiles: require('../../../assets/images/categories/mobiles.jpg'),
  electronics: require('../../../assets/images/categories/electronics.jpg'),
  vehicles: require('../../../assets/images/categories/vehicles.jpg'),
  furniture: require('../../../assets/images/categories/furniture.jpg'),
  appliances: require('../../../assets/images/categories/appliances.jpg'),
  fashion: require('../../../assets/images/categories/fashion.jpg'),
  kids: require('../../../assets/images/categories/kids.jpg'),
  hobbies: require('../../../assets/images/categories/hobbies.jpg'),
  beauty: require('../../../assets/images/categories/beauty.jpg'),
  pets: require('../../../assets/images/categories/pets.jpg'),
  tools: require('../../../assets/images/categories/tools.jpg'),
  collectibles: require('../../../assets/images/categories/collectibles.jpg'),
  business: require('../../../assets/images/categories/business.jpg'),
  computers: require('../../../assets/images/categories/computers.jpg'),
  decor: require('../../../assets/images/categories/decor.jpg'),
  events: require('../../../assets/images/categories/events.jpg'),
  travel: require('../../../assets/images/categories/travel.jpg'),
  stationery: require('../../../assets/images/categories/stationery.jpg'),
  solar: require('../../../assets/images/categories/solar.jpg'),
  medical: require('../../../assets/images/categories/medical.jpg'),
  farm: require('../../../assets/images/categories/farm.jpg'),
};

export const categories: Category[] = categoryInfo.map(category => ({
  ...category,
  image: categoryImages[category.id],
}));

const sellers = {
  omar: { ar: 'عمر', en: 'Omar' },
  layla: { ar: 'ليلى', en: 'Layla' },
  sami: { ar: 'سامي', en: 'Sami' },
  rania: { ar: 'رانيا', en: 'Rania' },
  khaled: { ar: 'خالد', en: 'Khaled' },
  noor: { ar: 'نور', en: 'Noor' },
} satisfies Record<string, Localized>;

export { cities };

/** Where the seed listings are, spread across a few governorates. */
const seedPlaces = [
  'amman-khalda',
  'irbid',
  'zarqa',
  'salt',
  'amman-abdoun',
  'aqaba',
  'madaba',
  'amman-sweileh',
].map(id => cities.find(c => c.id === id)!);

type Seed = {
  title: Localized;
  price: number;
  photo: string;
  condition: Condition;
  seller: Localized;
  brand?: string;
  type: string;
};

const seed = (
  ar: string,
  en: string,
  price: number,
  photo: string,
  condition: Condition,
  seller: Localized,
  type: string,
  brand?: string,
): Seed => ({
  title: { ar, en },
  price,
  photo,
  condition,
  seller,
  type,
  brand,
});

const s = sellers;
const listings: Record<CategoryId, Seed[]> = {
  mobiles: [
    seed(
      'آيفون 14 برو',
      'iPhone 14 Pro',
      520,
      'photo-1680687688158-e9165395ff00',
      'excellent',
      s.omar,
      'phones',
      'Apple',
    ),
    seed(
      'سامسونج جالكسي S21',
      'Samsung Galaxy S21',
      330,
      'photo-1610945265064-0e34e5519bbf',
      'good',
      s.layla,
      'phones',
      'Samsung',
    ),
    seed(
      'آيباد إير',
      'iPad Air',
      290,
      'photo-1544244015-0df4b3ffc6b0',
      'excellent',
      s.khaled,
      'tablets',
      'Apple',
    ),
    seed(
      'ساعة آبل',
      'Apple Watch',
      110,
      'photo-1579586337278-3befd40fd17a',
      'new',
      s.noor,
      'smartwatches',
      'Apple',
    ),
  ],
  electronics: [
    seed(
      'لابتوب ماك بوك',
      'MacBook Laptop',
      780,
      'photo-1517336714731-489689fd1ca8',
      'excellent',
      s.khaled,
      'laptops',
      'Apple',
    ),
    seed(
      'بلايستيشن 5',
      'PlayStation 5',
      380,
      'photo-1606813907291-d86efa9b94db',
      'excellent',
      s.omar,
      'gaming',
      'Sony',
    ),
    seed(
      'كاميرا رقمية',
      'Digital Camera',
      240,
      'photo-1516035069371-29a1b244cc32',
      'excellent',
      s.rania,
      'cameras',
      'Canon',
    ),
    seed(
      'سماعات لاسلكية',
      'Wireless Headphones',
      60,
      'photo-1505740420928-5e560c06d30e',
      'new',
      s.noor,
      'audio',
      'Sony',
    ),
  ],
  vehicles: [
    seed(
      'كيا سيراتو 2019',
      'Kia Cerato 2019',
      9500,
      'photo-1502877338535-766e1452684a',
      'loved',
      s.sami,
      'cars',
      'Kia',
    ),
    seed(
      'فورد موستانج 2018',
      'Ford Mustang 2018',
      18500,
      'photo-1494976388531-d1058494cdd8',
      'good',
      s.khaled,
      'cars',
      'Ford',
    ),
    seed(
      'فيات 500 موديل 2016',
      'Fiat 500 2016',
      6200,
      'photo-1549317661-bd32c8ce0db2',
      'excellent',
      s.rania,
      'cars',
      'Fiat',
    ),
    seed(
      'دراجة نارية',
      'Motorcycle',
      2200,
      'photo-1558981403-c5f9899a28bc',
      'excellent',
      s.omar,
      'motorcycles',
      'Honda',
    ),
  ],
  furniture: [
    seed(
      'كنبة ثلاثة مقاعد',
      '3-Seater Sofa',
      210,
      'photo-1555041469-a586c61ea9bc',
      'good',
      s.layla,
      'sofas',
      'IKEA',
    ),
    seed(
      'طاولة طعام خشب',
      'Wooden Dining Table',
      160,
      'photo-1533090161767-e6ffed986c88',
      'excellent',
      s.omar,
      'tables',
      'IKEA',
    ),
    seed(
      'كرسي مكتب',
      'Office Chair',
      45,
      'photo-1580480055273-228ff5388ef8',
      'new',
      s.sami,
      'chairs',
      'Home Centre',
    ),
    seed(
      'خزانة ملابس',
      'Wardrobe',
      130,
      'photo-1595428774223-ef52624120d2',
      'loved',
      s.rania,
      'storage',
      'IKEA',
    ),
  ],
  appliances: [
    seed(
      'غسالة أوتوماتيك',
      'Front-Load Washing Machine',
      180,
      'photo-1626806787461-102c1bfaaea1',
      'good',
      s.noor,
      'washing-machines',
      'Samsung',
    ),
    seed(
      'ثلاجة كلاسيكية',
      'Retro Fridge',
      350,
      'photo-1571175443880-49e1d25b2bc5',
      'excellent',
      s.layla,
      'fridges',
      'Smeg',
    ),
    seed(
      'مكنسة روبوت',
      'Robot Vacuum',
      120,
      'photo-1558317374-067fb5f30001',
      'new',
      s.sami,
      'small-appliances',
      'Xiaomi',
    ),
    seed(
      'فرن كهربائي صغير',
      'Toaster Oven',
      35,
      'photo-1574269909862-7e1d70bb8078',
      'good',
      s.khaled,
      'kitchen',
      'Black+Decker',
    ),
  ],
  fashion: [
    seed(
      'جاكيت جلد كلاسيكي',
      'Classic Leather Jacket',
      45,
      'photo-1551028719-00167b16eac5',
      'excellent',
      s.omar,
      'men',
      'Zara',
    ),
    seed(
      'فستان صيفي',
      'Summer Dress',
      28,
      'photo-1595777457583-95e059d581b8',
      'good',
      s.rania,
      'women',
      'Mango',
    ),
    seed(
      'حذاء رياضي نايكي',
      'Nike Sneakers',
      55,
      'photo-1542291026-7eec264c27ff',
      'excellent',
      s.sami,
      'shoes',
      'Nike',
    ),
    seed(
      'ساعة فاخرة',
      'Luxury Watch',
      320,
      'photo-1523170335258-f5ed11844a49',
      'excellent',
      s.khaled,
      'watches-jewelry',
      'Rolex',
    ),
  ],
  kids: [
    seed(
      'قطار خشبي للأطفال',
      'Wooden Train Set',
      30,
      'photo-1596461404969-9ae70f2830c1',
      'excellent',
      s.layla,
      'toys',
    ),
    seed(
      'مجموعة مكعبات ليغو',
      'LEGO Bricks Bundle',
      40,
      'photo-1587654780291-39c9404d746b',
      'good',
      s.omar,
      'toys',
      'LEGO',
    ),
    seed(
      'بدلة شتوية لطفل',
      'Baby Winter Suit',
      12,
      'photo-1522771930-78848d9293e8',
      'new',
      s.noor,
      'kids-clothing',
    ),
    seed(
      'دبدوب',
      'Teddy Bear',
      10,
      'photo-1530325553241-4f6e7690cf36',
      'new',
      s.rania,
      'toys',
    ),
  ],
  hobbies: [
    seed(
      'دراجة هوائية جبلية',
      'Mountain Bike',
      150,
      'photo-1485965120184-e220f721d03e',
      'good',
      s.noor,
      'bicycles',
      'Trek',
    ),
    seed(
      'جيتار أكوستيك',
      'Acoustic Guitar',
      90,
      'photo-1550985616-10810253b84d',
      'good',
      s.layla,
      'instruments',
      'Yamaha',
    ),
    seed(
      'مجموعة دمبلز',
      'Dumbbell Set',
      70,
      'photo-1534438327276-14e5300c3a48',
      'excellent',
      s.sami,
      'fitness',
    ),
    seed(
      'مجموعة كتب',
      'Book Collection',
      25,
      'photo-1512820790803-83ca734da794',
      'good',
      s.rania,
      'books',
    ),
  ],
  beauty: [
    seed(
      'عطر ديور سوفاج 100 مل',
      'Dior Sauvage EDT 100ml',
      65,
      'photo-1698877577733-65ae7dee328c',
      'excellent',
      s.khaled,
      'perfumes',
      'Dior',
    ),
    seed(
      'سشوار شعر',
      'Hair Dryer',
      35,
      'photo-1727364438136-6edc10ef0a52',
      'good',
      s.layla,
      'hair-grooming',
      'Philips',
    ),
    seed(
      'مجموعة عناية بالبشرة',
      'Skincare Set',
      28,
      'photo-1591130901921-3f0652bb3915',
      'new',
      s.noor,
      'skincare-makeup',
    ),
    seed(
      'جهاز قياس ضغط',
      'Blood Pressure Monitor',
      30,
      'photo-1615486511484-92e172cc4fe0',
      'excellent',
      s.sami,
      'health-devices',
      'Omron',
    ),
  ],
  pets: [
    seed(
      'سرير كلب كبير',
      'Large Dog Bed',
      25,
      'photo-1598397678815-c5dc869035b8',
      'good',
      s.rania,
      'beds-cages',
    ),
    seed(
      'حوض أسماك 100 لتر',
      'Aquarium 100L',
      70,
      'photo-1691387824643-227cc84127cf',
      'good',
      s.omar,
      'aquariums',
      'Juwel',
    ),
    seed(
      'بيت وشجرة قطط',
      'Cat Tree',
      30,
      'photo-1601758065893-25c11bfa69b5',
      'excellent',
      s.layla,
      'pet-accessories',
    ),
    seed(
      'قفص عصافير',
      'Bird Cage',
      20,
      'photo-1592487547379-5cfadfada28d',
      'good',
      s.khaled,
      'beds-cages',
    ),
  ],
  tools: [
    seed(
      'دريل ماكيتا شحن',
      'Makita Cordless Drill',
      60,
      'photo-1518709414768-a88981a4515d',
      'excellent',
      s.sami,
      'power-tools',
      'Makita',
    ),
    seed(
      'صندوق عدة',
      'Tool Box',
      22,
      'photo-1585569695919-db237e7cc455',
      'good',
      s.omar,
      'hand-tools',
    ),
    seed(
      'ماكينة قص عشب',
      'Lawn Mower',
      120,
      'photo-1458245201577-fc8a130b8829',
      'good',
      s.noor,
      'garden',
      'Bosch',
    ),
    seed(
      'عدة نجارة يدوية',
      'Carpentry Hand Tools',
      40,
      'photo-1567361808960-dec9cb578182',
      'good',
      s.rania,
      'hand-tools',
    ),
  ],
  collectibles: [
    seed(
      'كاميرا كانون قديمة',
      'Vintage Canon Camera',
      85,
      'photo-1603208234872-619ffa1209cb',
      'good',
      s.khaled,
      'antiques',
    ),
    seed(
      'مجموعة عملات قديمة',
      'Old Coin Collection',
      150,
      'photo-1512075135822-67cdd9dd7314',
      'good',
      s.sami,
      'coins-stamps',
    ),
    seed(
      'لوحة زيتية',
      'Oil Painting',
      95,
      'photo-1605845872108-b733db1f2663',
      'excellent',
      s.layla,
      'art',
    ),
    seed(
      'أسطوانات فينيل',
      'Vinyl Records',
      45,
      'photo-1602848597941-0d3d3a2c1241',
      'good',
      s.omar,
      'memorabilia',
    ),
  ],
  business: [
    seed(
      'ماكينة قهوة إسبريسو',
      'Espresso Machine',
      380,
      'photo-1620052087085-066a45b94877',
      'excellent',
      s.noor,
      'restaurant',
      'Breville',
    ),
    seed(
      'طابعة HP ليزر ملونة',
      'HP Color Laser Printer',
      140,
      'photo-1612815154858-60aa4c59eaa6',
      'excellent',
      s.khaled,
      'office',
      'HP',
    ),
    seed(
      'كرسي مكتب',
      'Office Chair',
      55,
      'photo-1580480095047-4aa43ab3bd1d',
      'good',
      s.rania,
      'office',
    ),
    seed(
      'آلة كاشير',
      'Cash Register',
      90,
      'photo-1617188293897-c42f7a74a316',
      'good',
      s.sami,
      'shop',
      'Casio',
    ),
  ],
  computers: [
    seed(
      'آي ماك 24 إنش',
      'iMac 24-inch',
      650,
      'SLZRDLFT96',
      'excellent',
      s.omar,
      'desktops',
      'Apple',
    ),
    seed(
      'شاشتين ديل 24 إنش',
      'Two Dell 24-inch Monitors',
      160,
      'B4145FFE64',
      'good',
      s.sami,
      'monitors',
      'Dell',
    ),
    seed(
      'كيبورد وماوس آبل لاسلكي',
      'Apple Magic Keyboard & Mouse',
      70,
      'LXHALDQ0MC',
      'excellent',
      s.layla,
      'peripherals',
      'Apple',
    ),
    seed(
      'سماعات مكتبية',
      'Desktop Speakers',
      35,
      '3TJ6NCTIRT',
      'good',
      s.khaled,
      'peripherals',
      'Edifier',
    ),
  ],
  decor: [
    seed(
      'طقم صحون وزبادي سيراميك',
      'Ceramic Plates & Bowls Set',
      30,
      '7HN9BQ3KXE',
      'excellent',
      s.noor,
      'tableware',
      'Karaca',
    ),
    seed(
      'إبريق شاي حديد',
      'Cast Iron Teapot',
      18,
      '5811FEC469',
      'excellent',
      s.layla,
      'kitchenware',
    ),
    seed(
      'سجادة صالون كبيرة',
      'Large Living Room Rug',
      85,
      '9ORZU6QN7S',
      'good',
      s.rania,
      'rugs-curtains',
      'IKEA',
    ),
    seed(
      'مزهرية زجاج',
      'Glass Vase',
      15,
      '5XCJE7CQY7',
      'new',
      s.omar,
      'decorations',
    ),
  ],
  events: [
    seed(
      'فستان عرس أبيض',
      'White Wedding Dress',
      400,
      '121CFQQ5ZM',
      'excellent',
      s.rania,
      'wedding-dresses',
      'Pronovias',
    ),
    seed(
      'فوانيس ورق للزينة',
      'Paper Lanterns',
      25,
      '1VZO8DDCHZ',
      'new',
      s.noor,
      'event-decor',
    ),
    seed(
      'بالونات ملونة للحفلات (100 حبة)',
      'Party Balloons (100 pack)',
      8,
      'DNWA3H3LCU',
      'new',
      s.sami,
      'party-supplies',
    ),
    seed(
      'علب هدايا مع شرائط',
      'Gift Boxes with Ribbons',
      12,
      'RIJZFSTJNH',
      'new',
      s.layla,
      'gifts',
    ),
  ],
  travel: [
    seed(
      'شنطة سفر جلد كلاسيكية',
      'Vintage Leather Suitcase',
      45,
      'XSIAE0X9G9',
      'good',
      s.omar,
      'suitcases',
    ),
    seed(
      'حقيبة سفر جلد',
      'Leather Duffel Bag',
      40,
      'B3KGCPF50Y',
      'excellent',
      s.layla,
      'suitcases',
    ),
    seed(
      'حقيبة ظهر صفراء',
      'Yellow Backpack',
      22,
      'LE23HHZVIF',
      'excellent',
      s.rania,
      'backpacks',
      'Fjällräven',
    ),
    seed(
      'حقيبة ظهر للكاميرا',
      'Camera Backpack',
      35,
      '4MT4167LN3',
      'good',
      s.sami,
      'backpacks',
      'Lowepro',
    ),
  ],
  stationery: [
    seed(
      'آلة حاسبة كاسيو',
      'Casio Calculator',
      12,
      'VVXW9WBTB8',
      'good',
      s.khaled,
      'calculators',
      'Casio',
    ),
    seed(
      'علبة ألوان خشبية 24 لون',
      '24 Coloured Pencils',
      6,
      'UYKW8TJK1Z',
      'new',
      s.noor,
      'art-supplies',
      'Faber-Castell',
    ),
    seed(
      'فراشي رسم',
      'Paint Brush Set',
      10,
      'Q1WF543QIR',
      'new',
      s.layla,
      'art-supplies',
      'Winsor & Newton',
    ),
    seed(
      'دفتر ملاحظات جلد',
      'Leather Notebook',
      9,
      '2H0QPGDVGZ',
      'new',
      s.rania,
      'notebooks',
      'Moleskine',
    ),
  ],
  solar: [
    seed(
      'ألواح شمسية 550 واط (4 ألواح)',
      '550W Solar Panels (set of 4)',
      360,
      'WVYUXNQBP8',
      'good',
      s.sami,
      'solar-panels',
      'Jinko',
    ),
    seed(
      'ألواح شمسية 400 واط (6 ألواح)',
      '400W Solar Panels (set of 6)',
      420,
      'VZK8YEAJDO',
      'good',
      s.omar,
      'solar-panels',
      'LONGi',
    ),
    seed(
      'باور بانك 20000 ملي أمبير',
      '20,000mAh Power Bank',
      20,
      'LPUWSQBPGV',
      'excellent',
      s.noor,
      'portable-power',
      'Xiaomi',
    ),
    seed(
      'نظام طاقة شمسية منزلي 5 كيلو واط',
      '5kW Home Solar System',
      2200,
      'GYLEJICBQT',
      'good',
      s.khaled,
      'solar-panels',
      'Huawei',
    ),
  ],
  medical: [
    seed(
      'كرسي متحرك قابل للطي',
      'Folding Wheelchair',
      90,
      '7LH1WLQAA6',
      'excellent',
      s.noor,
      'wheelchairs',
      'Invacare',
    ),
    seed(
      'كرسي متحرك مع مخدة',
      'Wheelchair with Cushion',
      70,
      'OQZYXPNK5H',
      'good',
      s.sami,
      'wheelchairs',
      'Drive Medical',
    ),
    seed(
      'سماعة طبيب ليتمان',
      'Littmann Stethoscope',
      45,
      'RAW1RLRTM7',
      'excellent',
      s.layla,
      'clinic',
      'Littmann',
    ),
    seed(
      'سماعة طبية للأطفال',
      'Paediatric Stethoscope',
      35,
      '9M1HWW2JFV',
      'excellent',
      s.omar,
      'clinic',
      'Littmann',
    ),
  ],
  farm: [
    seed(
      'تراكتور زراعي قديم',
      'Vintage Farm Tractor',
      3500,
      'ZPA56I9AW1',
      'good',
      s.khaled,
      'tractors',
      'Massey Ferguson',
    ),
    seed(
      'عربة يد زراعية',
      'Garden Wheelbarrow',
      30,
      'NSDVZHHF64',
      'good',
      s.rania,
      'farm-tools',
    ),
    seed(
      'خلايا نحل مع العدة',
      'Beehives with Kit',
      120,
      'OMX3XLKJNU',
      'good',
      s.omar,
      'beekeeping',
      'Lyson',
    ),
    seed(
      'تراكتور صغير',
      'Small Tractor',
      2800,
      'FGB346J1FS',
      'good',
      s.sami,
      'tractors',
      'Ford',
    ),
  ],
};

/** Models of the seed listings that have one (by listing id). */
const seedModels: Record<string, string> = {
  'mobiles-0': 'iPhone 14 Pro',
  'mobiles-1': 'Galaxy S21',
  'mobiles-2': 'iPad Air (5th gen)',
  'electronics-1': 'PlayStation 5 (Disc)',
  'vehicles-0': 'Cerato',
  'vehicles-1': 'Mustang',
  'vehicles-2': '500',
};

/** What each seller wrote (one language, as typed; at least 10 words). */
const seedDescriptions: Record<string, string> = {
  'mobiles-0':
    'Bought new from an official store in Amman and used with a case and screen protector from day one. Battery health 89%.\n\n' +
    'No scratches or dents, never repaired or opened. Face ID, all three cameras and the speakers work perfectly.\n\n' +
    'Comes with the original box, the cable and two cases. Selling only because I upgraded.',
  'mobiles-1':
    'الجهاز شغال 100% بدون أي مشاكل، فيه خدوش خفيفة على الإطار من الاستعمال. البطارية بتكفي يوم كامل والذاكرة 128 جيجا. معه الشاحن الأصلي والكفر.',
  'mobiles-2':
    'iPad Air 5th gen, 64GB Wi-Fi in space grey. Used mostly for reading and university notes, always in a folio case. ' +
    'The screen is flawless and the battery holds well. Comes with the original box and USB-C cable.',
  'mobiles-3':
    'ساعة آبل جديدة، فُتحت الكرتونة للفحص فقط ولم تُستعمل. وصلتني هدية ولا أحتاجها. المقاس 41 ملم، لون أسود، ومعها كل الملحقات الأصلية.',
  'electronics-0':
    'MacBook Air M1 13-inch with 8GB RAM and a 256GB SSD. Battery cycle count is 210 and health is 91%. ' +
    'No dents, and the keyboard and trackpad work perfectly. Charger included; selling because I switched to a desktop.',
  'electronics-1':
    'بلايستيشن 5 نسخة الأقراص، استعمال خفيف بالبيت ونظيف جداً. معه يدّين أصليتين وكل الكوابل، ولعبة FIFA مجاناً. ما انفتح ولا تصلّح أبداً.',
  'electronics-2':
    'Canon EOS 250D with the 18-55mm kit lens, about 8,000 shutter clicks. The sensor and lens are clean with no fungus or scratches. ' +
    'Comes with two batteries, a 64GB card, the charger and a shoulder bag.',
  'electronics-3':
    'سماعات سوني لاسلكية جديدة، استعملتها مرتين فقط. عزل الضوضاء ممتاز والبطارية بتدوم حوالي 30 ساعة. معها العلبة والكابل وحقيبة الحمل الأصلية.',
  'vehicles-0':
    'السيارة بحالة ممتازة، ماشية 85 ألف كم، صيانة دورية بالوكالة وكل الفواتير موجودة.\n\n' +
    'فحص كامل بدون ملاحظات، لون فضي، فتحة سقف، شاشة وكاميرا خلفية، والترخيص ساري لآخر السنة.\n\n' +
    'سبب البيع: السفر. الإطارات جديدة من شهرين والمكيف بارد.',
  'vehicles-1':
    'Ford Mustang 2018 EcoBoost, 2.3L turbo, automatic, 96,000 km. Imported from the US with a clean history report and serviced regularly at a known garage. ' +
    'Small scratch on the rear bumper, otherwise clean inside and out. Licensed until March.',
  'vehicles-2':
    'فيات 500 موديل 2016، ماشية 61 ألف كم، اقتصادية جداً بالبنزين ومناسبة للمدينة. فحص كامل، فتحة سقف بانوراما، وما فيها أي ضربة. صاحبة أولى والسيارة بحالة الوكالة.',
  'vehicles-3':
    'Honda CB500F, 2020, 14,000 km. Serviced every 4,000 km, with a new chain and tyres this year, and never dropped. ' +
    'Comes with a helmet and a phone mount. Papers are complete and the licence is valid.',
  'furniture-0':
    'كنبة ثلاث مقاعد من ايكيا، لون رمادي، القماش نظيف والأغطية بتنفك وبتنغسل. فيها علامات استعمال خفيفة على الذراع. الاستلام من البيت، وبنساعد بالتنزيل.',
  'furniture-1':
    'Solid wood dining table for six, 180 x 90 cm, with a natural oak finish. No scratches or water marks; we always used placemats. ' +
    'It comes apart for transport. Chairs not included.',
  'furniture-2':
    'كرسي مكتب جديد من هوم سنتر، ظهر شبك مريح ومسند للرقبة، والارتفاع قابل للتعديل. ركّبته وما استعملته لأنه ما ناسب المكتب. مع الكرتونة.',
  'furniture-3':
    'Large two-door wardrobe with a hanging rail and four shelves, 150 cm wide. Well used, with some marks on the side panels, ' +
    'but the doors close properly. Needs to be taken apart for pickup.',
  'appliances-0':
    'غسالة سامسونج أوتوماتيك 8 كيلو، تحميل أمامي، شغالة ممتاز وبدون تسريب. عمرها 4 سنين وتغيّر الكلتش السنة الماضية. البيع بسبب الانتقال لشقة مفروشة.',
  'appliances-1':
    'Smeg retro fridge in pastel blue, 248 litres with a small freezer compartment. Cools well and runs quietly, with no rust or dents. ' +
    'Bought in 2022, original manual included. Pickup from the ground floor.',
  'appliances-2':
    'مكنسة روبوت شاومي جديدة، بتكنس وبتمسح، وبتشتغل من التطبيق على الموبايل. فتحت الكرتونة للتجربة فقط. معها القاعدة والفرشاة الإضافية وكل القطع.',
  'appliances-3':
    'Black+Decker toaster oven, 20 litres, with grill and timer. Works perfectly; the glass door has a small mark that affects nothing. ' +
    'Tray and rack included. Great for a small kitchen or an office.',
  'fashion-0':
    'جاكيت جلد من زارا مقاس L، لون أسود، لبسته موسم واحد بس. الجلد طري وما فيه أي تشققات، والسحّابات كلها شغالة. مناسب للشتوية.',
  'fashion-1':
    'Mango summer dress, size M, floral print on light cotton. Worn a few times and always hand washed, so the colours are still bright. ' +
    'Midi length with adjustable straps.',
  'fashion-2':
    'حذاء نايكي رياضي مقاس 43، أصلي ومعه الفاتورة. ملبوس كم مرة بس، النعل نظيف وما فيه أي اهتراء. بيعه لأنه صغير علي شوي.',
  'fashion-3':
    'Rolex Oyster Perpetual 36mm, bought from an authorised dealer in 2019. Box, papers and receipt included. ' +
    'Serviced last year and keeps perfect time. Light hairlines on the bracelet only.',
  'kids-0':
    'مجموعة قطار خشبي للأطفال، فيها سكة دائرية وجسر وثلاث عربات. كل القطع موجودة ونظيفة. مناسبة من عمر 3 سنين وفوق.',
  'kids-1':
    'About two kilos of mixed LEGO bricks, including wheels, windows and around 15 minifigures. Washed and sorted in a storage box. ' +
    'No original instructions, but great for free building.',
  'kids-2':
    'بدلة شتوية لطفل جديدة مع التيكت، مقاس 6 إلى 9 شهور، مبطنة ودافية مع كبّوت. وصلتنا هدية مكررة وما انلبست.',
  'kids-3':
    'Soft brown teddy bear, about 40 cm tall, brand new with the tag still on. It was a gift we never used, kept in its bag.',
  'hobbies-0':
    'دراجة جبلية تريك مقاس 27.5، الإطار ألمنيوم، 21 سرعة وفرامل ديسك. صيانة كاملة الشهر الماضي وتغيّر الجنزير والفرامل. فيها خدوش خفيفة على الإطار.',
  'hobbies-1':
    'Yamaha F310 acoustic guitar, great for beginners. New strings fitted last month and the neck is straight. ' +
    'A few small marks on the body. Comes with a soft case, a strap and spare picks.',
  'hobbies-2':
    'مجموعة دمبلز قابلة للتعديل من 2 لـ 20 كيلو لكل إيد، مع الحامل. الأقراص مغلفة بالمطاط وما بتعمل صوت. استعمال بيتي خفيف.',
  'hobbies-3':
    'Collection of 25 English novels, mostly classics and bestsellers, all paperback. A few have pencil notes but every page is there. ' +
    'Selling as one bundle.',
  'beauty-0':
    'Dior Sauvage eau de toilette, 100ml bottle, about 80% left. Original, bought from a perfume shop in Abdali. ' +
    'Selling because I got a new one as a gift. Comes with the box.',
  'beauty-1':
    'سشوار فيليبس قوته 2200 واط، ثلاث درجات حرارة وفيه هواء بارد. استعمال خفيف وشغال تمام، معه الفوهة الأصلية.',
  'beauty-2':
    'Skincare set, all sealed and unused: cleanser, toner, serum and moisturiser. Bought two by mistake, this is the extra one.',
  'beauty-3':
    'جهاز قياس ضغط أومرون أوتوماتيك على الذراع، دقيق وبيحفظ آخر القراءات. معه الكم والعلبة، استعمال أشهر قليلة.',
  'pets-0':
    'سرير كلب كبير مقاس 90 سم، القماش بينفك وبينغسل بالغسالة. مستعمل بس نظيف ومغسول، ما فيه شقوق.',
  'pets-1':
    'Juwel aquarium, 100 litres, with the cabinet, filter, heater and LED light. Everything works; selling as we are moving. ' +
    'Fish not included.',
  'pets-2':
    'Cat tree about 120 cm tall with two beds, a hiding box and three scratching posts. Our cats barely used it, still firm.',
  'pets-3':
    'قفص عصافير حديد مع ثلاث مسكات ووعاء أكل وماء. القاعدة بتطلع للتنظيف بسهولة، حالته جيدة.',
  'tools-0':
    'Makita 18V cordless drill with two batteries, the charger and the case. Used for home jobs only, works perfectly.',
  'tools-1':
    'صندوق عدة كامل فيه مفكات ومفاتيح وكماشة وشاكوش ومتر. العدة كلها شغالة والصندوق قوي.',
  'tools-2':
    'Bosch electric lawn mower, 1400W with a 37 cm cut and the grass box. Serviced last spring, the blade was sharpened. ' +
    'Selling because we moved to a flat.',
  'tools-3':
    'مجموعة عدة نجارة يدوية: إزاميل ومنشار ومسحاج ومطرقة خشب. عدة قديمة بس حديدها ممتاز ومسنّنة.',
  'collectibles-0':
    'Vintage Canon rangefinder camera from the 1970s, silver and black. The shutter fires and the lens is clean, light meter not tested. ' +
    'A display piece or for film lovers.',
  'collectibles-1':
    'مجموعة عملات قديمة أردنية وعربية، أكثر من 60 قطعة من سنوات مختلفة، منها فلوس أردنية من الستينات. بتنباع مع بعض.',
  'collectibles-2':
    'Original oil painting on canvas, a landscape with trees, about 60 by 80 cm, in a wooden frame. Signed by a local artist.',
  'collectibles-3':
    'أسطوانات فينيل قديمة، حوالي 20 أسطوانة لفيروز وأم كلثوم وعبد الحليم. الأغلفة عليها آثار عمر بس الأسطوانات بتشتغل.',
  'business-0':
    'Breville espresso machine with built-in grinder, about a year old. Descaled regularly and makes great coffee. ' +
    'Ideal for a small café or an office. Comes with the milk jug and tamper.',
  'business-1':
    'HP colour laser printer, prints, scans and copies over Wi-Fi. The toners are about half full. Used in a small office.',
  'business-2':
    'كرسي مكتب جلد بني بعجلات ومسند ظهر عالي، الارتفاع بيتعدل. مستعمل بحالة جيدة.',
  'business-3':
    'آلة كاشير كاسيو للمحلات مع درج النقود والمفتاح. بتطبع الإيصالات وشغالة تمام، سكّرنا المحل.',
  'computers-0':
    'iMac 24-inch M1 with 8GB RAM and 256GB SSD, in blue. Used at home for office work and photos, the screen is perfect. Comes with the original keyboard and mouse.',
  'computers-1':
    'شاشتين ديل 24 إنش فل اتش دي مع الستاندات والكوابل. كانوا على مكتب شغل، ما فيهم ولا بكسل ميت.',
  'computers-2':
    'Apple Magic Keyboard and Magic Mouse 2, both rechargeable. Light signs of use, everything works and pairs straight away.',
  'computers-3':
    'سماعات مكتبية خشب بصوت قوي ونظيف، بتشتغل على الكمبيوتر أو التلفزيون. معها كيبل الصوت.',
  'decor-0':
    'Set of 12 ceramic plates and bowls in mixed earthy colours. No chips or cracks, dishwasher safe.',
  'decor-1':
    'إبريق شاي حديد ثقيل بيحافظ على الحرارة، من جوا مطلي ومعه مصفاة. استعمال قليل.',
  'decor-2':
    'Large rug about 200 by 300 cm, grey and cream. Professionally cleaned last month, no stains or worn spots.',
  'decor-3':
    'مزهرية زجاج شفافة مربعة، ارتفاعها 20 سم تقريباً. جديدة ما انستعملت.',
  'events-0':
    'White wedding dress, size 38, with a lace top and a long tulle skirt. Worn once for a few hours and dry cleaned since.',
  'events-1':
    'فوانيس ورق حمراء للزينة، 10 حبات بأحجام مختلفة. مناسبة للأعراس والحفلات ورمضان.',
  'events-2':
    'Pack of 100 latex balloons in bright mixed colours, 12 inch. New and sealed, left over from a birthday.',
  'events-3':
    'علب هدايا كرتون مع شرائط ذهبية، 6 حبات. مناسبة لتوزيعات الأعراس والمواليد.',
  'travel-0':
    'Vintage brown leather suitcase with brass locks and the key. Inside lining is clean; a great display piece or for short trips.',
  'travel-1':
    'شنطة سفر جلد بني بتتسع لأسبوع، مع حزام كتف. الجلد طري وما فيها ولا شق.',
  'travel-2':
    'Yellow backpack, 16 litres, fits a 13-inch laptop. Used for one semester, clean with no tears.',
  'travel-3':
    'حقيبة ظهر للكاميرا والعدسات مع فواصل قابلة للتعديل وغطاء للمطر. استعمال خفيف.',
  'stationery-0':
    'Casio calculator, works perfectly and the buttons are all clear. Good for school and university.',
  'stationery-1':
    'علبة ألوان خشبية 24 لون، جديدة ومسكّرة. مناسبة للمدرسة والرسم.',
  'stationery-2':
    'Set of 6 paint brushes for oil and acrylic, different sizes. New, never used.',
  'stationery-3':
    'دفتر ملاحظات بغلاف جلد وورق مسطر، حجم A5. جديد بكرتونته.',
  'solar-0':
    'Four 550W mono solar panels, removed from a roof after two years. Tested at full output, no cracks in the glass.',
  'solar-1':
    'ستة ألواح شمسية 400 واط، كانوا على مزرعة، شغالين تمام والزجاج سليم. بتنباع مع بعض.',
  'solar-2':
    'Xiaomi 20,000mAh power bank with two USB ports and fast charging. Charges a phone about four times.',
  'solar-3':
    'نظام طاقة شمسية منزلي 5 كيلو واط كامل مع الإنفرتر والقواعد. بنفك من السطح لأنا رح ننقل.',
  'medical-0':
    'Folding wheelchair with removable footrests and brakes on both wheels. Used for two months after an operation, like new.',
  'medical-1':
    'كرسي متحرك مع مخدة طبية للجلوس. الكفرات سليمة والفرامل شغالة.',
  'medical-2':
    'Littmann Classic III stethoscope in navy, used through medical school. Clean, with spare ear tips.',
  'medical-3':
    'سماعة طبية ليتمان للأطفال، استعمال قليل بعيادة. مع العلبة الأصلية.',
  'farm-0':
    'Old Massey Ferguson tractor, starts and runs, used on a family farm in the Jordan Valley. Sold as it is.',
  'farm-1':
    'عربة يد حديد للمزرعة والحديقة، الكفر جديد. بتحمل لحد 100 كيلو.',
  'farm-2':
    'Three wooden beehives with frames, a smoker, a hive tool and a bee suit. The hives are empty and clean.',
  'farm-3':
    'تراكتور صغير فورد مناسب للمزارع الصغيرة والبساتين. الماتور ممتاز والكفرات جيدة.',
};

/** The shop test reports on the seed phones and electronics (photos bundled). */
const seedCertificates: Record<
  string,
  { image: number; shopName: string; testedAt: string; specs: string[] }
> = {
  'mobiles-0': {
    image: require('../../../assets/images/certificates/mobiles-0.jpg'),
    shopName: 'Smart Fix Mobile',
    testedAt: '2026-10-20',
    specs: ['128GB', 'Battery 89%'],
  },
  'mobiles-1': {
    image: require('../../../assets/images/certificates/mobiles-1.jpg'),
    shopName: 'Al-Wafa Electronics',
    testedAt: '2026-10-23',
    specs: ['128GB', '8GB RAM'],
  },
  'mobiles-2': {
    image: require('../../../assets/images/certificates/mobiles-2.jpg'),
    shopName: 'Smart Fix Mobile',
    testedAt: '2026-10-16',
    specs: ['64GB', 'Wi-Fi'],
  },
  'mobiles-3': {
    image: require('../../../assets/images/certificates/mobiles-3.jpg'),
    shopName: 'Tech Care Center',
    testedAt: '2026-10-24',
    specs: ['41mm', 'Battery 100%'],
  },
  'electronics-0': {
    image: require('../../../assets/images/certificates/electronics-0.jpg'),
    shopName: 'Tech Care Center',
    testedAt: '2026-10-21',
    specs: ['8GB RAM', '256GB SSD', 'Battery 91%'],
  },
  'electronics-1': {
    image: require('../../../assets/images/certificates/electronics-1.jpg'),
    shopName: 'Al-Wafa Electronics',
    testedAt: '2026-10-22',
    specs: ['825GB', 'Disc drive OK'],
  },
  'electronics-2': {
    image: require('../../../assets/images/certificates/electronics-2.jpg'),
    shopName: 'Tech Care Center',
    testedAt: '2026-10-19',
    specs: ['24.1MP', '8,000 shots'],
  },
  'electronics-3': {
    image: require('../../../assets/images/certificates/electronics-3.jpg'),
    shopName: 'Al-Wafa Electronics',
    testedAt: '2026-10-25',
    specs: ['Bluetooth OK', 'Noise cancelling OK'],
  },
  'auction-mobiles': {
    image: require('../../../assets/images/certificates/auction-mobiles.jpg'),
    shopName: 'Smart Fix Mobile',
    testedAt: '2026-10-24',
    specs: ['256GB', 'Battery 92%'],
  },
};

const certificateOf = (id: string) => {
  const cert = seedCertificates[id];
  return cert && { ...cert, testedAt: Date.parse(cert.testedAt) };
};

/** Demo auction per category: which listing it copies, opening bid, time left. */
const auctions: Record<
  CategoryId,
  {
    index: number;
    price: number;
    minutes: number;
    bids: number;
    increment: number;
  }
> = {
  mobiles: { index: 0, price: 450, minutes: 45, bids: 18, increment: 10 },
  electronics: { index: 1, price: 250, minutes: 150, bids: 12, increment: 10 },
  vehicles: { index: 3, price: 1800, minutes: 1200, bids: 3, increment: 50 },
  furniture: { index: 1, price: 85, minutes: 480, bids: 4, increment: 5 },
  appliances: { index: 0, price: 140, minutes: 600, bids: 6, increment: 5 },
  fashion: { index: 3, price: 210, minutes: 360, bids: 9, increment: 10 },
  kids: { index: 1, price: 25, minutes: 240, bids: 5, increment: 2 },
  hobbies: { index: 1, price: 60, minutes: 2400, bids: 6, increment: 5 },
  beauty: { index: 0, price: 55, minutes: 300, bids: 7, increment: 2 },
  pets: { index: 1, price: 50, minutes: 900, bids: 3, increment: 5 },
  tools: { index: 0, price: 45, minutes: 720, bids: 5, increment: 2 },
  collectibles: { index: 1, price: 120, minutes: 1800, bids: 11, increment: 5 },
  business: { index: 0, price: 300, minutes: 1440, bids: 4, increment: 10 },
  computers: { index: 0, price: 550, minutes: 50, bids: 6, increment: 10 },
  decor: { index: 2, price: 60, minutes: 660, bids: 5, increment: 5 },
  events: { index: 0, price: 300, minutes: 270, bids: 8, increment: 10 },
  travel: { index: 1, price: 30, minutes: 780, bids: 4, increment: 2 },
  stationery: { index: 0, price: 8, minutes: 330, bids: 3, increment: 1 },
  solar: { index: 0, price: 300, minutes: 200, bids: 5, increment: 10 },
  medical: { index: 0, price: 60, minutes: 1000, bids: 4, increment: 5 },
  farm: { index: 2, price: 90, minutes: 1300, bids: 6, increment: 5 },
};

/**
 * More photos on some demo auctions, so Home's cards have photos to page through (StockSnap ids, the
 * same kind of thing as the cover).
 */
const auctionPhotos: Partial<Record<CategoryId, string[]>> = {
  computers: ['QUU0AQABSN', 'YV7QRYE0KL'],
  solar: ['EFYB8VJXNT', 'GYLEJICBQT'],
  events: ['DEM8X1LW8D', 'HB1CUEWMRS'],
  medical: ['M38DGA9LK7', 'N3CEZK5HJ5'],
};

/** Made-up but stable view counts, so "most viewed" has an order. */
const seedViews = (categoryIndex: number, index: number) =>
  40 + ((categoryIndex * 37 + index * 83) % 260);

/** All seed listings. Auction end times count from `startedAt` (app launch). */
export function buildItems(startedAt: number): Item[] {
  return categories.flatMap(({ id: category }, categoryIndex) => {
    const fixed: Item[] = listings[category].map((l, index) => ({
      id: `${category}-${index}`,
      category,
      title: l.title,
      priceFils: jod(l.price),
      imageUrl: photoUrl(l.photo),
      condition: l.condition,
      seller: l.seller,
      sellerId: `user-${l.seller.en.toLowerCase()}`,
      description: seedDescriptions[`${category}-${index}`],
      testCertificate: certificateOf(`${category}-${index}`),
      status: 'active',
      brand: l.brand,
      model: seedModels[`${category}-${index}`],
      type: l.type,
      verified: index % 3 !== 0,
      location: (({ id, name, governorate }) => ({ id, name, governorate }))(
        seedPlaces[(categoryIndex + index) % seedPlaces.length],
      ),
      saleType: 'fixed',
      views: seedViews(categoryIndex, index),
    }));
    const demo = auctions[category];
    const auction: Item = {
      ...fixed[demo.index],
      id: `auction-${category}`,
      ...(category === 'mobiles' && {
        title: {
          ar: 'آيفون 14 برو ماكس 256 جيجا',
          en: 'iPhone 14 Pro Max 256GB',
        },
        model: 'iPhone 14 Pro Max',
        description:
          'iPhone 14 Pro Max 256GB in deep purple. Battery health 92%, always used with a case and screen protector. ' +
          'No repairs; Face ID and the cameras work perfectly. Box and cable included.',
        testCertificate: certificateOf('auction-mobiles'),
      }),
      ...(auctionPhotos[category] && {
        imageUrls: [
          fixed[demo.index].imageUrl,
          ...auctionPhotos[category].map(photoUrl),
        ],
      }),
      priceFils: jod(demo.price),
      saleType: 'auction',
      views: seedViews(categoryIndex, demo.index) * 3,
      verified: true,
      auction: {
        endsAt: startedAt + demo.minutes * 60 * 1000,
        bidCount: demo.bids,
        incrementFils: jod(demo.increment),
      },
    };
    return [...fixed, auction];
  });
}
