// Finding a device's name in text read off a photo. People and devices write one model many
// ways: a shop writes "Samsung S23 Ultra" or "ايفون 14 برو ماكس", a MacBook shows its size and
// chip on lines of their own, and the reader gets a letter wrong here and there. Pure
// functions, shared by the app, the website and the server (deviceProof.ts uses them).
//
// The rule behind all of it: a digit is never guessed, and a name with "Pro", "Max", "Lite"…
// after it is another model. Refusing an honest photo costs a second try; accepting the wrong
// device costs a buyer their money.

/** Arabic-Indic (٠١٢…) and Persian (۰۱۲…) digits → 0-9. */
export const westernDigits = (text: string) =>
  text
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0));

// ── One way of writing ──────────────────────────────────────────────────────

/** Device words as they are written in Arabic (أ إ آ already ا, and ة already ه). */
const ARABIC_NAMES: [arabic: string, latin: string][] = [
  ['ايفون|ايفن|اي فون', 'iphone'],
  ['ايباد|اي باد', 'ipad'],
  ['ماك بوك', 'macbook'],
  ['سامسونج|سامسونغ|سامسونق|سمسونج', 'samsung'],
  ['جالكسي|جالاكسي|جلاكسي|غالاكسي|جلكسي', 'galaxy'],
  ['شاومي|شياومي', 'xiaomi'],
  ['ريدمي', 'redmi'],
  ['بوكو', 'poco'],
  ['هواوي|هووي', 'huawei'],
  ['هونر|هونور', 'honor'],
  ['اوبو', 'oppo'],
  ['ريلمي|ريل مي', 'realme'],
  ['فيفو', 'vivo'],
  ['ون بلس|ون بلاس', 'oneplus'],
  ['بكسل|بيكسل', 'pixel'],
  ['انفنكس|انفينكس|انفينيكس', 'infinix'],
  ['تكنو', 'tecno'],
  ['نوكيا', 'nokia'],
  ['موتورولا', 'motorola'],
  ['بلاي ستيشن|بلي ستيشن', 'playstation'],
  ['اكس بوكس', 'xbox'],
  ['سيرفس|سيرفيس', 'surface'],
  ['برو', 'pro'],
  ['ماكس', 'max'],
  ['بلس|بلاس', 'plus'],
  ['ميني', 'mini'],
  ['الترا|اولترا|التر', 'ultra'],
  ['لايت', 'lite'],
  ['نوت', 'note'],
  ['فولد', 'fold'],
  ['فليب', 'flip'],
  ['سليم', 'slim'],
  ['ايدج', 'edge'],
  ['اف اي', 'fe'],
  ['تاب', 'tab'],
  ['اير', 'air'],
  ['نوفا', 'nova'],
  ['ماجيك', 'magic'],
  ['رينو', 'reno'],
  ['سبارك', 'spark'],
  ['كامون', 'camon'],
  ['هوت', 'hot'],
  ['سمارت', 'smart'],
  ['زيرو', 'zero'],
];
/** Letters spelled out, before a number or a fold: "اس 23", "ايه 54", "زد فليب 6". */
const ARABIC_LETTERS: [arabic: string, latin: string][] = [
  ['اس', 's'],
  ['ايه', 'a'],
  ['زد', 'z'],
  ['اكس', 'x'],
  ['واي', 'y'],
  ['سي', 'c'],
  ['جي', 'g'],
];
const ARABIC_PATTERNS: [RegExp, string][] = [
  ...ARABIC_NAMES.map(
    ([arabic, latin]) =>
      [
        new RegExp(
          `(?<!\\p{L})(?:ال)?(?:${arabic.replace(/ /g, '\\s?')})(?!\\p{L})`,
          'gu',
        ),
        ` ${latin} `,
      ] as [RegExp, string],
  ),
  ...ARABIC_LETTERS.map(
    ([arabic, latin]) =>
      [
        new RegExp(`(?<!\\p{L})${arabic}(?=\\s?\\d|\\s*(?:fold|flip))`, 'gu'),
        ` ${latin}`,
      ] as [RegExp, string],
  ),
];

