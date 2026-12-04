import { parseLine } from './checklist.ts';

export type Need = { field: string; label: string };
type Item = {
    type: string; status: string; priority: string; severity: string; description: string;
    steps: string; expected: string; actual: string; verification: string; milestone_id: string | null;
};

/** Fields that need attention for this ticket, given its status and the page it was opened from. */
export function attention(issue: Item, from = '', attachments = 0): Need[] {
    const needs: Need[] = [];
    const add = (field: string, label: string) => needs.push({ field, label });
    const bug = issue.type === 'bug';
    const checks = issue.steps.split('\n').map(parseLine).filter(Boolean) as NonNullable<ReturnType<typeof parseLine>>[];
    const triage = issue.status === 'inbox' || from === 'inbox';
    if (triage) {
        if (issue.status === 'inbox') add('type', 'Confirm the type');
        if (issue.priority === 'none') add('priority', 'Set a priority');
        if (!issue.description.trim()) add('description', 'Describe the problem or goal');
        if (bug) {
            if (issue.severity === 'none') add('severity', 'Set a severity');
            if (!issue.steps.trim()) add('steps', 'Add steps to reproduce');
            if (!issue.expected.trim()) add('expected', 'Add the expected result');
            if (!issue.actual.trim()) add('actual', 'Add the actual result');
        }
        if (issue.status === 'inbox') add('status', 'Decide: Backlog, Planned or Cancelled');
    }
    if (issue.status === 'backlog' && !triage && issue.priority === 'none') add('priority', 'Set a priority');
    if (issue.status === 'planned' || from === 'planned') {
        if (issue.priority === 'none' && !triage) add('priority', 'Set a priority');
        if (!issue.milestone_id) add('milestone', 'Pick a milestone');
    }
    if (issue.status === 'in_progress') {
        if (bug && !issue.steps.trim()) add('steps', 'Add steps to reproduce');
        if (!bug && !checks.length) add('checklist', 'Write the test checklist');
    }
    if (issue.status === 'verification') {
        if (!bug && !checks.length) add('checklist', 'Write the test checklist');
        const failed = checks.filter(c => c.mark === '!').length, open = checks.filter(c => c.mark === ' ').length;
        if (failed) add('checklist', `${failed} failed check${failed > 1 ? 's' : ''} to fix`);
        if (open) add('checklist', `${open} check${open > 1 ? 's' : ''} not ticked`);
        if (!attachments) add('evidence', 'Attach evidence (screenshot, log, PDF)');
        // Always keep the verification essentials in view.
        const pending = needs.length;
        const keep = (f: string, l: string) => { if (!needs.some(n => n.field === f)) add(f, l); };
        keep('checklist', 'Review the test checklist'); keep('evidence', 'Review the evidence');
        add('status', pending ? 'Set the status once everything passes' : 'All checked: set status to Done');
    }
    return needs;
}
