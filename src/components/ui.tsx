import { useEffect, useRef, type ReactNode } from 'react';
import { audio } from '../services/audio';
import { levelProgress } from '../services/levels';
import { formatNumber } from '../utils/format';

export function Button({ variant = 'plain', onClick, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'plain' | 'primary' | 'danger' | 'icon' }) {
  return (
    <button
      type="button"
      {...rest}
      className={`btn btn-${variant} ${rest.className ?? ''}`}
      onClick={(e) => {
        audio.play('click');
        onClick?.(e);
      }}
    />
  );
}

export const Panel = ({ title, aside, children, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`panel ${className}`}>
    <header className="panel-head">
      <h2>{title}</h2>
      {aside}
    </header>
    {children}
  </section>
);

export const StatTile = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div className="stat-tile">
    <span className="stat-label">{label}</span>
    <strong className="stat-value">{value}</strong>
    {note && <span className="stat-note">{note}</span>}
  </div>
);

export const Meter = ({ value, max, label }: { value: number; max: number; label: string }) => (
  <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)}>
    <span style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
  </div>
);

export function XpBar({ xp }: { xp: number }) {
  const { level, into, needed } = levelProgress(xp);
  return (
    <div className="xp">
      <Meter value={into} max={needed} label={`XP toward level ${level + 1}`} />
      <span className="xp-text">
        {formatNumber(into)} / {formatNumber(needed)} XP to level {level + 1}
      </span>
    </div>
  );
}

export const EmptyState = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="empty">
    <strong>{title}</strong>
    <p>{children}</p>
  </div>
);

/** Native <dialog>: focus trapping, Escape and background inertness come from the browser. */
export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel }: { title: string; children: ReactNode; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <h2 id="dialog-title">{title}</h2>
      <p>{children}</p>
      <div className="dialog-actions">
        <Button onClick={onCancel} autoFocus>Cancel</Button>
        <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}