/** After "Galaxy", shorter still: "جالكسي س 25", "جالكسي اي 54". */
const GALAXY_LETTERS: [RegExp, string][] = [
  [/(?<=(?:galaxy|samsung)\s+)س(?=\s?\d)/g, 's'],
  [/(?<=(?:galaxy|samsung)\s+)(?:اي|يه|ا)(?=\s?\d)/g, 'a'],
];

/** What some laptops call themselves in Windows → the name they are sold under. */
const CODES: [RegExp, string][] = [
  // "Surface Laptop, 7th Edition"
  [
    /(surface (?:laptop|pro)),? (\d+)(?:st|nd|rd|th) edition/g,
    '$1 $2 (edition)',
  ],
  // "HP Laptop 15s-fq5xxx"
  [/\bhp laptop (1[4-7])s(?=-)/g, 'hp laptop $1 : s'],
  // "AirPods Pro (2nd generation)" is sold as the AirPods Pro 2.
  [
    /\bair\s?pods?( pro| max)?\s*\(?([2-9])(?:nd|rd|th)[\s-]*gen[a-z]*\)?/g,
    'airpods$1 $2',
  ],
  // Acer: "Aspire A515-56", "Nitro AN515-57", "Swift SF314-43", "Predator PH315-54"
  [/\baspire a([357])\d\d(?![a-z0-9])/g, 'aspire $1 : a$1xx'],
  [/\bnitro anv\d\d(?![a-z0-9])/g, 'nitro v : anv'],
  [/\bnitro an5\d\d(?![a-z0-9])/g, 'nitro 5 : an5xx'],
  [/\bswift sf3\d\d(?![a-z0-9])/g, 'swift 3 : sf3xx'],
  [/\bswift sfg\d\d(?![a-z0-9])/g, 'swift go : sfg'],
  [/\bpredator ph(?:n\d\d|\d{3})(?![a-z0-9])/g, 'predator helios : ph'],
  [/\bpredator pt\d{3}(?![a-z0-9])/g, 'predator triton : pt'],
];

/**
 * A right-to-left line prints the "+" that ends a Latin name on the name's far side:
 * "نوع الجهاز +Samsung Galaxy S25" is the S25+. A phone number's "+" stands before a digit.
 */
const plusAtTheEnd = (text: string) =>
  text.replace(/^.*[\u0600-\u06ff].*$/gm, line =>
    line.replace(
      /(?<![\p{L}\d])\+(?=[a-z])([a-z0-9 \-()"]*[a-z0-9)"])/giu,
      '$1+',
    ),
  );

/** Lower case, 0-9, and device words in Latin letters, however they were written. */
export function plainNames(text: string): string {
  let out = plusAtTheEnd(westernDigits(text))
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[“”″]|''|’’/g, '"');
  if (/[\u0600-\u06ff]/.test(out))
    for (const [pattern, latin] of [...ARABIC_PATTERNS, ...GALAXY_LETTERS])
      out = out.replace(pattern, latin);
  for (const [pattern, name] of CODES) out = out.replace(pattern, name);
  return out;
}

// ── Brands ──────────────────────────────────────────────────────────────────

/**
 * Other ways to name a brand, as plainNames() leaves them. Its own families count too:
 * "Galaxy S23" is a Samsung.
 */
