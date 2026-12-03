import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, kinds, label, priorities, statuses } from '../api';
import type { Issue, Kind, Project } from '../api';
import { Dialog, ErrorBox, Field, typeIcon } from './ui';
export function IssueForm({ projects, projectId, onClose, onSaved }: {
    projects: Project[];
    projectId: string;
    onClose: () => void;
    onSaved: (id: string) => Promise<void>;
}) {
    const [kind, setKind] = useState<Kind>('bug'), [error, setError] = useState(''), [busy, setBusy] = useState(false);
    async function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setBusy(true);
        setError('');
        const data = Object.fromEntries(new FormData(e.currentTarget));
        try {
            const result = await api<Issue>('/issues', 'POST', { ...data, type: kind, labels: String(data.labels || '').split(',').map(x => x.trim()).filter(Boolean) });
            await onSaved(result.id);
            onClose();
        }
        catch (e) {
            setError((e as Error).message);
        }
        finally {
            setBusy(false);
        }
    }
    return <Dialog title="New issue" onClose={onClose} wide>
    <form onSubmit={submit} className="form-content">
      <ErrorBox error={error}/>
      <div className="type-picker">
        {kinds.map(k => <button type="button" className={kind === k ? 'selected' : ''} key={k} onClick={() => setKind(k)}>
          {typeIcon(k)}
          {label(k)}
        </button>)}
      </div>
      <Field title="Title">
        <input name="title" required maxLength={200} autoFocus placeholder={kind === 'bug' ? 'What’s going wrong?' : 'What would you like to work on?'}/>
      </Field>
      <Field title="Description">
        <textarea name="description" maxLength={30000} rows={3} placeholder="Context, impact, and any useful details…"/>
      </Field>
      <div className="form-grid">
        <Field title="Project">
          <select name="project_id" defaultValue={projectId || projects[0]?.id} required>
            {projects.filter(p => !p.archived).map(p => <option key={p.id} value={p.id}>
              {p.name}
            </option>)}
          </select>
        </Field>
        <Field title="Status">
          <select name="status" defaultValue="inbox">
            {statuses.filter(s => s !== 'done').map(s => <option key={s}>
              {s}
            </option>)}
          </select>
        </Field>
        <Field title="Priority">
          <select name="priority" defaultValue="medium">
            {priorities.map(p => <option key={p} value={p}>
              {label(p)}
            </option>)}
          </select>
        </Field>
        <Field title="Severity">
          <select name="severity" defaultValue="none">
            {['none', 'critical', 'major', 'minor', 'cosmetic'].map(p => <option key={p} value={p}>
              {label(p)}
            </option>)}
          </select>
        </Field>
      </div>
      {kind === 'bug' && <><Field title="Steps to reproduce">
        <textarea name="steps" rows={3} maxLength={20000} placeholder={'1. Open…\n2. Click…\n3. Observe…'}/>
      </Field><div className="form-grid">
        <Field title="Expected result">
          <textarea name="expected" maxLength={10000} rows={2}/>
        </Field>
        <Field title="Actual result">
          <textarea name="actual" maxLength={10000} rows={2}/>
        </Field>
      </div><Field title="Environment / version">
        <input name="environment" maxLength={2000} placeholder="Browser, OS, deployment, app version…"/>
      </Field></>}
      <Field title="Labels (comma separated)">
        <input name="labels" placeholder="frontend, regression"/>
      </Field>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onClose}>Cancel</button>
        <button className="button primary" disabled={busy}>
          {busy ? 'Creating…' : 'Create issue'}
        </button>
      </div>
    </form>
  </Dialog>;
}
