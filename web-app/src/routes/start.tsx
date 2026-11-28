import { redirect } from 'react-router';
import { defaultLang } from '~/i18n';

// The bare address (madmoondeals.com/) opens the Arabic site (PLAN.md W-D5).
export const loader = () => redirect(`/${defaultLang}`);