const BRAND_SPELLINGS: Record<string, string[]> = {
  apple: ['apple', 'ابل', 'iphone', 'ipad', 'macbook', 'imac'],
  samsung: ['samsung', 'galaxy'],
  xiaomi: ['xiaomi', 'redmi', 'poco'],
  google: ['google', 'جوجل', 'pixel'],
  sony: ['sony', 'سوني', 'playstation'],
  microsoft: ['microsoft', 'مايكروسوفت', 'xbox', 'surface'],
  nintendo: ['nintendo', 'نينتندو'],
  motorola: ['motorola', 'moto'],
  lenovo: ['lenovo', 'لينوفو'],
  hp: ['hp', 'اتش بي'],
  dell: ['dell', 'ديل'],
  asus: ['asus', 'اسوس'],
  acer: ['acer', 'ايسر'],
  lg: ['lg', 'ال جي'],
  canon: ['canon', 'كانون'],
  nikon: ['nikon', 'نيكون'],
};
const spellingsOf = (brand: string) =>
  BRAND_SPELLINGS[brand.toLowerCase()] ?? [plainNames(brand).trim()];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The brand as a whole word ("iPhone14" counts, but "ابل" inside "قابل" or
 * "ديل" inside "تعديل" doesn't).
 */
export function brandOnPaper(text: string, brand: string): boolean {
  const plain = plainNames(text);
  return spellingsOf(brand).some(spelling =>
    new RegExp(
      `(?<!\\p{L})${spelling.split(/\s+/).map(escape).join('\\s*')}(?!\\p{L})`,
      'u',
    ).test(plain),
  );
}

/** Words that say "another maker's" when they stand right before a model: "Redmi A3" isn't Oppo's A3. */
const MAKERS = [
  ...Object.values(BRAND_SPELLINGS).flat(),
  ...['huawei', 'honor', 'oppo', 'realme', 'vivo', 'oneplus', 'infinix'],
  ...['tecno', 'nokia', 'itel', 'zte', 'nothing', 'tcl', 'xperia', 'reno'],
].filter(word => /^[a-z]+$/.test(word));

/** Any device's page may name these: "Google Play", "Microsoft Windows". */
const NOT_OTHERS = ['google', 'microsoft', 'apple', 'nothing'];
const OTHERS = new RegExp(
  `(?<!\\p{L})(?:${MAKERS.filter(w => !NOT_OTHERS.includes(w)).join(
    '|',
  )})(?!\\p{L})`,
  'gu',
);

// ── Words after the name ────────────────────────────────────────────────────

/** Right after a model, these make it another one. */
const VARIANTS = [
  ...['pro', 'max', 'plus', 'ultra', 'mini', 'lite', 'fe', 'se', 'neo', 'edge'],
  ...['fold', 'flip', 'air', 'slim', 'xl', 'turbo', 'prime', 'classic'],
];
/** One letter from a variant, but everyday words: "iPhone 13 gold", "S23 SIM 1". */
const NOT_VARIANTS = new Set([
  ...['gold', 'old', 'sold', 'hold', 'food', 'clip', 'slip', 'sim', 'mint'],
  ...['min', 'mine', 'late', 'like', 'life', 'line', 'list', 'site', 'lte'],
  ...['new', 'net', 'fair', 'pair', 'ain', 'mac', 'map', 'mar', 'may', 'man'],
  ...['mix', 'mat', 'pre', 'prod', 'plug', 'plum', 'price', 'pr'],
]);
/** The same words in Arabic, where one was misread: "التر" for "الترا". */
const ARABIC_VARIANTS = [
  'ماكس',
  'بلاس',
  'ميني',
  'الترا',
  'لايت',
  'فولد',
  'فليب',
];
const LOOK_ALIKES: Record<string, string> = {
  '0': 'o',
  '1': 'l',
  '|': 'l',
  '5': 's',
  '8': 'b',
};

/** Whether a and b differ by one letter at most: changed, missing or extra. */
function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [restA, restB] = [a.slice(i), b.slice(i)];
  return (
    restA === restB ||
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1)
  );
}

