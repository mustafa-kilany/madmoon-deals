// Documents for an RFP, a bid or a contract (PATTERNS.md §7): dropped on the box or chosen, checked for kind
// and size first (to help; the server checks the bytes), and each uploaded as soon as it's added, with its
// progress; a failed one says why and can be taken out. The parent gets the uploaded files (and whether
// any is still on its way) through `onChange`.
import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '~/api/client';
import { Icon } from '~/components/icons/Icon';
import { uploadBusinessFile, type BusinessFile, type FileKind } from '../api';
import { ACCEPT, MAX_FILE_BYTES, kindOfName } from '../format';
import { FileChip } from './FileChip';

type Item = { key: number; name: string; progress: number; file?: BusinessFile; error?: string };

type Props = {
  label: string;
  hint: string;
  kinds: FileKind[];
  max: number;
  /** Files already there (a bid being changed): kept unless taken out. */
  initial?: BusinessFile[];
  onChange: (files: BusinessFile[], busy: boolean) => void;
  error?: string;
};

let nextKey = 1;

export function FileUpload({ label, hint, kinds, max, initial = [], onChange, error }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>(() => initial.map(file => ({ key: nextKey++, name: file.name, progress: 1, file })));
  const [over, setOver] = useState(false);
  const report = useRef(onChange);
  useEffect(() => {
    report.current = onChange;
  });

  useEffect(() => {
    report.current(
      items.flatMap(i => (i.file ? [i.file] : [])),
      items.some(i => !i.file && !i.error),
    );
  }, [items]);

  const update = (key: number, change: Partial<Item>) => setItems(list => list.map(i => (i.key === key ? { ...i, ...change } : i)));

  const add = (files: File[]) => {
    const room = max - items.length;
    for (const [index, file] of files.entries()) {
      const key = nextKey++;
      const kind = kindOfName(file.name);
      const problem =
        index >= room
          ? t('web.business.upload.tooMany', { max })
          : !kind || !kinds.includes(kind)
            ? t('web.business.upload.wrongKind')
            : file.size > MAX_FILE_BYTES
              ? t('web.business.upload.tooBig')
              : undefined;
      setItems(list => [...list, { key, name: file.name, progress: 0, error: problem }]);
      if (problem) continue;
      uploadBusinessFile(file, sent => update(key, { progress: sent }))
        .then(uploaded => update(key, { file: uploaded, progress: 1 }))
        .catch((e: unknown) => update(key, { error: t(errorMessageKey(e)) }));
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    add([...event.dataTransfer.files]);
  };

  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="font-sans-bold text-sm text-brand-espresso">
        {label}
      </span>
      <div
        onDragOver={event => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center gap-1 rounded-2xl border-2 border-dashed p-6 text-center ${
          over ? 'border-brand-primary bg-brand-success-soft' : error ? 'border-brand-danger bg-brand-lightgray' : 'border-brand-border bg-brand-lightgray'
        }`}
      >
        <button
          type="button"
          onClick={() => input.current?.click()}
          aria-describedby={`${id}-hint`}
          className="min-h-11 rounded-xl px-3 font-sans-bold text-sm text-brand-espresso underline decoration-brand-primary underline-offset-4 hover:text-brand-primary-text"
        >
          {t('web.business.upload.choose')}
        </button>
        <span id={`${id}-hint`} className="text-xs text-brand-warmgray">
          {hint}
        </span>
        <input
          ref={input}
          type="file"
          multiple={max > 1}
          accept={kinds.map(k => ACCEPT[k]).join(',')}
          aria-labelledby={`${id}-label`}
          className="sr-only"
          tabIndex={-1}
          onChange={event => {
            add([...(event.target.files ?? [])]);
            event.target.value = '';
          }}
        />
      </div>
      {error && <p className="font-sans-bold text-xs text-brand-danger-text">{error}</p>}
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={label}>
          {items.map(item => (
            <li key={item.key} className="max-w-full">
              {item.file ? (
                <FileChip file={item.file} link={false}>
                  <RemoveButton name={item.name} onClick={() => setItems(list => list.filter(i => i.key !== item.key))} />
                </FileChip>
              ) : (
                <span
                  className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border px-3 text-sm ${
                    item.error ? 'border-brand-danger bg-brand-danger-soft text-brand-danger-text' : 'border-brand-border bg-brand-surface text-brand-espresso'
                  }`}
                >
                  <span dir="auto" className="min-w-0 truncate font-sans-bold">
                    {item.name}
                  </span>
                  {item.error ? (
                    <span className="text-xs">{item.error}</span>
                  ) : (
                    <span role="progressbar" aria-label={item.name} aria-valuenow={Math.round(item.progress * 100)} aria-valuemin={0} aria-valuemax={100} className="text-xs text-brand-warmgray">
                      <bdi>{Math.round(item.progress * 100)}%</bdi>
                    </span>
                  )}
                  {item.error && <RemoveButton name={item.name} onClick={() => setItems(list => list.filter(i => i.key !== item.key))} />}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RemoveButton({ name, onClick }: { name: string; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('web.business.upload.remove', { name })}
      className="flex size-11 shrink-0 items-center justify-center rounded-xl text-brand-warmgray hover:bg-brand-muted hover:text-brand-espresso"
    >
      <Icon name="X" size={16} />
    </button>
  );
}
