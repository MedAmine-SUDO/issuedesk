import { label } from '../api';
import { GUIDE } from './workflow';

export function FlowGuide({ current }: { current?: string }) {
    return <details className="flow-guide">
        <summary>How tickets move</summary>
        <ol>
            {GUIDE.map(([s, text]) => <li key={s} className={s === current ? 'here' : ''}><strong>{label(s)}</strong><span>{text}</span></li>)}
        </ol>
    </details>;
}