/** Whether what follows a model on its line makes it another model, misread or not ("S22 Utra"). */
function isVariant(rest: string): boolean {
  const arabic = /^[\p{Zs}\t\-_()]*([\u0621-\u064a]{3,})/u.exec(rest)?.[1];
  if (arabic) return ARABIC_VARIANTS.some(v => nearly(arabic, v));
  const word = /^[\p{Zs}\t\-_()]*([a-z0-9|+]+(?:\/[a-z]+)?)/u.exec(rest)?.[1];
  if (!word || word.includes('/')) return false;
  if (word.startsWith('+')) return true;
  // "Pre" alone is a word ("pre-owned"); with a "Max" after it, it was "Pro".
  const next = /^[\p{Zs}\t\-_()]*pre[\p{Zs}\t]+([a-z]+)/u.exec(rest)?.[1];
  if (next && nearly(next, 'max')) return true;
  if (NOT_VARIANTS.has(word) || /^\d+$/.test(word)) return false;
  const letters = word.replace(/[01|58]/g, c => LOOK_ALIKES[c]!);
  // "ProMax" and "Pro+" too.
  return VARIANTS.some(
    v =>
      letters === v ||
      (v.length > 2 && (letters.startsWith(v) || nearly(letters, v))),
  );
}

/**
 * The name goes on lower down: "IPHONE 15 PRO", then "MAX, 512GB" (a label from the next column
 * may come between). A line of its own, or up to a comma or a number: "Max brightness" isn't one.
 */
const GOES_ON =
  /^[\p{Zs}\t]*(?:pro|max|plus|ultra|mini|lite|fe|edge|fold|flip)(?:[\p{Zs}\t]*(?:[,/]|\d|$)|[\p{Zs}\t]+(?:pro|max|plus|ultra)\b)/u;
const goesOnBelow = (after: string): boolean => {
  const [rest, ...below] = after.split('\n', 3);
  return !rest!.trim() && below.some(line => GOES_ON.test(line));
};

// ── The names of a model ────────────────────────────────────────────────────

/** Between two words of a name: spaces, dashes, brackets or nothing, never a new line. */
const GAP = '[\\p{Zs}\\t\\-_()]*';

/** Say nothing on their own: "Note 50", "Pad 9", "Open". Such a name needs its brand. */
const GENERIC = new Set([
  ...VARIANTS,
  ...['note', 'hot', 'zero', 'smart', 'phone', 'open', 'pad', 'tab', 'watch'],
  ...['band', 'fit', 'balance', 'active', 'charge', 'series', 'hero', 'ace'],
  ...['switch', 'play', 'black', 'digital', 'gaming', 'thin', 'modern', 'mark'],
  ...['chromebook', 'precision', 'creator', 'studio', 'stream'],
]);

type Name = {
  /** Letters and numbers apart: "S23 Ultra" is s, 23, ultra. */
  pieces: string[];
  /** Says too little on its own ("A3", "S23", "Omen"): its brand must be on the page. */
  bare: boolean;
};
type Shape = {
  names: Name[];
  /** "14" for a MacBook Pro 14": on the page as 14-inch, 14.2" or 14 بوصة. */
  size?: string;
  /** Each must be on the page: the chip, the generation or the year. */
  needs: { pattern: RegExp; afterName?: string }[];
  /** A Mac writes its size and chip on lines of their own; everyone else beside the name. */
  anywhere: boolean;
};

const ORDINALS =
  'الاول الثاني الثالث الرابع الخامس السادس السابع الثامن التاسع العاشر'.split(
    ' ',
  );
const generation = (n: number) =>
  `(?<!\\d)${n}(?:st|nd|rd|th)[\\s-]*gen|الجيل ${ORDINALS[n - 1] ?? n}`;
/** Apple's own names for these say the generation, not what our list says. */
const APPLE_GENERATIONS: Record<string, number> = {
  'iphone se (2022)': 3,
  'iphone se (2020)': 2,
  'ipad pro 12.9" (m2)': 6,
  'ipad pro 11" (m2)': 4,
};

const piecesOf = (name: string) =>
  name.match(/\p{L}+|\d+(?:\.\d+)?|\+/gu) ?? [];

