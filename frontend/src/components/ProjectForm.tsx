import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../api';
import type { Project } from '../api';
import { Dialog, ErrorBox, Field } from './ui';
export function ProjectForm({ project, onClose, onSaved }: {
    project?: Project;
    onClose: () => void;
    onSaved: () => Promise<void>;
}) {
    const [error, setError] = useState(''), [busy, setBusy] = useState(false);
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
        <Field title="Project color">
          <input name="color" type="color" defaultValue="#5271ff"/>
        </Field>
      </div>}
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
