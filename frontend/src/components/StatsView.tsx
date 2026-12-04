import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, label } from '../api';
import type { Project } from '../api';
import { ErrorBox } from './ui';

type Summary = { count: number; median: number; p90: number; min: number; max: number } | null;
type Stats = {
    generated_at: string;
    totals: Record<string, number>;
    by_status: Record<string, number>; by_type: Record<string, number>; by_priority: Record<string, number>;
    cycle_time_hours: Summary; work_time_hours: Summary; triage_time_hours: Summary;
    time_in_status_hours: Record<string, Summary>;
    quality: { verified_pct: number | null; with_evidence_files_pct: number | null; reopen_rate_pct: number | null; bugs_fixed: number; regressions: number };
    open_bug_age_days: Summary;
    weekly: { week: string; created: number; done: number }[];
    by_project: { project: string; created: number; done: number; open: number }[];
    milestones: { name: string; due_date: string | null; total: number; done: number; on_time: boolean | null }[];
    milestones_on_time_pct: number | null;
};

export function duration(hours?: number | null) {
    if (hours == null) return '—';
    if (hours < 1) return `${Math.round(hours * 60)} min`;
    if (hours < 48) return `${hours.toFixed(1)} h`;
    return `${(hours / 24).toFixed(1)} d`;
}
const pct = (v: number | null) => v == null ? '—' : `${v}%`;

function Bars({ data }: { data: Record<string, number> }) {
    const max = Math.max(1, ...Object.values(data));
    const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
    return <div className="bars">{entries.length ? entries.map(([k, v]) => <div key={k} className="bar-row">
        <span>{label(k)}</span><div><i style={{ width: `${(100 * v) / max}%` }}/></div><b>{v}</b>
    </div>) : <p className="muted">No data yet</p>}</div>;
}

export function StatsView({ projects }: { projects: Project[] }) {
    const [project, setProject] = useState(''), [days, setDays] = useState('90'), [data, setData] = useState<Stats | null>(null), [error, setError] = useState('');
    const query = new URLSearchParams({ ...(project ? { project_id: project } : {}), ...(days ? { days } : {}) }).toString();
    useEffect(() => { api<Stats>('/stats?' + query).then(setData).catch(e => setError(e.message)); }, [query]);
    if (!data) return error ? <ErrorBox error={error}/> : <p className="muted">Loading stats…</p>;
    const t = data.totals, q = data.quality, weeks = data.weekly.slice(-12);
    const peak = Math.max(1, ...weeks.flatMap(w => [w.created, w.done]));
    const tiles: [string, string, string][] = [
        ['Issues closed', String(t.done), `${t.created} created · ${t.open} open now`],
        ['Median cycle time', duration(data.cycle_time_hours?.median), `p90 ${duration(data.cycle_time_hours?.p90)} · report → verified fix`],
        ['Median work time', duration(data.work_time_hours?.median), 'started → done'],
        ['Median triage time', duration(data.triage_time_hours?.median), 'inbox → decision'],
        ['Verified closures', pct(q.verified_pct), `${pct(q.with_evidence_files_pct)} with evidence files`],
        ['Reopen rate', pct(q.reopen_rate_pct), `${q.bugs_fixed} bugs fixed · ${q.regressions} reopened`],
        ['Open bug age', duration(data.open_bug_age_days ? data.open_bug_age_days.median * 24 : null), `oldest ${duration(data.open_bug_age_days ? data.open_bug_age_days.max * 24 : null)}`],
        ['Milestones on time', pct(data.milestones_on_time_pct), `${data.milestones.filter(m => m.on_time !== null).length} completed with a due date`],
    ];
    return <div className="stats-view">
        <ErrorBox error={error}/>
        <div className="filterbar">
            <select aria-label="Project" value={project} onChange={e => setProject(e.target.value)}>
                <option value="">All projects</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select aria-label="Period" value={days} onChange={e => setDays(e.target.value)}>
                <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option><option value="">All time</option>
            </select>
            <a className="button" href={'/api/stats/issues.csv?' + query}><Download size={15}/> Export CSV</a>
        </div>
        <section className="metric-grid">{tiles.map(([name, value, note]) => <div key={name} className="metric">
            <span>{name}</span><strong>{value}</strong><small>{note}</small></div>)}</section>
        <section className="panel"><h3>Weekly throughput</h3>
            <div className="weekly">{weeks.length ? weeks.map(w => <div key={w.week} title={`Week of ${w.week}: ${w.created} created, ${w.done} done`}>
                <div className="cols"><i className="created" style={{ height: `${(100 * w.created) / peak}%` }}/><i className="done" style={{ height: `${(100 * w.done) / peak}%` }}/></div>
                <small>{w.week.slice(5)}</small></div>) : <p className="muted">No activity in this period</p>}</div>
            <p className="legend"><i className="created"/> Created <i className="done"/> Done (verified)</p>
        </section>
        <div className="panel-grid">
            <section className="panel"><h3>Work by type</h3><Bars data={data.by_type}/></section>
            <section className="panel"><h3>Current status</h3><Bars data={data.by_status}/></section>
            <section className="panel"><h3>Priority mix</h3><Bars data={data.by_priority}/></section>
            <section className="panel"><h3>Median time in each stage</h3>
                <div className="bars">{Object.entries(data.time_in_status_hours).map(([k, s]) => <div key={k} className="bar-row plain"><span>{label(k)}</span><b>{duration(s?.median)}</b></div>)}</div></section>
        </div>
        <section className="panel"><h3>By project</h3>
            <table className="stats-table"><thead><tr><th>Project</th><th>Created</th><th>Done</th><th>Open</th></tr></thead>
                <tbody>{data.by_project.map(p => <tr key={p.project}><td>{p.project}</td><td>{p.created}</td><td>{p.done}</td><td>{p.open}</td></tr>)}</tbody></table>
        </section>
        <p className="muted small">Computed from recorded status history only — nothing estimated. Generated {new Date(data.generated_at).toLocaleString()}.</p>
    </div>;
}