/** Its own words are enough to know it by: "Galaxy A3", "Pavilion", "XPS 13", but not "Omen". */
const saysEnough = (pieces: string[]) => {
  const words = pieces.filter(p => /^\p{L}{3,}$/u.test(p) && !GENERIC.has(p));
  return words.length > 0 && (pieces.length > 1 || words[0]!.length > 5);
};

const shapes = new Map<string, Shape>();
function shapeOf(model: string): Shape {
  const known = shapes.get(model);
  if (known) return known;

  const full = plainNames(model).replace(/\s+/g, ' ').trim();
  const needs: Shape['needs'] = [];
  let size: string | undefined;
  const name = full
    .replace(/(\d+(?:\.\d+)?)"/, (_, inches: string) => {
      size = inches;
      return ' ';
    })
    .replace(/\(([^)]*)\)/g, (_, inside: string) => {
      const n = Number(/^(\d+)\w* gen$/.exec(inside)?.[1] ?? 0);
      const need =
        n > 0 || /^(?:m\d|a\d\d(?: pro)?|intel|20\d\d)$/.test(inside);
      if (!need) return ` ${inside} `;
      const alike = APPLE_GENERATIONS[full];
      needs.push({
        pattern: new RegExp(
          [
            n
              ? generation(n)
              : `(?<![a-z0-9])${inside.replace(' ', '\\s*')}(?![a-z0-9])`,
            ...(alike ? [generation(alike)] : []),
          ].join('|'),
          'u',
        ),
        // Shops write "iPad 10" and "iPad Air 5".
        ...(n && { afterName: String(n) }),
      });
      return ' ';
    });

  const pieces = piecesOf(name);
  const names: Name[] = [];
  const add = (list: string[], bare = !saysEnough(list)) =>
    list.length > 0 && names.push({ pieces: list, bare });
  add(pieces);
  const [first, ...rest] = pieces;
  // "Samsung S23", "Canon 6D", "Motorola G85", "Xiaomi Note 13": the family is often left out.
  if (rest.length && /^(?:galaxy|eos|moto)$/.test(first!)) add(rest, true);
  if (first === 'redmi' && rest[0] === 'note') add(rest, true);
  if (first === 'alpha') add(['a', ...rest], true);
  if (first === 'playstation') add(['ps', ...rest], false);
  if (first === 'hp') add(['hp', 'laptop', ...rest], false);

  const anywhere = /^(?:macbook|imac|mac)$/.test(first!);
  const shape = { names, size, needs, anywhere };
  shapes.set(model, shape);
  return shape;
}

// ── Patterns ────────────────────────────────────────────────────────────────

/** Words people write in two. */
const IN_TWO: Record<string, string> = {
  iphone: 'i phone',
  ipad: 'i pad',
  imac: 'i mac',
  macbook: 'mac book',
  oneplus: 'one plus',
  playstation: 'play station',
  thinkpad: 'think pad',
  ideapad: 'idea pad',
  matebook: 'mate book',
  matepad: 'mate pad',
  airpods: 'air pods',
};

/** What a camera or a reader confuses. */
const SAME = ['0o', '1il|', '2z', '5s', '6g', '8b'];
const lookAlike = (char: string) => {
  const set = SAME.find(s => s.includes(char));
  return set ? `[${set}]` : escape(char);
};

function strictPiece(piece: string): string {
  if (piece === '+' || piece === 'plus') return '(\\+|plus)';
  const two = IN_TWO[piece]?.replace(' ', '[\\p{Zs}\\-]?');
  return `(${two ?? escape(piece)})`;
}

