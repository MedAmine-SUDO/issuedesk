import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Check, MessageSquare, Paperclip, Plus } from 'lucide-react';
import { api, issuePayload, kinds, label, priorities, statuses } from '../api';
import type { Detail, Issue, Milestone } from '../api';
import { Dialog, ErrorBox, Field, date } from './ui';
import { TestChecklist } from './TestChecklist';
import { attention } from './attention';
export function IssueDetail({ id, onClose, onChanged, from = '' }: {
    id: string;
    from?: string;
    onClose: () => void;
    onChanged: () => Promise<void>;
}) {
    const baseline = useRef('');
    const [issue, setIssue] = useState<Detail | null>(null), [milestones, setMilestones] = useState<Milestone[]>([]), [error, setError] = useState(''), [busy, setBusy] = useState(false), [comment, setComment] = useState(''), [tab, setTab] = useState('comments');
    async function load() { const data = await api<Detail>(`/issues/${id}`); baseline.current = JSON.stringify(issuePayload(data)); setIssue(data); setMilestones(await api<Milestone[]>(`/projects/${data.project_id}/milestones`)); }
    useEffect(() => { load().catch(e => setError(e.message)); }, [id]);
    const dirty = !!issue && JSON.stringify(issuePayload(issue)) !== baseline.current;
    function close() {
        if ((dirty || comment.trim()) && !window.confirm('Discard unsaved edits or comment?'))
            return;
        onClose();
    }
    useEffect(() => {
        const warn = (e: BeforeUnloadEvent) => {
            if (dirty || comment.trim()) {
                e.preventDefault();
            }
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty, comment]);
    const needs = issue ? attention(issue, from, issue.attachments.length) : [];
    const flagged = new Set(needs.map(n => n.field));
    const fid = (f: string) => `need-${f}`;
    function jump(field: string) {
        const el = document.getElementById(fid(field));
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        (el?.querySelector('input,select,textarea,button') as HTMLElement | null)?.focus({ preventScroll: true });
    }
    function update(key: keyof Issue, value: unknown) { setIssue(prev => prev ? { ...prev, [key]: value } : prev); }
    async function save(e: FormEvent) {
        e.preventDefault();
        if (!issue)
            return;
        setBusy(true);
        setError('');
        try {
            await api(`/issues/${id}`, 'PUT', issuePayload(issue));
            await load();
            await onChanged();
        }
        catch (e) {
            setError((e as Error).message);
        }
        finally {
            setBusy(false);
        }
    }
    async function addComment(e: FormEvent) {
        e.preventDefault();
        if (dirty) {
            setError('Save your issue edits before posting a comment.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            await api(`/issues/${id}/comments`, 'POST', { body: comment });
            setComment('');
            await load();
        }
        catch (e) {
            setError((e as Error).message);
        }
        finally {
            setBusy(false);
        }
    }
    async function attach(file: File) {
        if (dirty) {
            setError('Save your issue edits before attaching evidence.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            const form = new FormData();
            form.set('file', file);
            await api(`/issues/${id}/attachments`, 'POST', form);
            await load();
        }
        catch (e) {
            setError((e as Error).message);
        }
        finally {
            setBusy(false);
        }
    }
    return <Dialog title={issue ? `${issue.key} · ${issue.project_name}` : 'Loading issue…'} onClose={close} wide>
    <div className="form-content">
      <ErrorBox error={error}/>
      {issue && <div className={'attention ' + (needs.length ? '' : 'clear')} role="status">
        {needs.length ? <><strong>Needs attention</strong>{needs.map((n, i) => <button type="button" key={i} onClick={() => jump(n.field)}>{n.label}</button>)}</> : <strong>✓ Nothing to check here</strong>}
      </div>}
      {issue && <><form onSubmit={save}>
        <Field title="Title">
          <input className="detail-title" value={issue.title} required maxLength={200} onChange={e => update('title', e.target.value)}/>
        </Field>
        <div className="form-grid three">
          <Field title="Status" id={fid('status')} need={flagged.has('status')}>
            <select value={issue.status} onChange={e => update('status', e.target.value)}>
              {statuses.map(s => <option key={s} value={s}>
                {label(s)}
              </option>)}
            </select>
          </Field>
          <Field title="Priority" id={fid('priority')} need={flagged.has('priority')}>
            <select value={issue.priority} onChange={e => update('priority', e.target.value)}>
              {priorities.map(s => <option key={s} value={s}>
                {label(s)}
              </option>)}
            </select>
          </Field>
          <Field title="Type" id={fid('type')} need={flagged.has('type')}>
            <select value={issue.type} onChange={e => update('type', e.target.value)}>
              {kinds.map(s => <option key={s} value={s}>
                {label(s)}
              </option>)}
            </select>
          </Field>
        </div>
        <Field title="Description" id={fid('description')} need={flagged.has('description')}>
          <textarea rows={3} value={issue.description} maxLength={30000} onChange={e => update('description', e.target.value)}/>
        </Field>
        {issue.type === 'bug' && <details className="reproduction" open={!!issue.steps || ['steps', 'expected', 'actual'].some(f => flagged.has(f))}>
          <summary>Reproduction details</summary>
          <Field title="Steps to reproduce" id={fid('steps')} need={flagged.has('steps')}>
            <textarea rows={3} value={issue.steps} maxLength={20000} onChange={e => update('steps', e.target.value)}/>
          </Field>
          <div className="form-grid">
            <Field title="Expected result" id={fid('expected')} need={flagged.has('expected')}>
              <textarea value={issue.expected} maxLength={10000} onChange={e => update('expected', e.target.value)}/>
            </Field>
            <Field title="Actual result" id={fid('actual')} need={flagged.has('actual')}>
              <textarea value={issue.actual} maxLength={10000} onChange={e => update('actual', e.target.value)}/>
            </Field>
          </div>
          <Field title="Environment / version">
            <input value={issue.environment} maxLength={2000} onChange={e => update('environment', e.target.value)}/>
          </Field>
        </details>}
        {(issue.type !== 'bug' || /^\[( |x|!)\] /m.test(issue.steps)) && <div id={fid('checklist')} className={flagged.has('checklist') ? 'needs-check' : ''}><TestChecklist value={issue.steps} onChange={v => update('steps', v)}/></div>}
        <div className="form-grid">
          <Field title="Labels (comma separated)">
            <input key={`${issue.id}-${issue.version}`} defaultValue={issue.labels.join(', ')} onChange={e => update('labels', e.target.value.split(',').map(x => x.trim()).filter(Boolean))}/>
          </Field>
          <Field title="Severity" id={fid('severity')} need={flagged.has('severity')}>
            <select value={issue.severity} onChange={e => update('severity', e.target.value)}>
              {['none', 'critical', 'major', 'minor', 'cosmetic'].map(s => <option key={s} value={s}>
                {label(s)}
              </option>)}
            </select>
          </Field>
          <Field title="Milestone" id={fid('milestone')} need={flagged.has('milestone')}>
            <select value={issue.milestone_id || ''} onChange={e => update('milestone_id', e.target.value || null)}>
              <option value="">No milestone</option>
              {milestones.map(m => <option key={m.id} value={m.id}>
                {m.name}
              </option>)}
            </select>
          </Field>
          <Field title="Verification evidence" id={fid('verification')} need={flagged.has('verification')}>
            <textarea value={issue.verification} maxLength={10000} rows={2} required={issue.status === 'done'} onChange={e => update('verification', e.target.value)} placeholder="What did you test? Required to mark done."/>
          </Field>
        </div>
        <div className="save-line">
          <small>{`Created ${date(issue.created_at)} · Revision ${issue.version}`}</small>
          <button className="button primary" disabled={busy}>
            <Check size={16}/>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form><section id={fid('evidence')} className={'attachment-section ' + (flagged.has('evidence') ? 'needs-check' : '')}>
        <h3>
          <Paperclip size={17}/>
           Evidence
          <span>
            {issue.attachments.length}
          </span>
        </h3>
        {issue.attachments.map(a => <a className="attachment" key={a.id} href={`/api/attachments/${a.id}`} download>
          <Paperclip size={14}/>
          {a.filename}
          <small>
            {`${Math.ceil(a.size / 1024)} KB`}
          </small>
        </a>)}
        <label className={'upload-button ' + (busy ? 'disabled' : '')}>
          <Plus size={15}/>
           Attach evidence
          <input type="file" disabled={busy} accept="image/png,image/jpeg,image/webp,application/pdf,text/plain" onChange={e => {
                if (e.target.files?.[0])
                    void attach(e.target.files[0]);
                e.target.value = '';
            }}/>
        </label>
        <small>PNG, JPEG, WebP, PDF or text · Up to 10 MB each. Save edits before attaching files or posting comments.</small>
      </section><div className="tabs">
        <button className={tab === 'comments' ? 'active' : ''} onClick={() => setTab('comments')}>
          <MessageSquare size={16}/>
          Comments (
          {issue.comments.length}
          )
        </button>
        <button className={tab === 'activity' ? 'active' : ''} onClick={() => setTab('activity')}>
          Activity (
          {issue.activity.length}
          )
        </button>
      </div><div className="timeline">
        {(tab === 'comments' ? issue.comments : issue.activity).map(entry => <article key={entry.id}>
          <div className="avatar small">
            {entry.author[0]}
          </div>
          <div>
            <strong>
              {entry.author}
            </strong>
            <time>
              {date(entry.created_at)}
            </time>
            <p>
              {entry.body || entry.detail}
            </p>
          </div>
        </article>)}
        {!(tab === 'comments' ? issue.comments : issue.activity).length && <p className="muted">
          {`No ${tab} yet.`}
        </p>}
      </div>{tab === 'comments' && <form onSubmit={addComment} className="comment-form">
        <label className="sr-only" htmlFor="comment">Add a comment</label>
        <textarea id="comment" value={comment} maxLength={10000} onChange={e => setComment(e.target.value)} placeholder="Add context, progress, or a link to the fix…" required/>
        <button className="button" disabled={busy || !comment.trim()}>Post comment</button>
      </form>}</>}
    </div>
  </Dialog>;
}
