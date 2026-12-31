import { afterEach, expect, it, vi } from 'vitest';
import { assessCheckIn, isFollowUpEntry } from './checkInMemory';
import { checkInPlan, previewCheckIn } from './checkInPreview';
import type { Recall } from './everos';
import type { ConversationEntry } from '../conversationFile';

const db = vi.hoisted(() => ({ hidden: false, lane: false, disabled: false, rows: vi.fn(() => []), recall: vi.fn() }));
vi.mock('../database-sqlite', () => ({
    databaseService: {
        getThreadById: (id: string) => ({
            id,
            isIncognito: db.hidden,
            workspaceId: 'studio',
            metadata: db.lane ? { botLane: { botId: 'bot', roomThreadId: 'room' } } : undefined,
        }),
        getSettings: () => ({ settingsData: JSON.stringify({ memory: { enabled: !db.disabled } }) }),
        getActivePathMessages: db.rows,
    },
}));
vi.mock('./everos', () => ({ recallEverOS: db.recall }));
const now = new Date(2026, 11, 25, 9, 30);
const say = (text: string): ConversationEntry => ({ role: 'user', text, createdAt: new Date(2026, 11, 24, 9).toISOString() });
const plan = say('The growth review is due tomorrow.');
const pref = say('I prefer visits and payments in separate growth review columns.');
const recall: Recall = {
    entries: [plan, pref],
    excluded: new Set(),
    scope: 'indexed',
    citations: [JSON.stringify({ ref: 'internal_id', source: 'Metrics handbook', excerpt: 'Count settled payments only.' })],
};
afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    db.hidden = false;
    db.lane = false;
    db.disabled = false;
});

it.each([
    ['Cancel it.', 'cancelled'],
    ['取消了。', 'cancelled'],
    ['Done.', 'closed'],
    ['别再提醒我了', 'declined'],
    ['The growth review moved to 2027-01-10.', 'outside'],
])('explains a withdrawn lead without displaying its source: %s', (text, reason) => {
    const change = say(text);
    expect(isFollowUpEntry(change)).toBe(true);
    expect(assessCheckIn([plan, change], now).reason).toBe(reason);
    const out = checkInPlan([], { ...recall, entries: [plan, change] }, now);
    expect(out).toMatchObject({ reason, sources: [] });
    expect(JSON.stringify(out)).not.toMatch(/growth|settled|internal_id/);
});
it('requires a live plan before showing preferences and references', () => {
    expect(checkInPlan([], { ...recall, entries: [pref] }, now)).toMatchObject({ reason: 'preference', sources: [] });
    const receipt = checkInPlan([], recall, now);
    expect(receipt.sources.map(s => s.kind)).toEqual(['plan', 'preference', 'reference']);
    expect(receipt.sources.map(s => s.origin)).toEqual(['memory', 'memory', 'knowledge']);
    expect(JSON.stringify(receipt)).not.toContain('internal_id');
});
it('does not display an unanswered or already covered question', () => {
    const prior: ConversationEntry = { ...say('How is the growth review?'), role: 'assistant', personal: { type: 'message', jobId: 'routine' } };
    expect(assessCheckIn([plan, prior], now).reason).toBe('unanswered');
    expect(assessCheckIn([plan, prior, say('Thanks.')], now).reason).toBe('covered');
    expect(checkInPlan([], { ...recall, reason: 'unanswered' }, now).sources).toEqual([]);
});
it('does not leak an unrelated row or unparsed document', () => {
    const row = { message: { role: 'user', parts: [{ type: 'text', text: 'private unrelated sentence' }] }, createdAt: now.toISOString() };
    const out = checkInPlan([row], { ...recall, citations: ['unparsed document'] }, now);
    expect(out.sources).toHaveLength(2);
    expect(JSON.stringify(out)).not.toMatch(/unrelated|unparsed/);
});
it('ignores hidden, absent and memory-disabled profiles before reading messages', async () => {
    vi.stubEnv('ALMA_EVEROS_OWNER', 'example');
    expect((await previewCheckIn(() => null, '/unused')).reason).toBe('no-main');
    db.hidden = true;
    expect((await previewCheckIn(() => 'main', '/unused')).reason).toBe('disabled');
    db.hidden = false;
    db.disabled = true;
    expect((await previewCheckIn(() => 'main', '/unused')).reason).toBe('disabled');
    expect(db.recall).not.toHaveBeenCalled();
    expect(db.rows).not.toHaveBeenCalled();
});
it('rejects a hidden room lane both before and after memory retrieval', async () => {
    vi.stubEnv('ALMA_EVEROS_OWNER', 'example');
    db.lane = true;
    expect(await previewCheckIn(() => 'main', '/unused')).toMatchObject({ reason: 'disabled', sources: [] });
    expect(db.recall).not.toHaveBeenCalled();
    db.lane = false;
    db.recall.mockImplementationOnce(async () => {
        db.lane = true;
        return recall;
    });
    expect(await previewCheckIn(() => 'main', '/unused')).toMatchObject({ reason: 'disabled', sources: [] });
    expect(db.recall).toHaveBeenCalledTimes(1);
    expect(db.rows).not.toHaveBeenCalled();
});
it('drops the preview when the main conversation changes during retrieval', async () => {
    vi.stubEnv('ALMA_EVEROS_OWNER', 'example');
    db.recall.mockResolvedValueOnce(recall);
    const current = vi.fn().mockReturnValueOnce('one').mockReturnValue('two');
    expect(await previewCheckIn(current, '/unused')).toMatchObject({ reason: 'disabled', sources: [] });
    expect(db.rows).not.toHaveBeenCalled();
});
it('fails closed on local storage failure in plans-only mode', async () => {
    vi.stubEnv('ALMA_EVEROS_OWNER', 'example');
    db.recall.mockRejectedValueOnce(new Error('test'));
    expect(await previewCheckIn(() => 'one', '/unused')).toMatchObject({ reason: 'unavailable', sources: [] });
});
it.each([
    ['明天复盘', '复盘取消了'],
    ['明天复诊', '复诊改到2099年1月1日'],
    ['明天交稿', '交稿取消了'],
])('keeps Chinese event names even if ICU splits the word: %s', (first, change) => {
    expect(assessCheckIn([say(first), say(change)], now).leads).toEqual([]);
});
it.each([
    ['明天增长复盘', '明天销售复盘', '销售复盘取消了'],
    ['The growth review is due tomorrow.', 'The sales review is due tomorrow.', 'Sales review cancelled.'],
])('keeps separate plans when cancelling a different review: %s', (first, second, change) => {
    const out = assessCheckIn([say(first), say(second), say(change)], now);
    expect(out.leads.map(lead => lead.entry.text)).toEqual([first]);
});