/** The same with look-alikes, and one letter wrong, missing or extra in a word of four or more. */
function loosePiece(piece: string): string {
  if (piece === '+' || piece === 'plus') return strictPiece(piece);
  const chars = [...piece].map(lookAlike);
  const ways = [chars.join('')];
  if (/^\p{L}{4,}$/u.test(piece))
    // Never the first letter: "Flip" isn't "Clip".
    for (let i = 1; i < chars.length; i++) {
      const [before, after] = [
        chars.slice(0, i).join(''),
        chars.slice(i + 1).join(''),
      ];
      ways.push(
        `${before}[^\\s+]${after}`,
        before + after,
        `${before}[^\\s+]${chars[i]}${after}`,
      );
    }
  if (IN_TWO[piece]) ways.push(strictPiece(piece).slice(1, -1));
  // The word on every iPhone's page, in grey on white: "iPhe", "iPhoe".
  if (piece === 'iphone') ways.push('iph[^\\s\\d]{1,3}');
  return `(${ways.join('|')})`;
}

/**
 * Too little is left to go by when a short name is misread: "W11" isn't "Wii", and the Wi-Fi
 * called "clixs" isn't a "Clip 5". It takes a longer word, or the maker's own ("iPad").
 */
const mayBeMisread = ({ pieces, bare }: Name, own: string[]) =>
  !bare &&
  (pieces.length > 1
    ? pieces.some(p => /^\p{L}{5,}$/u.test(p) || own.includes(p))
    : pieces[0]!.length > 7);

const patterns = new Map<string, RegExp>();
function patternOf({ pieces }: Name, loose: boolean): RegExp {
  const key = `${loose ? '~' : ''}${pieces.join(' ')}`;
  let pattern = patterns.get(key);
  if (!pattern) {
    const words = pieces.map(loose ? loosePiece : strictPiece);
    // "Phone 14 Pro Max", "Pad Air": the thin i is the first to go; on a worn receipt "HOE" is
    // left. Too little for "Phone 8".
    const thin = pieces[0] === 'iphone' ? 3 : pieces[0] === 'ipad' ? 2 : 99;
    if (loose && pieces.length >= thin)
      words[0] = `(${words[0]!.slice(1, -1)}|${
        pieces[0] === 'iphone' ? '(?=[a-z]{3})i?p?h?o?n?e' : 'pad'
      })`;
    // Whole words: no letter or digit before or after, and "S/N" isn't the S of "Xbox One S".
    // Only a long family name may run into its code: "EXPERTBOOKB9400".
    // "iPhone15,5" is Apple's inside name for the iPhone 15 Plus.
    const end = '(?![a-z0-9+]|\\/[a-z]|,\\d)';
    const code = /^\p{L}{7,}$/u.test(pieces[pieces.length - 1]!)
      ? `(?:${end}|(?=[a-z]{1,2}\\d{3}))`
      : end;
    pattern = new RegExp(`(?<![a-z0-9])${words.join(GAP)}${code}`, 'gu');
    patterns.set(key, pattern);
  }
  return pattern;
}

// ── Looking for models ──────────────────────────────────────────────────────

export type ChosenDevice = {
  brand: string;
  model?: string;
  /** Every model of this brand for the chosen type (GET /categories/filters). */
  knownModels: string[];
};

/** Lower case, without spaces or dashes, to compare models. */
export const compact = (text: string) =>
  text.toLowerCase().replace(/[\s\-_]+/g, '');

type Found = {
  model: string;
  start: number;
  end: number;
  /** Read exactly, not guessed around a misread letter. */
  strict: boolean;
  /** Its brand is in the name itself or right before it. */
  branded: boolean;
};

/** "e.g. iPhone 16 Pro" is an example, not the device. */
const EXAMPLE = /(?:e\.?g\.?|example|مثل|مثلا|مثال)[\s:]*$/;

/** The device's own page says what it is: "Model name   Y29", also with the name on the next line. */
const OWN_LABEL =
  /(?:(?:device|model|product|phone|tablet) name|model|product|device|اسم (?:الجهاز|الطراز|المنتج|الهاتف)|الطراز|الموديل)[\s:]*$/;
/** Windows puts the laptop's model beside this button, with no label. */
const RENAME = /rename this pc|تسميه هذا الكمبيوتر/;

