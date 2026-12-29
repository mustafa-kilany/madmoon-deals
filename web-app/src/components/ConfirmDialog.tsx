// The app's Alert.alert confirmations ("Withdraw this listing?"), as a Sheet: the question, a line, Cancel
// and the action (red when it deletes or can't be undone).
import { useTranslation } from 'react-i18next';
import { Button } from './ui/Button';
import { Sheet } from './ui/Sheet';

type ConfirmDialogProps = {
  open: boolean;
  question: string;
  body?: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
  /** While the change is being sent. */
  loading?: boolean;
};

export function ConfirmDialog({ open, question, body, confirmLabel, onConfirm, onCancel, destructive = false, loading = false }: ConfirmDialogProps) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onCancel} title={question}>
      {body && <p className="font-sans-medium text-sm text-brand-warmgray">{body}</p>}
      <div className="mt-5 flex gap-3">
        <Button className="flex-1" variant="secondary" label={t('common.cancel')} onClick={onCancel} disabled={loading} />
        <Button className="flex-1" variant={destructive ? 'danger' : 'primary'} label={confirmLabel} onClick={onConfirm} loading={loading} />
      </div>
    </Sheet>
  );
}
