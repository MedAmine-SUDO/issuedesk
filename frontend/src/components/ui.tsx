import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Bug, CheckCheck, Circle, CircleDashed, Lightbulb, ShieldCheck, Sparkles, Wrench, X } from 'lucide-react';
export const statusIcon = (status: string) => status === 'done' ? <CheckCheck size={16}/> : status === 'verification' ? <ShieldCheck size={16}/> : status === 'in_progress' ? <CircleDashed size={16}/> : status === 'cancelled' ? <X size={16}/> : <Circle size={16}/>;
export const typeIcon = (type: string, size = 16) => type === 'bug' ? <Bug size={size}/> : type === 'feature' ? <Lightbulb size={size}/> : type === 'maintenance' ? <Wrench size={size}/> : <Sparkles size={size}/>;
export const date = (value: string) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export function ErrorBox({ error }: {
    error: string;
}) { return error ? <div className="error" role="alert">
    {error}
  </div> : null; }
export function Field({ title, children, wide = false, need, id }: {
    title: string;
    children: ReactNode;
    wide?: boolean;
    need?: boolean;
    id?: string;
}) { return <label id={id} className={'field ' + (wide ? 'wide ' : '') + (need ? 'needs-check' : '')}>
    <span>
      {title}
    </span>
    {children}
  </label>; }
export function Dialog({ title, children, onClose, wide = false }: {
    title: string;
    children: ReactNode;
    onClose: () => void;
    wide?: boolean;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => { const el = ref.current; el?.showModal(); return () => el?.close(); }, []);
    return <dialog className={'dialog ' + (wide ? 'dialog-wide' : '')} ref={ref} onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="dialog-head">
      <h2>
        {title}
      </h2>
      <button className="icon-button" onClick={onClose} aria-label="Close dialog">
        <X size={20}/>
      </button>
    </div>
    {children}
  </dialog>;
}