/** Words that may stand between a brand and a bare model: "Model: S23", "Oppo phone A3". */
const LABELS = new Set(
  'model name device phone mobile smartphone type product brand item new used tablet laptop camera console series galaxy eos'.split(
    ' ',
  ),
);

const sizePattern = (size: string) => `${escape(size)}(?:\\.\\d)?`;
/** 14-inch, 14.2", 14 in, 14 بوصة, 14 انش. */
const INCHES = '\\s*-?\\s*(?:"|inch|in(?![a-z])|انش|بوصه)';

/** The size, the chip and the rest beside the name (for a Mac: anywhere on the page). */
function hasTheRest(plain: string, end: number, shape: Shape): boolean {
  const newline = plain.indexOf('\n', end);
  const after = plain.slice(end, newline < 0 ? undefined : newline);
  const { size, needs, anywhere } = shape;
  const where = anywhere ? plain : after;
  // "16-inch" settles it; a lone "14" may be from the calendar behind the window.
  const inInches = new RegExp(`(?<![\\d.])\\d\\d(?:\\.\\d)?${INCHES}`, 'u');
  if (
    size &&
    !new RegExp(`(?<![\\d.])${sizePattern(size)}${INCHES}`, 'u').test(where) &&
    (inInches.test(where) ||
      // "MacBook Pro 16 M4 48GB"
      !new RegExp(
        `^.{0,25}?(?<![\\d.])${sizePattern(
          size,
        )}(?![\\d.%]|\\s*(?:gb|tb|جيجا))`,
        'u',
      ).test(after))
  )
    return false;
  return needs.every(
    ({ pattern, afterName }) =>
      pattern.test(where) ||
      (!!afterName &&
        new RegExp(`^${GAP}${afterName}(?![\\d.a-z%])`, 'u').test(after)),
  );
}

