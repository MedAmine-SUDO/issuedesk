export type Status = 'inbox' | 'backlog' | 'planned' | 'in_progress' | 'verification' | 'done' | 'cancelled';
export type Kind = 'bug' | 'feature' | 'improvement' | 'maintenance';
export type Priority = 'urgent' | 'high' | 'medium' | 'low' | 'none';
export type Project = {
    id: string;
    name: string;
    prefix: string;
    description: string;
    color: string;
    archived: number;
    issue_count: number;
    open_count: number;
};
export type Milestone = {
    id: string;
    project_id: string;
    name: string;
    description: string;
    due_date: string | null;
    total: number;
    completed: number;
};
export type Issue = {
    id: string;
    project_id: string;
    number: number;
    key: string;
    project_name: string;
    project_color: string;
    title: string;
    description: string;
    type: Kind;
    status: Status;
    priority: Priority;
    severity: string;
    labels: string[];
    steps: string;
    expected: string;
    actual: string;
    environment: string;
    verification: string;
    milestone_id: string | null;
    version: number;
    created_at: string;
    updated_at: string;
};
export type Entry = {
    id: string;
    body?: string;
    detail?: string;
    action?: string;
    author: string;
    created_at: string;
};
export type Attachment = {
    id: string;
    filename: string;
    size: number;
};
export type Detail = Issue & {
    comments: Entry[];
    activity: Entry[];
    attachments: Attachment[];
};
export type User = {
    name: string;
    email: string;
    workspace: string;
    csrf: string;
};
let csrf = '';
export function setCsrf(value: string) { csrf = value; }
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const isForm = body instanceof FormData;
    const response = await fetch('/api' + path, { method, credentials: 'same-origin', headers: { ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}), ...(method !== 'GET' ? { 'X-CSRF-Token': csrf } : {}) }, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
    if (!response.ok) {
        const data = await response.json().catch(() => ({ detail: 'Request failed' }));
        const detail = typeof data.detail === 'string' ? data.detail : Array.isArray(data.detail) ? data.detail.map((x: {
            loc: string[];
            msg: string;
        }) => `${x.loc.slice(1).join('.')}: ${x.msg}`).join('; ') : 'Request failed';
        throw new Error(detail);
    }
    return response.status === 204 ? undefined as T : response.json();
}
export const statuses: Status[] = ['inbox', 'backlog', 'planned', 'in_progress', 'verification', 'done', 'cancelled'];
export const kinds: Kind[] = ['bug', 'feature', 'improvement', 'maintenance'];
export const priorities: Priority[] = ['urgent', 'high', 'medium', 'low', 'none'];
export const label = (s: string) => s.replace(/_/g, ' ').replace(/^./, x => x.toUpperCase());
export function filterIssues(issues: Issue[], query: string, project: string, type: string, priority: string, status: string) {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const has = (list: string, value: string) => !list || list.split(',').includes(value);
    return issues.filter(i => has(project, i.project_id) && has(type, i.type) && has(priority, i.priority) && has(status, i.status) && words.every(w => [i.title, i.key, i.description, i.project_name, ...i.labels].join(' ').toLowerCase().includes(w)));
}
export function issuePayload(issue: Issue) {
    return Object.fromEntries(['project_id', 'title', 'description', 'type', 'status', 'priority', 'severity', 'labels', 'steps', 'expected', 'actual', 'environment', 'verification', 'milestone_id', 'version'].map(k => [k, issue[k as keyof Issue]]));
}
