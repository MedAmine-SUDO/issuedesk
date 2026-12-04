import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filterIssues, issuePayload } from './api.ts';
import type { Issue } from './api.ts';
import { formatLine, parseLine } from './components/checklist.ts';
const issue = { id: '1', project_id: 'p1', key: 'APP-1', title: 'Login fails on mobile', description: 'Safari redirect', labels: ['regression'], type: 'bug', priority: 'high', status: 'backlog', version: 3 } as Issue;
describe('workspace views', () => {
    it('searches title, project key, labels and description together', () => { assert.equal(filterIssues([issue], 'APP-1 regression Safari', '', '', '', '').length, 1); assert.equal(filterIssues([issue], 'chrome', '', '', '', '').length, 0); });
    it('applies filters cumulatively', () => { assert.equal(filterIssues([issue], 'login', 'p1', 'bug', 'high', 'backlog').length, 1); assert.equal(filterIssues([issue], '', 'p2', '', '', '').length, 0); assert.equal(filterIssues([issue], '', '', 'feature', '', '').length, 0); assert.equal(filterIssues([issue], '', '', '', 'low', '').length, 0); assert.equal(filterIssues([issue], '', '', '', '', 'done').length, 0); });
    it('does not mutate the source and tolerates whitespace', () => { const source = [issue]; assert.deepEqual(filterIssues(source, '  LOGIN  ', '', '', '', ''), source); assert.equal(source[0], issue); });
    it('sends editable fields and version without client ownership metadata', () => { const payload = issuePayload(issue); assert.equal(payload.version, 3); assert.equal(payload.project_id, 'p1'); assert.equal(Object.hasOwn(payload, 'id'), false); assert.equal(Object.hasOwn(payload, 'workspace_id'), false); assert.equal(Object.hasOwn(payload, 'key'), false); });
});

it('checklist lines round-trip with marks and notes', () => {
    assert.deepEqual(parseLine('[ ] Open page'), { mark: ' ', text: 'Open page', note: '' });
    assert.deepEqual(parseLine('[!] Export CSV — file empty'), { mark: '!', text: 'Export CSV', note: 'file empty' });
    assert.equal(formatLine('x', 'Open page', ''), '[x] Open page');
    assert.equal(formatLine('!', 'Export CSV', ' file empty '), '[!] Export CSV — file empty '); // trailing space kept while typing
    assert.equal(parseLine('SETUP'), null);
});

import { attention } from './components/attention.ts';
const base = { type: 'feature', status: 'backlog', priority: 'medium', severity: 'none', description: 'x', steps: '', expected: '', actual: '', verification: '', milestone_id: null };
it('highlights triage fields for inbox bugs', () => {
    const f = attention({ ...base, type: 'bug', status: 'inbox', priority: 'none' }).map(n => n.field);
    assert.deepEqual(f, ['type', 'priority', 'severity', 'steps', 'expected', 'actual', 'status']);
});
it('uses where the ticket was opened from', () => {
    assert.deepEqual(attention(base).map(n => n.field), []);
    assert.deepEqual(attention({ ...base, priority: 'none', description: '' }, 'inbox').map(n => n.field), ['priority', 'description']);
    assert.deepEqual(attention(base, 'planned').map(n => n.field), ['milestone']);
});
it('verification lists failed and unticked checks, then says ready', () => {
    const v = { ...base, status: 'verification', steps: '[x] a\n[!] b — broke\n[ ] c' };
    assert.deepEqual(attention(v, '', 0).map(n => n.label), ['1 failed check to fix', '1 check not ticked', 'Attach evidence (screenshot, log, PDF)', 'Set the status once everything passes']);
    assert.deepEqual(attention({ ...v, steps: '[x] a' }, '', 1).map(n => n.field), ['checklist', 'evidence', 'status']);
});
it('multi-value filters match any value inside a filter and all filters together', () => {
    const other = { ...issue, id: '2', project_id: 'p2', type: 'feature', priority: 'low' } as Issue;
    assert.equal(filterIssues([issue, other], '', 'p1,p2', '', '', '').length, 2);
    assert.equal(filterIssues([issue, other], '', 'p1,p2', 'bug,improvement', '', '').length, 1);
    assert.equal(filterIssues([issue, other], '', '', 'bug,feature', 'low', '').length, 1);
});

import { FLOW, doneBlocker } from './components/workflow.ts';
it('done gate and allowed moves', () => {
    assert.equal(doneBlocker(''), 'Add a test checklist first');
    assert.match(doneBlocker('[x] a\n[ ] b'), /Tick every/);
    assert.match(doneBlocker('[x] a\n[!] b'), /failed/);
    assert.equal(doneBlocker('[x] a\n[x] b'), '');
    assert.deepEqual(FLOW.verification, ['in_progress', 'done', 'cancelled']);
});
