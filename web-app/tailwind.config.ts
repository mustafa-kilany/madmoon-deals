// The phone app's theme, read from the app's own files (PLAN.md W-D12), so a colour or font changed
// there changes here too. The class names are the app's: bg-brand-primary, text-brand-espresso,
// font-heading-black, font-sans-bold, … (frontend/tailwind.config.js makes the same ones).
import { colors } from '../frontend/src/theme/colors';
import { fontFamilies } from '../frontend/src/theme/typography';

const kebab = (s: string) => s.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);

export default {
  theme: {
    extend: {
      colors: {
        brand: Object.fromEntries(Object.entries(colors).map(([name, hex]) => [kebab(name), hex])),
      },
      fontFamily: Object.fromEntries(
        Object.entries(fontFamilies).map(([name, family]) => [kebab(name), [family, 'system-ui', 'sans-serif']]),
      ),
    },
  },
};
