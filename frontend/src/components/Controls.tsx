import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { CheckIcon, ChevronDownIcon } from '@heroicons/react/24/outline';
import { useEffect, useId, useRef } from 'react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { StateIllustration } from './Brand';

export function InputGroup({ leading, trailing, children }: { leading?: ReactNode; trailing?: ReactNode; children: ReactNode }) {
  return <div className={`input-group${trailing ? ' with-action' : ''}`}>
    {leading && <span className="input-addon" aria-hidden="true">{leading}</span>}{children}{trailing}
  </div>;
}

export function Field({ label, hint, leading, ...input }: InputHTMLAttributes<HTMLInputElement> & {
  label: string; hint?: string; leading?: ReactNode;
}) {
  const id = useId();
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <InputGroup leading={leading}><input {...input} id={id} aria-describedby={hint ? id + '-hint' : undefined} /></InputGroup>
    {hint && <small id={id + '-hint'}>{hint}</small>}
  </div>;
}

export function SelectField({ label, children, ...select }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const id = useId();
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <div className="select-shell">
      <select {...select} id={id}>{children}</select>
      <ChevronDownIcon aria-hidden="true" />
    </div>
  </div>;
}

export function SelectionBox({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return <CheckboxPrimitive.Root className="checkbox" checked={checked} onCheckedChange={onChange} aria-label={label} title={label}>
    <span className="checkbox-square" aria-hidden="true">
      <CheckboxPrimitive.Indicator><CheckIcon /></CheckboxPrimitive.Indicator>
    </span>
  </CheckboxPrimitive.Root>;
}

export function EmptyState({ title, children, art = 'catalog', action }: {
  title: string; children: ReactNode; art?: 'catalog' | 'reservations' | 'search'; action?: ReactNode;
}) {
  return <div className="empty-state">
    <StateIllustration kind={art} />
    <p className="empty-title">{title}</p>
    <p className="muted">{children}</p>
    {action}
  </div>;
}

export function Loading({ children, layout = 'rows' }: { children: ReactNode; layout?: 'shelf' | 'rows' }) {
  return <div className="loading-panel" role="status">
    <p><span className="loading-indicator" aria-hidden="true" />{children}</p>
    <div className={`skeleton-${layout}`} aria-hidden="true">
      {[0, 1, 2, 3].map(index => <span key={index} />)}
    </div>
  </div>;
}

export function RequestError({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="empty-state error-state">
    <StateIllustration kind="error" />
    <p className="empty-title">Could not load this view</p>
    <p className="muted" role="alert">{message}</p>
    {retry && <button className="button" type="button" onClick={retry}>Try again</button>}
  </div>;
}

export function Dialog({ title, description, children, onClose, pending = false, drawer = false }: {
  title: string; description?: string; children: ReactNode; onClose: () => void; pending?: boolean; drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const panel = ref.current;
    const opener = document.activeElement;
    panel?.showModal();
    return () => {
      panel?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return <dialog ref={ref} className={drawer ? 'dialog-panel drawer-panel' : 'dialog-panel'}
    aria-labelledby={id} aria-describedby={description ? id + '-description' : undefined}
    onCancel={event => { event.preventDefault(); if (!pending) onClose(); }}>
    <header className={drawer ? 'sr-only' : 'dialog-heading'}>
      <h2 id={id}>{title}</h2>
      {description && <p className="muted" id={id + '-description'}>{description}</p>}
    </header>
    {children}
  </dialog>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="notice" role="status">{children}</p>;
}
