import { useEffect, useState } from 'react';
import { Archive, ChevronRight, CircleDashed, ClipboardList, Download, Flag, Folder, FolderPlus, Inbox, Layers, LayoutGrid, LogOut, Plus, Search, Settings2, ShieldCheck, Target, BarChart3 } from 'lucide-react';
import { api, filterIssues, kinds, label, priorities, setCsrf, statuses } from './api';
import type { Issue, Milestone, Project, User } from './api';
import { date, ErrorBox, statusIcon, typeIcon } from './components/ui';
import { Auth } from './components/Auth';
import { ProjectForm } from './components/ProjectForm';
import { IssueForm } from './components/IssueForm';
import { IssueDetail } from './components/IssueDetail';
import { MilestoneForm } from './components/MilestoneForm';
import { StatsView } from './components/StatsView';
export default function App() {
    const [user, setUser] = useState<User | null>(null), [loading, setLoading] = useState(true), [projects, setProjects] = useState<Project[]>([]), [issues, setIssues] = useState<Issue[]>([]), [milestones, setMilestones] = useState<Milestone[]>([]), [view, setView] = useState('overview'), [project, setProject] = useState(''), [query, setQuery] = useState(''), [type, setType] = useState(''), [priority, setPriority] = useState(''), [status, setStatus] = useState(''), [error, setError] = useState(''), [modal, setModal] = useState(''), [editingProject, setEditingProject] = useState<Project | undefined>(), [issueId, setIssueId] = useState(location.hash.startsWith('#issue/') ? location.hash.slice(7) : ''), [refreshing, setRefreshing] = useState(false);
    async function refresh() { const [p, i] = await Promise.all([api<Project[]>('/projects'), api<Issue[]>('/issues')]); setProjects(p); setIssues(i); const m = await Promise.all(p.map(p => api<Milestone[]>(`/projects/${p.id}/milestones`))); setMilestones(m.flat()); }
    async function authenticate() {
        try {
            const result = await api<User>('/auth/me');
            setCsrf(result.csrf);
            setUser(result);
            await refresh();
        }
        catch (e) {
            setError((e as Error).message);
        }
    }
    useEffect(() => { api<User>('/auth/me').then(async (result) => { setCsrf(result.csrf); setUser(result); await refresh(); }).catch(() => { }).finally(() => setLoading(false)); const hash = () => setIssueId(location.hash.startsWith('#issue/') ? location.hash.slice(7) : ''); window.addEventListener('hashchange', hash); return () => window.removeEventListener('hashchange', hash); }, []);
    useEffect(() => {
        function keyboard(e: KeyboardEvent) {
            const target = e.target as HTMLElement;
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey)
                return;
            if (e.key === 'c' && projects.some(p => !p.archived)) {
                e.preventDefault();
                setModal('issue');
            }
            if (e.key === '/') {
                e.preventDefault();
                document.getElementById('search')?.focus();
            }
        }
        window.addEventListener('keydown', keyboard);
        return () => window.removeEventListener('keydown', keyboard);
    }, [projects]);
    const openIssue = (id: string) => { location.hash = `issue/${id}`; };
    function navigate(next: string, id = '') { setView(next); setProject(id); setStatus(''); setQuery(''); setType(''); setPriority(''); }
    async function reload() {
        setRefreshing(true);
        setError('');
        try {
            await refresh();
        }
        catch (e) {
            setError((e as Error).message);
        }
        finally {
            setRefreshing(false);
        }
    }
    async function archive(p: Project) {
        setError('');
        try {
            await api(`/projects/${p.id}`, 'PUT', { name: p.name, description: p.description, archived: !p.archived });
            await refresh();
        }
        catch (e) {
            setError((e as Error).message);
        }
    }
    if (loading)
        return <div className="loading">Opening IssueDesk…</div>;
    if (!user)
        return <Auth onAuth={authenticate}/>;
    const activeProjects = projects.filter(p => !p.archived);
    const selectedProject = projects.find(p => p.id === project);
    const scoped = filterIssues(issues, query, project, type, priority, ['inbox', 'backlog', 'planned'].includes(view) ? view : status);
    const open = issues.filter(i => !['done', 'cancelled'].includes(i.status));
    const viewNames: Record<string, string> = { overview: 'Your work, in focus', issues: 'All issues', inbox: 'Inbox', backlog: 'Backlog', planned: 'Planned work', board: 'Project board', projects: 'Projects', milestones: 'Milestones', stats: 'Delivery stats' };
    const title = selectedProject?.name || viewNames[view];
    const descriptions: Record<string, string> = { overview: 'A little clarity before the next commit.', issues: 'Every bug, idea, and improvement in one place.', inbox: 'Capture first. Decide what matters next.', backlog: 'Accepted work, ready for a place in the plan.', planned: 'The work you’ve chosen to tackle next.', board: 'Follow the work all the way to a verified fix.', projects: 'A home for everything you’re building.', milestones: 'Give the next release a clear finish line.', stats: 'Evidence of how work gets done — measured, not estimated.' };
    const nav = [['overview', 'Overview', LayoutGrid], ['inbox', 'Inbox', Inbox], ['issues', 'All issues', Layers], ['backlog', 'Backlog', ClipboardList], ['planned', 'Planned work', Flag], ['board', 'Board', LayoutGrid], ['milestones', 'Milestones', Target], ['stats', 'Stats', BarChart3]] as const;
    const filteredMilestones = milestones.filter(m => !project || m.project_id === project);
    function issueRow(i: Issue) { return <button className="issue-row" key={i.id} onClick={() => openIssue(i.id)}>
    <span className={`type-icon ${i.type}`}>
      {typeIcon(i.type)}
    </span>
    <span className="issue-key">
      {i.key}
    </span>
    <span className="issue-title">
      {i.title}
      <span className="row-labels">
        {i.labels.slice(0, 2).map(l => <span key={l}>
          {l}
        </span>)}
      </span>
    </span>
    <span className={`status-pill ${i.status}`}>
      {statusIcon(i.status)}
      {label(i.status)}
    </span>
    <span className={`priority ${i.priority}`}>
      <i />
      {label(i.priority)}
    </span>
    <time>
      {date(i.updated_at)}
    </time>
  </button>; }
    const empty = <div className="empty">
    <div className="empty-icon">
      <Inbox size={28}/>
    </div>
    <h3>
      {query || type || priority || status ? 'No matching issues' : 'Room for your next idea'}
    </h3>
    <p>
      {query || type || priority || status ? 'Try a different search or clear your filters.' : 'Capture a bug, plan a feature, or jot down an improvement.'}
    </p>
    <button className="button" onClick={() => activeProjects.length ? setModal('issue') : setModal('project')}>
      <Plus size={16}/>
      {activeProjects.length ? 'Create an issue' : 'Create a project'}
    </button>
  </div>;
    return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#" onClick={() => navigate('overview')}>
        <span className="brand-icon">
          <Layers size={21}/>
        </span>
        IssueDesk
      </a>
      <div className="workspace-label">
        <span className="workspace-mark">
          {user.workspace[0]}
        </span>
        <span>
          {user.workspace}
          <small>Personal workspace</small>
        </span>
        <ShieldCheck size={16}/>
      </div>
      <button className="quick-create" onClick={() => activeProjects.length ? setModal('issue') : setModal('project')}>
        <Plus size={17}/>
         New issue
        <kbd>C</kbd>
      </button>
      <nav>
        {nav.map(([id, name, Icon]) => <button key={id} className={view === id && !project ? 'active' : ''} onClick={() => navigate(id)}>
          <Icon size={18}/>
          <span>
            {name}
          </span>
          {id === 'inbox' && <small>
            {issues.filter(i => i.status === 'inbox').length}
          </small>}
        </button>)}
      </nav>
      <div className="sidebar-section">
        <span>PROJECTS</span>
        <button className="icon-button" aria-label="Create project" onClick={() => { setEditingProject(undefined); setModal('project'); }}>
          <Plus size={16}/>
        </button>
      </div>
      <div className="project-nav">
        {activeProjects.map(p => <button key={p.id} className={project === p.id ? 'active' : ''} onClick={() => navigate('issues', p.id)}>
          <span className="project-dot" style={{ background: p.color }}/>
          {p.name}
          <small>
            {p.open_count || 0}
          </small>
        </button>)}
        <button onClick={() => navigate('projects')}>
          <Folder size={16}/>
           Manage projects
        </button>
      </div>
      <div className="sidebar-bottom">
        <div className="local-note">
          <span />
           Running locally
          <span className="version">v0.1</span>
        </div>
        <div className="user-row">
          <div className="avatar">
            {user.name[0]}
          </div>
          <div>
            <strong>
              {user.name}
            </strong>
            <small>Workspace owner</small>
          </div>
          <button className="icon-button" title="Sign out" aria-label="Sign out" onClick={async () => {
            try {
                await api('/auth/logout', 'POST');
                setUser(null);
                setCsrf('');
                location.hash = '';
            }
            catch (e) {
                setError((e as Error).message);
            }
        }}>
            <LogOut size={17}/>
          </button>
        </div>
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        <div className="breadcrumbs">
          <span>
            {user.workspace}
          </span>
          <ChevronRight size={14}/>
          <strong>
            {selectedProject ? 'Projects' : view === 'overview' ? 'Overview' : viewNames[view]}
          </strong>
          {selectedProject && <><ChevronRight size={14}/><span>
            {selectedProject.name}
          </span></>}
        </div>
        <div className="topbar-actions">
          <button className="icon-button mobile-signout" aria-label="Sign out on mobile" onClick={async () => {
            try {
                await api('/auth/logout', 'POST');
                setUser(null);
                setCsrf('');
                location.hash = '';
            }
            catch (e) {
                setError((e as Error).message);
            }
        }}>
            <LogOut size={17}/>
          </button>
          <button className="text-button" onClick={() => void reload()} disabled={refreshing}>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <a className="icon-button" href="/api/export" title="Export workspace JSON" aria-label="Export workspace JSON">
            <Download size={18}/>
          </a>
        </div>
      </header>
      <div className="page">
        <ErrorBox error={error}/>
        <div className="page-heading">
          <div>
            {view === 'overview' && <div className="eyebrow">LET’S MAKE PROGRESS</div>}
            <h1>
              {title}
            </h1>
            <p>
              {selectedProject?.description || descriptions[view]}
            </p>
          </div>
          {view !== 'stats' && <button className="button primary" onClick={() => {
            if (view === 'projects') {
                setEditingProject(undefined);
                setModal('project');
            }
            else if (view === 'milestones') {
                activeProjects.length ? setModal('milestone') : setModal('project');
            }
            else
                activeProjects.length ? setModal('issue') : setModal('project');
        }}>
            <Plus size={17}/>
            {view === 'projects' ? 'New project' : view === 'milestones' ? 'New milestone' : 'New issue'}
          </button>}
        </div>


        {view === 'overview' ? <><section className="stats">
          <button onClick={() => navigate('issues')}>
            <span>
              Open issues
              <Layers size={17}/>
            </span>
            <strong>
              {open.length}
            </strong>
            <small>
              {`Across ${activeProjects.length} active projects`}
            </small>
          </button>
          <button onClick={() => { navigate('issues'); setPriority('urgent'); }}>
            <span>
              Needs attention
              <Flag size={17}/>
            </span>
            <strong>
              {open.filter(i => i.priority === 'urgent').length}
            </strong>
            <small>Urgent issues to look at</small>
          </button>
          <button onClick={() => { navigate('issues'); setStatus('in_progress'); }}>
            <span>
              In progress
              <CircleDashed size={17}/>
            </span>
            <strong>
              {open.filter(i => i.status === 'in_progress').length}
            </strong>
            <small>Work already in motion</small>
          </button>
          <button onClick={() => { navigate('issues'); setStatus('verification'); }}>
            <span>
              Ready to verify
              <ShieldCheck size={17}/>
            </span>
            <strong>
              {open.filter(i => i.status === 'verification').length}
            </strong>
            <small>One check away from done</small>
          </button>
        </section><section className="focus-banner">
          <div className="focus-icon">
            <ShieldCheck size={25}/>
          </div>
          <div>
            <h3>A fix deserves a final check.</h3>
            <p>Move finished work to verification, record what you tested, then mark it done.</p>
          </div>
          <button className="button" onClick={() => { navigate('issues'); setStatus('verification'); }}>
            Review fixes
            <ShieldCheck size={15}/>
          </button>
        </section><div className="section-heading">
          <h2>Recently updated issues</h2>
          <button className="text-button" onClick={() => navigate('issues')}>View all issues</button>
        </div><div className="issue-list">
          {issues.length ? issues.slice(0, 8).map(issueRow) : empty}
        </div><div className="section-heading">
          <h2>Your projects</h2>
          <button className="text-button" onClick={() => navigate('projects')}>Manage projects</button>
        </div><div className="project-grid">
          {activeProjects.map(p => <button className="project-card" key={p.id} onClick={() => navigate('issues', p.id)}>
            <span className="project-symbol" style={{ color: p.color, background: p.color + '15' }}>
              <Folder size={23}/>
            </span>
            <h3>
              {p.name}
            </h3>
            <p>
              {p.description || 'Your next project starts here.'}
            </p>
            <div>
              <span>
                {p.prefix}
              </span>
              <span>
                {`${p.open_count || 0} open issues`}
              </span>
            </div>
          </button>)}
          <button className="project-card add-project" onClick={() => { setEditingProject(undefined); setModal('project'); }}>
            <FolderPlus size={25}/>
            <h3>Create a project</h3>
            <p>Give your next idea a home.</p>
          </button>
        </div></> :
            view === 'stats' ? <StatsView projects={activeProjects}/> :
            view === 'projects' ? <div className="project-grid">
          {projects.map(p => <article className={'project-card ' + (p.archived ? 'archived' : '')} key={p.id}>
            <span className="project-symbol" style={{ color: p.color, background: p.color + '15' }}>
              <Folder size={23}/>
            </span>
            <h3>
              {p.name}

              {p.archived && <small>Archived</small>}
            </h3>
            <p>
              {p.description || 'No description yet.'}
            </p>
            <div>
              <span>
                {p.prefix}
              </span>
              <span>
                {`${p.issue_count} issues`}
              </span>
            </div>
            <div className="project-actions">
              {!p.archived && <button className="button" onClick={() => navigate('issues', p.id)}>Open project</button>}
              <button className="icon-button" aria-label={`Settings for ${p.name}`} onClick={() => { setEditingProject(p); setModal('project'); }}>
                <Settings2 size={17}/>
              </button>
              <button className="icon-button" aria-label={p.archived ? `Restore ${p.name}` : `Archive ${p.name}`} title={p.archived ? 'Restore project' : 'Archive project (keeps all data)'} onClick={() => void archive(p)}>
                <Archive size={17}/>
              </button>
            </div>
          </article>)}
        </div> :
                view === 'milestones' ? <><div className="filterbar">
          <select aria-label="Filter by project" value={project} onChange={e => setProject(e.target.value)}>
            <option value="">All projects</option>
            {activeProjects.map(p => <option key={p.id} value={p.id}>
              {p.name}
            </option>)}
          </select>
        </div>{filteredMilestones.length ? <div className="project-grid">
          {filteredMilestones.map(m => <article className="project-card milestone-card" key={m.id}>
            <Target size={23}/>
            <span className="badge">
              {projects.find(p => p.id === m.project_id)?.name}
            </span>
            <h3>
              {m.name}
            </h3>
            <p>
              {m.description || 'Assign issues to this milestone from their details.'}
            </p>
            <progress value={m.completed || 0} max={m.total || 1}/>
            <div>
              <span>
                {`${m.completed || 0} / ${m.total} verified`}
              </span>
              <span>
                {m.due_date ? date(m.due_date + 'T12:00:00') : 'No target date'}
              </span>
            </div>
            <button className="text-button" onClick={() => { navigate('issues', m.project_id); setQuery(''); }}>Open project issues</button>
          </article>)}
        </div> : <div className="empty">
          <Target size={32}/>
          <h3>A clear finish line</h3>
          <p>Group issues into a milestone for your next release.</p>
          <button className="button" onClick={() => activeProjects.length ? setModal('milestone') : setModal('project')}>
            <Plus size={16}/>
            {activeProjects.length ? 'Create milestone' : 'Create project'}
          </button>
        </div>}</> :
                    <><div className="filterbar">
          <div className="search">
            <Search size={17}/>
            <input id="search" aria-label="Search issues" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search issues, labels, or ID…"/>
            <kbd>/</kbd>
          </div>
          {!selectedProject && <select aria-label="Filter by project" value={project} onChange={e => setProject(e.target.value)}>
            <option value="">All projects</option>
            {activeProjects.map(p => <option key={p.id} value={p.id}>
              {p.name}
            </option>)}
          </select>}
          <select aria-label="Filter by type" value={type} onChange={e => setType(e.target.value)}>
            <option value="">All types</option>
            {kinds.map(k => <option key={k} value={k}>
              {label(k)}
            </option>)}
          </select>
          <select aria-label="Filter by priority" value={priority} onChange={e => setPriority(e.target.value)}>
            <option value="">All priorities</option>
            {priorities.map(p => <option key={p} value={p}>
              {label(p)}
            </option>)}
          </select>
          {!['inbox', 'backlog', 'planned'].includes(view) && <select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map(s => <option key={s} value={s}>
              {label(s)}
            </option>)}
          </select>}
          {(query || type || priority || status) && <button className="text-button" onClick={() => { setQuery(''); setType(''); setPriority(''); setStatus(''); }}>Clear filters</button>}
        </div><div className="list-toolbar">
          <span>
            {scoped.length}{' '}{scoped.length === 1 ? 'issue' : 'issues'}
          </span>
          <small>Updated most recently</small>
          <div className="view-toggle">
            <button aria-label="List view" className={view !== 'board' ? 'active' : ''} onClick={() => setView('issues')}>
              <ClipboardList size={16}/>
            </button>
            <button aria-label="Board view" className={view === 'board' ? 'active' : ''} onClick={() => setView('board')}>
              <LayoutGrid size={16}/>
            </button>
          </div>
        </div>{view === 'board' ? <div className="board">
          {statuses.map(s => <section className="board-column" key={s}>
            <h3>
              <span className={`status-mark ${s}`}>
                {statusIcon(s)}
              </span>
              {label(s)}
              <small>
                {scoped.filter(i => i.status === s).length}
              </small>
            </h3>
            {scoped.filter(i => i.status === s).map(i => <button className="board-card" key={i.id} onClick={() => openIssue(i.id)}>
              <div>
                <span className="issue-key">
                  {i.key}
                </span>
                <span className={`type-icon ${i.type}`}>
                  {typeIcon(i.type)}
                </span>
              </div>
              <h4>
                {i.title}
              </h4>
              <div className="card-labels">
                {i.labels.slice(0, 2).map(l => <span key={l}>
                  {l}
                </span>)}
              </div>
              <footer>
                <span className={`priority ${i.priority}`}>
                  <i />
                  {label(i.priority)}
                </span>
                <time>
                  {date(i.updated_at)}
                </time>
              </footer>
            </button>)}
            {!scoped.some(i => i.status === s) && <p className="column-empty">No issues here</p>}
          </section>)}
        </div> : <div className="issue-list">
          {scoped.length ? scoped.map(issueRow) : empty}
        </div>}</>}


        <footer className="page-footer">
          <span>IssueDesk · Your work, a little clearer.</span>
          <span>
            <ShieldCheck size={13}/>
             Private local workspace
          </span>
        </footer>
      </div>
    </main>
    {modal === 'project' && <ProjectForm project={editingProject} onClose={() => { setModal(''); setEditingProject(undefined); }} onSaved={refresh}/>}

    {modal === 'issue' && <IssueForm projects={projects} projectId={project} onClose={() => setModal('')} onSaved={async (id) => { await refresh(); openIssue(id); }}/>}
    {modal === 'milestone' && <MilestoneForm projects={projects} projectId={project} onClose={() => setModal('')} onSaved={refresh}/>}

    {issueId && !modal && <IssueDetail key={issueId} id={issueId} from={view} onClose={() => { location.hash = ''; }} onChanged={refresh}/>}
  </div>;
}
