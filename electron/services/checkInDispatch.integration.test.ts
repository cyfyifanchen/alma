import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CHECK_IN_PROMPT } from '../personal/checkInPrompt';
import { CronService } from './cronService';
import { previewCheckIn } from '../personal/checkInPreview';

const state = await vi.hoisted(async () => {
    const temp = await import('node:fs');
    const os = await import('node:os');
    const root = temp.mkdtempSync(os.tmpdir() + '/alma-reason-');
    vi.stubEnv('ALMA_USER_DATA_DIR', root);
    vi.stubEnv('ALMA_EVEROS_OWNER', '');
    return {
        root,
        metadata: [] as Record<string, unknown>[],
        enabled: true,
        hidden: false,
        lane: false,
        main: 'main',
        rows: [] as string[],
        create: vi.fn(() => ({ id: 'side' })),
    };
});
vi.mock('../headless/electron-shim', () => ({ app: { isPackaged: false, getPath: () => state.root } }));
vi.mock('../database-sqlite', () => ({
    databaseService: {
        getThreadById: (id: string) => ({
            id,
            model: 'test:qwen',
            workspaceId: 'studio',
            isIncognito: state.hidden,
            metadata: state.lane ? { botLane: { botId: 'bot', roomThreadId: 'room' } } : undefined,
        }),
        getSettings: () => ({ settingsData: JSON.stringify({ memory: { checkInPlansOnly: state.enabled } }) }),
        getActivePathMessages: () =>
            state.rows.map((text, i) => ({
                id: 'msg-' + i,
                metadata: state.metadata[i],
                createdAt: new Date(Date.now() - 1000 + i).toISOString(),
                message: { role: 'user', parts: [{ type: 'text', text }] },
            })),
        getWorkspaceById: () => ({ id: 'studio' }),
        createThread: state.create,
        updateThread: vi.fn(),
    },
}));
afterAll(() => vi.unstubAllEnvs());
const send = vi.fn();
let service: CronService;
const plan = 'The interview is due today.';
const end = vi.fn();
beforeEach(() => {
    state.enabled = true;
    state.hidden = false;
    state.lane = false;
    state.main = 'main';
    state.rows = [plan];
    state.metadata = [];
    fs.mkdirSync(state.root, { recursive: true });
    service = new CronService(1);
    service['ws'] = { readyState: 1, send, close: vi.fn() } as unknown as NonNullable<CronService['ws']>;
    service.setObserver({ beforeRun: () => null, onRunStart: vi.fn(), onRunEnd: end, mainThreadId: () => state.main });
});
afterEach(async () => {
    service.stop();
    await Promise.all([service['jobsWriteChain'], service['runsWriteChain']]);
    vi.clearAllMocks();
    fs.rmSync(state.root, { recursive: true, force: true });
});
async function run(overrides: object = {}) {
    const job = service.addJob({
        name: 'Personal check-in',
        executionMode: 'main',
        scheduleType: 'cron',
        schedule: '0 8 * * *',
        payload: { personalCheckIn: true, threadId: 'main', systemEvent: CHECK_IN_PROMPT, ...overrides },
    });
    await service.runJobNow(job.id);
    return service.getJobRuns(job.id)[0];
}
it.each([
    { rows: ['Morning.'], reason: 'none' },
    { rows: ['I prefer bullet points.'], reason: 'preference' },
    { rows: [plan, 'Interview cancelled.'], reason: 'cancelled' },
    { rows: [plan, 'Done.'], reason: 'closed' },
    { rows: ['今天上午面试', '不要再提醒我了'], reason: 'declined' },
    { rows: ['今天复盘', '复盘改到2099年12月1日'], reason: 'outside' },
])('skips $reason before a snapshot, side thread or model request', async ({ rows, reason }) => {
    state.rows = rows;
    expect(await previewCheckIn(() => state.main, state.root)).toMatchObject({ reason, sources: [] });
    const receipt = await run();
    expect(receipt.error).toBe('[Skipped] No open check-in plan');
    expect(receipt.completedAt).toBeTruthy();
    expect(end).toHaveBeenCalledTimes(1);
    expect(state.create).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(state.root, 'conversation-snapshots'))).toBe(false);
});
it.each([
    { text: plan, metadata: { webhook: 'team' } },
    { text: '[Incoming notification from WeChat] ' + plan, metadata: { personalRunId: 'routed' } },
])("keeps another person's plan out of the preview and dispatch: $text", async ({ text, metadata }) => {
    state.rows = [text];
    state.metadata = [metadata];
    expect(await previewCheckIn(() => state.main, state.root)).toMatchObject({ reason: 'none', sources: [] });
    expect((await run()).error).toBe('[Skipped] No open check-in plan');
    expect(state.create).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(state.root, 'conversation-snapshots'))).toBe(false);
});

it("keeps the owner's assignment even when a webhook says it is cancelled", async () => {
    state.rows = [plan, 'Interview cancelled.'];
    state.metadata = [{ personalRunId: 'assigned' }, { webhook: 'team' }];
    expect(await previewCheckIn(() => state.main, state.root)).toMatchObject({ reason: 'ready', sources: [{ text: plan }] });
    await run();
    expect(send).toHaveBeenCalledTimes(1);
    const dir = path.join(state.root, 'conversation-snapshots');
    const snapshot = fs.readFileSync(path.join(dir, fs.readdirSync(dir)[0]), 'utf8');
    expect(snapshot).toContain(plan);
    expect(snapshot).not.toContain('Interview cancelled.');
});

it('allows a supported plan and still sends no request on preview', async () => {
    const result = await previewCheckIn(() => state.main, state.root);
    expect(result.reason).toBe('ready');
    expect(result.sources[0]).toMatchObject({ kind: 'plan', text: plan, origin: 'chat', label: 'today' });
    expect(send).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(state.root, 'conversation-snapshots'))).toBe(false);
    await run();
    expect(send).toHaveBeenCalledTimes(1);
});
it('leaves a customized check-in alone', async () => {
    state.rows = [];
    await run({ systemEvent: 'custom' });
    expect(send).toHaveBeenCalledTimes(1);
});
it('preserves the original dispatch path when the plan filter is off', async () => {
    state.enabled = false;
    state.rows = [];
    await run();
    expect(send).toHaveBeenCalledTimes(1);
});
it('does not dispatch from a former main thread', async () => {
    state.main = 'other';
    await run();
    expect(send).not.toHaveBeenCalled();
});
it.each([
    { hidden: true, lane: false, plansOnly: true },
    { hidden: true, lane: false, plansOnly: false },
    { hidden: false, lane: true, plansOnly: true },
    { hidden: false, lane: true, plansOnly: false },
])('skips personal check-ins with incognito=$hidden, botLane=$lane and plansOnly=$plansOnly', async ({ hidden, lane, plansOnly }) => {
    state.enabled = plansOnly;
    state.hidden = hidden;
    state.lane = lane;
    expect((await run()).error).toBe('[Skipped] No open check-in plan');
    expect(state.create).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(state.root, 'conversation-snapshots'))).toBe(false);
});
