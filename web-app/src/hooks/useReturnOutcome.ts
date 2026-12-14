// Back from an outside page (the bank's card check, Sanad: W1.5), the API sends the person to a fixed page
// with the outcome in the address (`?payment=paid`, `?sanad=verified`). The page reads it once, shows it,
// and takes it out of the address straight away, so a reload or a shared link doesn't show it again.
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

/** One of `outcomes`, `fallback` for any other value, undefined when the address has none. */
export function useReturnOutcome<T extends string, F extends T>(param: string, outcomes: readonly T[], fallback: F): T | undefined {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [outcome] = useState<T | undefined>(() => {
    const value = params.get(param);
    if (value === null) return undefined;
    return outcomes.includes(value as T) ? (value as T) : fallback;
  });
  useEffect(() => {
    if (!params.has(param)) return;
    const rest = new URLSearchParams(params);
    rest.delete(param);
    const search = rest.toString();
    void navigate({ search: search ? `?${search}` : '' }, { replace: true, preventScrollReset: true });
  }, [param, params, navigate]);
  return outcome;
}
