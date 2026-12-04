import { useState } from 'react';

import { formatLine, parseLine } from './checklist';
import type { Mark } from './checklist';
const next: Record<Mark, Mark> = { ' ': 'x', x: '!', '!': ' ' };
const look: Record<Mark, [string, string]> = { ' ': ['☐', 'Not tested'], x: ['✅', 'Works'], '!': ['❌', 'Failed'] };

export function TestChecklist({ value, onChange }: { value: string; onChange: (v: string) => void }) {
    const [raw, setRaw] = useState(false);
    const lines = value.split('\n');
    const items = lines.map(parseLine).filter(Boolean) as NonNullable<ReturnType<typeof parseLine>>[];
    const count = (m: Mark) => items.filter(i => i.mark === m).length;
    function set(index: number, mark: Mark, note: string) {
        const item = parseLine(lines[index])!;
        onChange(lines.map((l, i) => i === index ? formatLine(mark, item.text, note) : l).join('\n'));
    }
    return <section className="checklist">
        <div className="checklist-head">
            <strong>Test checklist</strong>
            {items.length > 0 && <span>✅ {count('x')} · ❌ {count('!')} · ☐ {count(' ')} of {items.length}</span>}
            <button type="button" className="text-button" onClick={() => setRaw(!raw)}>{raw ? 'Show checklist' : 'Edit as text'}</button>
        </div>
        {raw || !items.length ? <textarea rows={8} value={value} maxLength={20000} placeholder={'SETUP\n[ ] First thing to check\n[ ] Second thing'} onChange={e => onChange(e.target.value)}/> :
            <>
                <p className="checklist-help">Click the box: ☐ not tested → ✅ works → ❌ failed. Failed or not tested? Write why in the note.</p>
                {lines.map((line, i) => {
                    const item = parseLine(line);
                    if (!item) return line.trim() && !line.startsWith('HOW TO TEST') ? <h4 key={i}>{line}</h4> : null;
                    const needsNote = item.mark !== 'x';
                    return <div key={i} className={'check-row mark-' + (item.mark === 'x' ? 'ok' : item.mark === '!' ? 'fail' : 'todo')}>
                        <button type="button" aria-label={`${look[item.mark][1]}: ${item.text}`} title={look[item.mark][1]} onClick={() => set(i, next[item.mark], item.note)}>{look[item.mark][0]}</button>
                        <span>{item.text}</span>
                        <input value={item.note} placeholder={item.mark === '!' ? 'What happened?' : needsNote ? 'Why not tested? (optional now)' : 'Note (optional)'} onChange={e => set(i, item.mark, e.target.value)}/>
                    </div>;
                })}
            </>}
    </section>;
}
