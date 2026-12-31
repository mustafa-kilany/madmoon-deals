// Categories (GET /categories) and the item types per category (GET
// /categories/filters): brands, models, and which types need a shop test
// certificate. Kept apart from catalog.ts (which bundles images) so the
// backend can load it in Node too.

import type {
  Category,
  CategoryFilters,
  CategoryId,
  ItemType,
} from '@/lib/types';
import { brandsByType } from './brands';

/** The 21 root categories (GET /categories), without their bundled images. */
export const categoryInfo: Omit<Category, 'image'>[] = [
  {
    id: 'mobiles',
    name: { ar: 'موبايلات وتابلت', en: 'Mobiles & Tablets' },
    icon: 'Smartphone',
  },
  {
    id: 'electronics',
    name: { ar: 'إلكترونيات', en: 'Electronics' },
    icon: 'Laptop',
  },
  {
    id: 'vehicles',
    name: { ar: 'سيارات ومركبات', en: 'Cars & Vehicles' },
    icon: 'Car',
  },
  {
    id: 'furniture',
    name: { ar: 'أثاث ومنزل', en: 'Home & Furniture' },
    icon: 'Sofa',
  },
  {
    id: 'appliances',
    name: { ar: 'أجهزة منزلية', en: 'Home Appliances' },
    icon: 'Refrigerator',
  },
  { id: 'fashion', name: { ar: 'أزياء', en: 'Fashion' }, icon: 'Shirt' },
  {
    id: 'kids',
    name: { ar: 'أطفال ومواليد', en: 'Kids & Baby' },
    icon: 'Baby',
  },
  {
    id: 'hobbies',
    name: { ar: 'رياضة وهوايات', en: 'Sports & Hobbies' },
    icon: 'Dumbbell',
  },
  // Added 2026-12-16, from what OpenSooq, Amazon and eBay list that these 8 didn't cover. Goods a
  // courier can carry only: no live animals, property, jobs or services.
  {
    id: 'beauty',
    name: { ar: 'جمال وصحة', en: 'Beauty & Health' },
    icon: 'Sparkles',
  },
  {
    id: 'pets',
    name: { ar: 'مستلزمات الحيوانات', en: 'Pet Supplies' },
    icon: 'PawPrint',
  },
  {
    id: 'tools',
    name: { ar: 'عدد وحدائق', en: 'Tools & Garden' },
    icon: 'Wrench',
  },
  {
    id: 'collectibles',
    name: { ar: 'مقتنيات وتحف', en: 'Collectibles & Antiques' },
    icon: 'Gem',
  },
  {
    id: 'business',
    name: { ar: 'معدات وأعمال', en: 'Business & Equipment' },
    icon: 'Briefcase',
  },
  // Added later on 2026-12-16, so Home's categories fill two to three rows on a computer.
  {
    id: 'computers',
    name: { ar: 'كمبيوتر وملحقات', en: 'Computers & Accessories' },
    icon: 'Monitor',
  },
  {
    id: 'decor',
    name: { ar: 'ديكور ومستلزمات منزلية', en: 'Home Décor & Kitchenware' },
    icon: 'Lamp',
  },
  {
    id: 'events',
    name: { ar: 'أعراس ومناسبات', en: 'Weddings & Events' },
    icon: 'Gift',
  },
  {
    id: 'travel',
    name: { ar: 'سفر وحقائب', en: 'Travel & Luggage' },
    icon: 'Luggage',
  },
  {
    id: 'stationery',
    name: { ar: 'قرطاسية ولوازم مدرسية', en: 'School & Office Supplies' },
    icon: 'Pencil',
  },
  {
    id: 'solar',
    name: { ar: 'طاقة شمسية', en: 'Solar Energy' },
    icon: 'Sun',
  },
  {
    id: 'medical',
    name: { ar: 'معدات طبية', en: 'Medical & Mobility' },
    icon: 'Stethoscope',
  },
  {
    id: 'farm',
    name: { ar: 'زراعة ومعدات زراعية', en: 'Farm & Agriculture' },
    icon: 'Sprout',
  },
];

const itemType = (id: string, ar: string, en: string): ItemType => ({
  id,
  name: { ar, en },
});

/**
 * Listing one needs proof of the device: a shop's test certificate, or a screenshot of
 * its settings (lib/deviceProof.ts). Phones and laptops only (the owner, 2026-12-31).
 */
