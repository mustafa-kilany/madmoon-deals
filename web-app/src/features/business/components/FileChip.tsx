// A document as a chip (the prototype's): its name, its kind and size; a link that downloads it from the
// API, which checks who may read it. `children`: an extra control at the end (remove, a version).
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '~/components/icons/Icon';
import type { BusinessFile } from '../api';
import { formatSize } from '../format';
import { fileUrl } from '../hooks';

export function FileChip({ file, link = true, children }: { file: Pick<BusinessFile, 'id' | 'name' | 'kind' | 'sizeBytes'>; link?: boolean; children?: ReactNode }) {
  const { t } = useTranslation();
  const body = (
    <>
      <Icon name="ClipboardCheck" size={18} className="shrink-0 text-brand-primary-text" />
      <span dir="auto" className="min-w-0 truncate font-sans-bold text-sm text-brand-espresso">
        {file.name}
      </span>
      <span className="shrink-0 text-xs text-brand-warmgray">
        {t(`web.business.fileKind.${file.kind}`)} · <bdi>{formatSize(file.sizeBytes)}</bdi>
      </span>
    </>
  );
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-xl border border-brand-border bg-brand-lightgray">
      {link ? (
        <a
          href={fileUrl(file.id)}
          download={file.name}
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-3 hover:bg-brand-muted"
          aria-label={t('web.business.download', { name: file.name })}
        >
          {body}
        </a>
      ) : (
        <span className="flex min-h-11 min-w-0 items-center gap-2 px-3">{body}</span>
      )}
      {children}
    </span>
  );
}
