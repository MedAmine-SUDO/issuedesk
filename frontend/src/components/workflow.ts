// Mirrors backend/issuedesk/workflow.py. Keep both in sync.
export const FLOW: Record<string, string[]> = {
    inbox: ['backlog', 'planned', 'cancelled'],
    backlog: ['planned', 'in_progress', 'cancelled'],
    planned: ['backlog', 'in_progress', 'cancelled'],
    in_progress: ['planned', 'verification', 'cancelled'],
    verification: ['in_progress', 'done', 'cancelled'],
    done: ['in_progress'],
    cancelled: ['backlog'],
};
const marks = (steps: string) => [...(steps || '').matchAll(/^\[( |x|!)\] /gm)].map(m => m[1]);

/** Why Done is not allowed yet, or '' when every check passed. */
export function doneBlocker(steps: string) {
    const found = marks(steps);
    if (!found.length) return 'Add a test checklist first';
    if (found.includes('!')) return 'A check failed: fix it and test again';
    if (found.includes(' ')) return 'Tick every check first';
    return '';
}
export const hasFailed = (steps: string) => marks(steps).includes('!');

/** What each status means and what to do there; shown in the app. */
export const GUIDE: [string, string][] = [
    ['inbox', 'New and unreviewed. Set type, priority and description, then move it to Backlog, Planned or Cancelled.'],
    ['backlog', 'Accepted, not scheduled yet. Move to Planned or start it.'],
    ['planned', 'Chosen for next. Give it a milestone, then start it.'],
    ['in_progress', 'Being built. Write the test checklist, then send it to Verification.'],
    ['verification', 'Test it: tick every check and attach evidence. Done unlocks when every check works. One failed check sends it back to In progress.'],
    ['done', 'Every check passed. Reopen to In progress if a problem comes back.'],
    ['cancelled', 'Declined or replaced. Restore to Backlog if needed.'],
];
