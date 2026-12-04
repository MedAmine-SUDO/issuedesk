import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../api';
import type { Project } from '../api';
import { Dialog, ErrorBox, Field } from './ui';
const SWATCHES = ['#5271ff', '#7c3aed', '#e2557a', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#0ea5e9', '#64748b'];
export function ProjectForm({ project, onClose, onSaved }: {
    project?: Project;
    onClose: () => void;
    onSaved: () => Promise<void>;
}) {
    const [error, setError] = useState(''), [busy, setBusy] = useState(false);
    const [color, setColor] = useState(project?.color ?? '#5271ff');
    async function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setBusy(true);
        setError('');
        const data = Object.fromEntries(new FormData(e.currentTarget));
        try {
            await api(project ? `/projects/${project.id}` : '/projects', project ? 'PUT' : 'POST', project ? { ...data, archived: !!project.archived } : data);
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
    return <Dialog title={project ? 'Project settings' : 'Create a project'} onClose={onClose}>
    <form onSubmit={submit} className="form-content">
      <ErrorBox error={error}/>
      <Field title="Project name">
        <input name="name" required maxLength={100} defaultValue={project?.name} autoFocus placeholder="e.g. My application"/>
      </Field>
      {!project && <div className="form-grid">
        <Field title="Issue prefix">
          <input name="prefix" required pattern="[A-Z][A-Z0-9]{1,7}" maxLength={8} placeholder="APP" onInput={e => { e.currentTarget.value = e.currentTarget.value.toUpperCase(); }}/>
        </Field>
      </div>}
      <Field title="Project color">
        <div className="color-picker">
          {SWATCHES.map(c => <button key={c} type="button" className={'color-swatch' + (c === color.toLowerCase() ? ' selected' : '')} style={{ background: c }} aria-label={`Use color ${c}`} aria-pressed={c === color.toLowerCase()} onClick={() => setColor(c)}/>)}
          <input name="color" type="color" value={color} onChange={e => setColor(e.target.value)} aria-label="Custom color"/>
        </div>
      </Field>
      <Field title="Description">
        <textarea name="description" rows={3} maxLength={4000} defaultValue={project?.description} placeholder="What are you building?"/>
      </Field>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onClose}>Cancel</button>
        <button className="button primary" disabled={busy}>
          {busy ? 'Saving…' : project ? 'Save project' : 'Create project'}
        </button>
      </div>
    </form>
  </Dialog>;
}
