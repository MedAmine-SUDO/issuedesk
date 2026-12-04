import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

/** Dropdown with checkboxes. Value is a comma-separated list; empty means "all". */
export function MultiSelect({ name, all, value, options, onChange }: {
    name: string; all: string; value: string; options: [string, string][]; onChange: (v: string) => void;
}) {
    const [open, setOpen] = useState(false), ref = useRef<HTMLDivElement>(null);
    const picked = value ? value.split(',') : [];
    useEffect(() => {
        const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, []);
    const names = options.filter(([v]) => picked.includes(v)).map(([, l]) => l);
    const text = !names.length ? all : names.length <= 2 ? `${name}: ${names.join(', ')}` : `${name}: ${names.length} selected`;
    function toggle(v: string) { onChange((picked.includes(v) ? picked.filter(x => x !== v) : [...picked, v]).join(',')); }
    return <div className={'multi ' + (picked.length ? 'on' : '')} ref={ref}>
        <button type="button" aria-label={`Filter by ${name.toLowerCase()}`} aria-expanded={open} onClick={() => setOpen(!open)}>{text}<ChevronDown size={14}/></button>
        {open && <div className="multi-menu" role="group" aria-label={name}>
            {options.map(([v, l]) => <label key={v}><input type="checkbox" checked={picked.includes(v)} onChange={() => toggle(v)}/>{l}</label>)}
            {picked.length > 0 && <button type="button" className="text-button" onClick={() => onChange('')}>Show all</button>}
        </div>}
    </div>;
}
