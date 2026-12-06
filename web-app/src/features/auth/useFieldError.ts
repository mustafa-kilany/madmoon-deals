// The words under a field, like the app's frontend/src/features/auth/hooks/useFieldError.ts: the form's
// own check (a `validation.*` key) first; else, when the server's VALIDATION answer names this field
// ("password: Too small"), the app's message for VALIDATION goes under it (PATTERNS.md §7); a wrong code
// (INVALID_CODE) goes under the code and a taken email (EMAIL_TAKEN) under the email. Any other
// error is shown once, above the button (`apiErrorField` says which one went under a field).
import { useTranslation } from 'react-i18next';
import { ApiError, errorMessageKey } from '~/api/client';
import type { ValidationKey } from './validation';

/** Errors that are about one field by their code alone. */
const fieldOfCode: Partial<Record<ApiError['code'], string>> = { INVALID_CODE: 'code', EMAIL_TAKEN: 'email' };

/** The field an error is about: by its code, or a VALIDATION answer's ("email: Invalid email" → "email"). */
export function apiErrorField(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.code !== 'VALIDATION') return fieldOfCode[error.code];
  return /^([A-Za-z]+):/.exec(error.message)?.[1];
}

export function useFieldError(): (field: string, local?: ValidationKey, apiError?: unknown) => string | undefined {
  const { t } = useTranslation();
  return (field, local, apiError) => {
    if (local) return t(local);
    if (apiError && apiErrorField(apiError) === field) return t(errorMessageKey(apiError));
    return undefined;
  };
}
