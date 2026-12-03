import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Box, ChevronRight, ClipboardList, Inbox, Layers, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { ErrorBox, Field } from './ui';
export function Auth({ onAuth }: {
    onAuth: () => Promise<void>;
}) {
    const [setup, setSetup] = useState<boolean | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
    useEffect(() => {
        api<{
            needs_setup: boolean;
        }>('/auth/status').then(x => setSetup(x.needs_setup)).catch(e => setError(e.message));
    }, []);
    async function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setBusy(true);
        setError('');
        const data = Object.fromEntries(new FormData(e.currentTarget));
        try {
            await api(setup ? '/auth/setup' : '/auth/login', 'POST', setup ? { ...data, seed_backlog: true } : data);
            await onAuth();
        }
        catch (e) {
            setError((e as Error).message);
        }
        finally {
            setBusy(false);
        }
    }
    return <main className="auth-page">
    <section className="auth-story">
      <div className="brand">
        <span className="brand-icon">
          <Layers size={22}/>
        </span>
        IssueDesk
      </div>
      <div>
        <div className="eyebrow">YOUR ENGINEERING WORKSPACE</div>
        <h1>
          A clearer path
          <br />
          to the next fix.
        </h1>
        <p>Capture the details. Make room for the right work. Close the loop with a verified fix.</p>
        <div className="story-flow">
          <span>
            <Inbox size={18}/>
             Capture
          </span>
          <ChevronRight size={16}/>
          <span>
            <ClipboardList size={18}/>
             Work
          </span>
          <ChevronRight size={16}/>
          <span>
            <ShieldCheck size={18}/>
             Verify
          </span>
        </div>
      </div>
      <small>Private workspace · Local first · Built for daily use</small>
    </section>
    <section className="auth-form">
      <div className="auth-card">
        <span className="badge">
          <Box size={14}/>
           IssueDesk v0.1
        </span>
        <h2>
          {setup ? 'Make this workspace yours' : 'Welcome back'}
        </h2>
        <p>
          {setup ? 'Set up your local owner account. Your platform’s own backlog will be ready to use.' : 'Sign in to pick up where you left off.'}
        </p>
        <ErrorBox error={error}/>
        {setup !== null && <form onSubmit={submit}>
          {setup && <><Field title="Your name">
            <input name="name" autoComplete="name" required maxLength={80}/>
          </Field><Field title="Workspace name">
            <input name="workspace" defaultValue="My workspace" required maxLength={80}/>
          </Field></>}
          <Field title="Email">
            <input name="email" type="email" autoComplete="username" required/>
          </Field>
          <Field title="Password">
            <input name="password" type="password" autoComplete={setup ? 'new-password' : 'current-password'} minLength={12} maxLength={256} required placeholder={setup ? 'At least 12 characters' : undefined}/>
          </Field>
          <button className="button primary full" disabled={busy}>
            {busy ? 'Opening workspace…' : setup ? 'Create my workspace' : 'Sign in'}
          </button>
        </form>}
        <p className="auth-note">Data stays in this installation. No public signup or external analytics.</p>
      </div>
    </section>
  </main>;
}
