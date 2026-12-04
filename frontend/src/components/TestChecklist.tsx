import { useState } from 'react';
import { formatLine, parseLine } from './checklist';
import type { Mark } from './checklist';

const next: Record<Mark, Mark> = { ' ': 'x', x: '!', '!': ' ' };
const look: Record<Mark, [string, string]> = { ' ': ['☐', 'Not tested'], x: ['✅', 'Works'], '!': ['❌', 'Failed'] };

export function TestChecklist({ value, onChange }: { value: string; onChange: (v: string) => void }) {
    const [draft, setDraft] = useState('');
    const lines = value ? value.split('\n') : [];
    const items = lines.map(parseLine).filter(Boolean) as NonNullable<ReturnType<typeof parseLine>>[];
    const count = (m: Mark) => items.filter(i => i.mark === m).length;
    const write = (next: string[]) => onChange(next.join('\n'));
    function set(index: number, mark: Mark, note: string) {
        const item = parseLine(lines[index])!;
        write(lines.map((l, i) => i === index ? formatLine(mark, item.text, note) : l));
    }
    function add() {
        const text = draft.trim().replace(/\s+—\s+/g, ' - ');
        if (!text) return;
        write([...lines, formatLine(' ', text, '')]);
        setDraft('');
    }
    return <section className="checklist">
        <div className="checklist-head">
            <strong>Test checklist</strong>
            {items.length > 0 && <span>✅ {count('x')} · ❌ {count('!')} · ☐ {count(' ')} of {items.length}</span>}
        </div>
        {items.length > 0 && <p className="checklist-help">Click the box: ☐ not tested → ✅ works → ❌ failed. Failed or not tested? Write why in the note.</p>}
        {lines.map((line, i) => {
            const item = parseLine(line);
            if (!item) return line.trim() && !line.startsWith('HOW TO TEST') ? <h4 key={i}>{line}</h4> : null;
            return <div key={i} className={'check-row mark-' + (item.mark === 'x' ? 'ok' : item.mark === '!' ? 'fail' : 'todo')}>
                <button type="button" aria-label={`${look[item.mark][1]}: ${item.text}`} title={look[item.mark][1]} onClick={() => set(i, next[item.mark], item.note)}>{look[item.mark][0]}</button>
                <span>{item.text}</span>
                <input value={item.note} placeholder={item.mark === '!' ? 'What happened?' : item.mark === ' ' ? 'Why not tested?' : 'Note (optional)'} onChange={e => set(i, item.mark, e.target.value)}/>
                <button type="button" className="remove" aria-label={`Remove check: ${item.text}`} title="Remove" onClick={() => write(lines.filter((_, j) => j !== i))}>×</button>
            </div>;
        })}
        <div className="check-add">
            <input value={draft} maxLength={500} placeholder="Add a check, then press Enter" onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}/>
            <button type="button" className="button" disabled={!draft.trim()} onClick={add}>Add</button>
        </div>
    </section>;
}