function find(
  plain: string,
  model: string,
  brand: string,
  loose: boolean,
  words: Set<string>,
  /** The brand is somewhere on the page. */
  brandSeen: boolean,
  /** The page is the device's own and names no other maker: its label is as good as a brand. */
  ownScreen: boolean,
): Found[] {
  const shape = shapeOf(model);
  const own = spellingsOf(brand);
  const found: Found[] = [];
  for (const name of shape.names) {
    const needsBrand = name.bare || (loose && !mayBeMisread(name, own));
    for (const match of plain.matchAll(patternOf(name, loose))) {
      const start = match.index;
      const end = start + match[0].length;
      // A real word isn't a misread one: "Reno 14" isn't "Nova 14".
      if (
        loose &&
        name.pieces.some(
          (piece, i) =>
            piece.length > 3 &&
            match[i + 1] !== piece &&
            words.has(match[i + 1]!),
        )
      )
        continue;
      const line = plain.slice(plain.lastIndexOf('\n', start - 1) + 1, start);
      const before = /([a-z0-9&]+)[\p{Zs}\t\-_(]*$/u.exec(line)?.[1] ?? '';
      // "Huaw&i P60 Pro", "Techo Spark 30"
      const ownBefore = own.some(
        o => o === before || (o.length > 4 && nearly(o, before)),
      );
      if (!ownBefore && MAKERS.includes(before)) continue;
      if (needsBrand && !ownBefore) {
        if (loose) continue;
        const itsOwn =
          ownScreen &&
          (OWN_LABEL.test(plain.slice(0, start)) ||
            (!line.trim() && RENAME.test(lineAt(plain, end))));
        if (!brandSeen && !itsOwn) continue;
        if (/[a-z]/.test(before) && !LABELS.has(before)) continue;
      }
      if (EXAMPLE.test(line)) continue;
      if (isVariant(lineAt(plain, end)) || goesOnBelow(plain.slice(end)))
        continue;
      if (!hasTheRest(plain, end, shape)) continue;
      const branded = ownBefore || name.pieces.some(p => own.includes(p));
      found.push({ model, start, end, strict: !loose, branded });
    }
  }
  return found;
}

/** The rest of the line from here. */
const lineAt = (plain: string, from: number) =>
  plain.slice(from).split('\n')[0]!;

/** "AppleiPhone XR", "HONORX8b": puts back the space after a brand. */
function apart(plain: string, brands: string[]): string {
  const longest = [...brands].sort((a, b) => b.length - a.length);
  return plain.replace(/(?<![a-z0-9])[a-z][a-z0-9]*/g, word => {
    if (brands.includes(word)) return word;
    const brand = longest.find(b => word.startsWith(b));
    return brand ? `${brand} ${word.slice(brand.length)}` : word;
  });
}

/** The letter right after the model's number somewhere on the page: "17e", "13C". */
function lettered(plain: string, model: string): string | undefined {
  const pieces = shapeOf(model).names[0]!.pieces;
  if (pieces.length < 2 || !/^\d+$/.test(pieces[pieces.length - 1]!)) return;
  const name = pieces.map(strictPiece).join(GAP);
  return new RegExp(`(?<![a-z0-9])${name}([a-z])(?![a-z0-9])`, 'u')
    .exec(plain)
    ?.pop();
}

/** `longer` is `model` with more words after it ("Xbox One S" for "Xbox One"). */
const addsWordsTo = (longer: string, model: string) => {
  const [l, m] = [piecesOf(plainNames(longer)), piecesOf(plainNames(model))];
  return l.length > m.length && m.every((word, i) => l[i] === word);
};

/**
 * The model written on the paper. A model counts only as whole words on one line, however the
 * paper spaces, spells or misreads them. Where one known model sits inside a longer one
 * ("Xbox One" in "Xbox One S"), only the longer counts. The chosen device's own model is the
 * answer when it is on the paper by itself and no other known model is; a longer model that
 * only adds words to it doesn't count against it. Another model on the paper too is the answer
 * instead, so the report is refused. With no chosen model on the paper: the longest found.
 * `ownScreen`: a screenshot of the device's own settings, not something a person wrote.
 */
export function modelNamed(
  text: string,
  device: ChosenDevice,
  ownScreen = false,
): Pick<Found, 'model' | 'branded'> | undefined {
  const { brand, model: chosen, knownModels } = device;
  const plain = apart(plainNames(text), spellingsOf(brand));
  const brandSeen = brandOnPaper(plain, brand);
  const alone =
    ownScreen &&
    (plain.match(OTHERS) ?? []).every(o => spellingsOf(brand).includes(o));
  const candidates = [
    ...new Set([...knownModels, ...(chosen ? [chosen] : [])]),
  ];
  const words = new Set([
    ...VARIANTS,
    ...MAKERS,
    ...candidates.flatMap(m => shapeOf(m).names.flatMap(n => n.pieces)),
  ]);
  const found = [false, true].flatMap(loose =>
    candidates.flatMap(model =>
      find(plain, model, brand, loose, words, brandSeen, alone),
    ),
  );
  const standalone = found
    .filter(
      a =>
        !found.some(b => {
          if (b.start > a.start || b.end < a.end) return false;
          if (b.end - b.start > a.end - a.start) return true;
          // The same words: read as they are beats misread; two misreadings are no answer.
          return !a.strict && b.model !== a.model;
        }),
    )
    .sort((a, b) => compact(b.model).length - compact(a.model).length);
  const same = standalone.filter(
    m => chosen && compact(m.model) === compact(chosen),
  );
  if (!chosen || !same.length) return standalone[0];
  const other = standalone.find(
    m => !same.includes(m) && !addsWordsTo(m.model, chosen),
  );
  // "iPhone17e" on the box and "iPhone 17," in its small print: a model we don't list, not a 17.
  const letter = lettered(plain, chosen);
  if (!other && letter) return { model: chosen + letter, branded: true };
  return other ?? { model: chosen, branded: same.some(m => m.branded) };
}

export const modelOnPaper = (
  text: string,
  device: ChosenDevice,
  ownScreen = false,
) => modelNamed(text, device, ownScreen)?.model;