const testedTypes: Partial<Record<CategoryId, string[]>> = {
  mobiles: ['phones'],
  electronics: ['laptops'],
};

/**
 * Each type with its brands / models from brands.ts, and the category's
 * brands: every type's, de-duplicated.
 */
const withBrands = (category: CategoryId, plain: ItemType[]) => {
  const types = plain.map(type => ({
    ...type,
    ...brandsByType[category][type.id],
    ...(testedTypes[category]?.includes(type.id) && {
      requiresTestCertificate: true,
    }),
  }));
  return {
    types,
    brands: [...new Set(types.flatMap(type => type.brands ?? []))],
  };
};

const filters: Record<CategoryId, ItemType[]> = {
  mobiles: [
    itemType('phones', 'هواتف', 'Phones'),
    itemType('tablets', 'أجهزة لوحية', 'Tablets'),
    itemType('smartwatches', 'ساعات ذكية', 'Smartwatches'),
    itemType('accessories', 'إكسسوارات', 'Accessories'),
  ],
  electronics: [
    itemType('laptops', 'لابتوبات', 'Laptops'),
    itemType('gaming', 'ألعاب فيديو', 'Gaming'),
    itemType('tvs', 'شاشات وتلفزيونات', 'TVs & Screens'),
    itemType('cameras', 'كاميرات', 'Cameras'),
    itemType('audio', 'سماعات وصوتيات', 'Audio'),
  ],
  vehicles: [
    itemType('cars', 'سيارات', 'Cars'),
    itemType('motorcycles', 'دراجات نارية', 'Motorcycles'),
    itemType('parts', 'قطع غيار', 'Parts & Accessories'),
    itemType('scooters', 'سكوترات', 'Scooters'),
  ],
  furniture: [
    itemType('sofas', 'كنب', 'Sofas'),
    itemType('tables', 'طاولات', 'Tables'),
    itemType('chairs', 'كراسي', 'Chairs'),
    itemType('storage', 'خزائن', 'Storage'),
    itemType('beds', 'أسِرّة', 'Beds'),
  ],
  appliances: [
    itemType('fridges', 'ثلاجات', 'Fridges'),
    itemType('washing-machines', 'غسالات', 'Washing Machines'),
    itemType('kitchen', 'أجهزة مطبخ', 'Kitchen'),
    itemType('air-conditioners', 'مكيفات', 'Air Conditioners'),
    itemType('small-appliances', 'أجهزة صغيرة', 'Small Appliances'),
  ],
  fashion: [
    itemType('men', 'رجالي', "Men's Clothing"),
    itemType('women', 'نسائي', "Women's Clothing"),
    itemType('shoes', 'أحذية', 'Shoes'),
    itemType('bags', 'حقائب', 'Bags'),
    itemType('watches-jewelry', 'ساعات ومجوهرات', 'Watches & Jewelry'),
  ],
  kids: [
    itemType('toys', 'ألعاب أطفال', 'Toys'),
    itemType('strollers', 'عربات أطفال', 'Strollers'),
    itemType('car-seats', 'كراسي سيارة', 'Car Seats'),
    itemType('kids-clothing', 'ملابس أطفال', 'Kids Clothing'),
  ],
  hobbies: [
    itemType('bicycles', 'دراجات هوائية', 'Bicycles'),
    itemType('fitness', 'معدات رياضية', 'Fitness'),
    itemType('instruments', 'آلات موسيقية', 'Instruments'),
    itemType('books', 'كتب', 'Books'),
    itemType('camping', 'تخييم ورحلات', 'Camping'),
  ],
  beauty: [
    itemType('perfumes', 'عطور', 'Perfumes'),
    itemType('skincare-makeup', 'عناية بالبشرة ومكياج', 'Skincare & Makeup'),
    itemType('hair-grooming', 'أجهزة العناية بالشعر', 'Hair & Grooming'),
    itemType('health-devices', 'أجهزة صحية', 'Health Devices'),
  ],
  pets: [
    itemType('beds-cages', 'أسرّة وأقفاص', 'Beds & Cages'),
    itemType('aquariums', 'أحواض أسماك', 'Aquariums'),
    itemType('pet-accessories', 'إكسسوارات الحيوانات', 'Pet Accessories'),
    itemType('pet-toys', 'ألعاب الحيوانات', 'Pet Toys'),
  ],
  tools: [
    itemType('power-tools', 'عدد كهربائية', 'Power Tools'),
    itemType('hand-tools', 'عدد يدوية', 'Hand Tools'),
    itemType('garden', 'حدائق', 'Garden'),
    itemType('lighting', 'إنارة', 'Lighting'),
    itemType('building', 'مواد بناء', 'Building Supplies'),
  ],
  collectibles: [
    itemType('antiques', 'تحف', 'Antiques'),
    itemType('coins-stamps', 'عملات وطوابع', 'Coins & Stamps'),
    itemType('art', 'لوحات وفنون', 'Art'),
    itemType('memorabilia', 'تذكارات', 'Memorabilia'),
  ],
  business: [
    itemType('office', 'معدات مكتبية', 'Office Equipment'),
    itemType('restaurant', 'معدات مطاعم ومقاهي', 'Restaurant & Café'),
    itemType('shop', 'معدات محلات', 'Shop Equipment'),
    itemType('machinery', 'آلات ومعدات صناعية', 'Machinery'),
  ],
  computers: [
    itemType('desktops', 'كمبيوترات مكتبية', 'Desktops'),
    itemType('monitors', 'شاشات كمبيوتر', 'Monitors'),
    itemType('pc-parts', 'قطع كمبيوتر', 'PC Parts'),
    itemType('networking', 'راوترات وشبكات', 'Networking'),
    itemType('peripherals', 'كيبورد وماوس وملحقات', 'Keyboards, Mice & More'),
  ],
  decor: [
    itemType('kitchenware', 'أدوات مطبخ وأواني', 'Kitchenware'),
    itemType('tableware', 'أطقم سفرة', 'Tableware'),
    itemType('rugs-curtains', 'سجاد وستائر', 'Rugs & Curtains'),
    itemType('bedding', 'مفروشات وأغطية', 'Bedding'),
    itemType('decorations', 'إكسسوارات ديكور', 'Decorations'),
  ],
  events: [
    itemType('wedding-dresses', 'فساتين أعراس وسهرة', 'Wedding & Evening Dresses'),
    itemType('event-decor', 'زينة مناسبات', 'Event Decor'),
    itemType('party-supplies', 'مستلزمات حفلات', 'Party Supplies'),
    itemType('gifts', 'هدايا وتوزيعات', 'Gifts & Favours'),
  ],
  travel: [
    itemType('suitcases', 'حقائب سفر', 'Suitcases'),
    itemType('backpacks', 'حقائب ظهر', 'Backpacks'),
    itemType('travel-accessories', 'إكسسوارات سفر', 'Travel Accessories'),
    itemType('roof-boxes', 'صناديق وحاملات سيارة', 'Roof Boxes & Carriers'),
  ],
  stationery: [
    itemType('school-supplies', 'لوازم مدرسية', 'School Supplies'),
    itemType('notebooks', 'دفاتر وأقلام', 'Notebooks & Pens'),
    itemType('art-supplies', 'أدوات رسم وفنون', 'Art Supplies'),
    itemType('calculators', 'آلات حاسبة', 'Calculators'),
  ],
  solar: [
    itemType('solar-panels', 'ألواح شمسية', 'Solar Panels'),
    itemType('inverters', 'إنفرترات', 'Inverters'),
    itemType('batteries', 'بطاريات تخزين', 'Storage Batteries'),
    itemType('solar-heaters', 'سخانات شمسية', 'Solar Water Heaters'),
    itemType('portable-power', 'طاقة متنقلة', 'Portable Power'),
  ],
  medical: [
    itemType('wheelchairs', 'كراسي متحركة', 'Wheelchairs'),
    itemType('walkers', 'مشايات وعكازات', 'Walkers & Crutches'),
    itemType('medical-beds', 'أسرّة طبية', 'Medical Beds'),
    itemType('clinic', 'معدات عيادات', 'Clinic Equipment'),
  ],
  farm: [
    itemType('tractors', 'تراكتورات', 'Tractors'),
    itemType('farm-tools', 'أدوات زراعية', 'Farm Tools'),
    itemType('irrigation', 'ري ومضخات', 'Irrigation & Pumps'),
    itemType('beekeeping', 'تربية نحل', 'Beekeeping'),
    itemType('greenhouses', 'بيوت بلاستيكية', 'Greenhouses'),
  ],
};

export const categoryFilters = Object.fromEntries(
  Object.entries(filters).map(([id, types]) => [
    id,
    withBrands(id as CategoryId, types),
  ]),
) as Record<CategoryId, CategoryFilters>;
