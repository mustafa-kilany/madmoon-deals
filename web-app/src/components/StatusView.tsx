// The app's frontend/src/components/StatusView.tsx: a whole area loading (the large spinner) or failed
// to load (the message and Try again).
import { useTranslation } from 'react-i18next';
import { Button } from './ui/Button';
import { Spinner } from './ui/Spinner';

type StatusViewProps = { status: 'loading' } | { status: 'error'; onRetry: () => void; message?: string };

export function StatusView(props: StatusViewProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
      {props.status === 'loading' ? (
        <Spinner size="large" label={t('web.loading')} />
      ) : (
        <>
          <p role="alert" className="text-center font-sans-bold text-sm text-brand-warmgray">
            {props.message ?? t('common.loadError')}
          </p>
          <Button label={t('common.retry')} onClick={props.onRetry} />
        </>
      )}
    </div>
  );
}
