import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../api';
import type { Project } from '../api';
import { Dialog, ErrorBox, Field } from './ui';
export function MilestoneForm({ projects, projectId, onClose, onSaved }: {
    projects: Project[];
    projectId: string;
    onClose: () => void;
    onSaved: () => Promise<void>;
}) {
    const [error, setError] = useState(''), [busy, setBusy] = useState(false);
    async function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setBusy(true);
        const data = Object.fromEntries(new FormData(e.currentTarget));
        const { project_id, ...rest } = data;
        try {
            await api(`/projects/${project_id}/milestones`, 'POST', { ...rest, due_date: rest.due_date || null });
            await onSaved();
            onClose();
        }
        catch (e) {
            setError((e as Error).message);
        }
        finally {
            setBusy(false);
        }
    }
    return <Dialog title="New milestone" onClose={onClose}>
    <form className="form-content" onSubmit={submit}>
      <ErrorBox error={error}/>
      <Field title="Project">
        <select name="project_id" defaultValue={projectId || projects[0]?.id}>
          {projects.filter(p => !p.archived).map(p => <option key={p.id} value={p.id}>
            {p.name}
          </option>)}
        </select>
      </Field>
      <Field title="Milestone name">
        <input name="name" required maxLength={100} placeholder="e.g. Private beta" autoFocus/>
      </Field>
      <Field title="Description">
        <textarea name="description" maxLength={4000}/>
      </Field>
      <Field title="Target date (optional)">
        <input name="due_date" type="date"/>
      </Field>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onClose}>Cancel</button>
        <button className="button primary" disabled={busy}>
          {busy ? 'Saving…' : 'Create milestone'}
        </button>
      </div>
    </form>
  </Dialog>;
}
