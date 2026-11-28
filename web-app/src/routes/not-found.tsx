import { data } from 'react-router';

// Any address no page matches: a real 404, shown by the ErrorBoundary in root.tsx.
export const loader = () => {
  throw data(null, { status: 404 });
};

export default function NotFound() {
  return null;
}
