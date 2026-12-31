import { afterEach, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { decodeEverOSResponse } from '../personal/everos';
import { CHECK_IN_PROMPT } from '../personal/checkInPrompt';
import { preparePersonalSession, type CronJobRecord } from './cronService';

const db = vi.hoisted(() => ({
    root: '',
    main: 'a',
    workspace: 'studio',
    hidden: false,
    lane: '',
    memory: true,
    deleted: false,
    fromWebhook: false,
    update: '',
    time: new Date(2026, 11, 25, 9, 30).getTime(),
    row(thread: string) {
        const first = thread === 'a';
        return {
            id: 'msg-' + thread,
            threadId: thread,
            metadata: this.fromWebhook && first ? { webhook: 'team' } : undefined,
            createdAt: new Date(first ? new Date(2026, 11, 24, 9, 0).getTime() : this.time - 1000).toISOString(),
            message: { role: 'user', parts: [{ type: 'text', text: first ? '明天下午面试，我有点紧张。' : this.update || '早上好。' }] },
        };
    },
}));
vi.mock('../headless/electron-shim', () => ({ app: { getPath: () => db.root } }));
vi.mock('../database-sqlite', () => ({
    databaseService: {
        getThreadById: (id: string) => ({
            id,
            workspaceId: id === 'a' ? 'studio' : db.workspace,
            isIncognito: db.hidden,
            model: 'test:model',
            metadata: {
                activePath: db.deleted && id === 'a' ? [] : ['msg-' + id],
                botLane: db.lane === id ? { botId: 'bot', roomThreadId: 'room' } : undefined,
            },
        }),
        getSettings: () => ({ settingsData: JSON.stringify({ memory: { enabled: db.memory } }) }),
        getMessageById: (id: string) => db.row(id.slice(4)),
        getActivePathMessages: (id: string) => [db.row(id)],
    },
}));

async function run(custom = false) {
    const job = { name: 'check', payload: { threadId: db.main, personalCheckIn: true, systemEvent: custom ? 'custom' : CHECK_IN_PROMPT } } as CronJobRecord;
    const out = (await preparePersonalSession(job, db.main, () => db.main))!;
    const file = out.messageText.match(/saved at (.+?) \(Markdown/)?.[1];
    return { prompt: out.messageText, snapshot: file ? fs.readFileSync(file, 'utf8') : '' };
}
afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    db.lane = '';
    if (db.root) fs.rmSync(db.root, { recursive: true, force: true });
});

it.skipIf(!process.env.TEST_EVEROS_PYTHON)(
    'round trips two personal sessions through the real EverOS Markdown store',
    async () => {
        db.root = fs.mkdtempSync(path.join(os.tmpdir(), 'alma-everos-'));
        vi.spyOn(Date, 'now').mockImplementation(() => db.time);
        vi.useFakeTimers({ toFake: ['Date'], now: db.time });
        try {
            vi.stubEnv('ALMA_EVEROS_OWNER', 'fixture');
            vi.stubEnv('ALMA_EVEROS_INDEX', '0');
            vi.stubEnv('ALMA_EVEROS_PYTHON', process.env.TEST_EVEROS_PYTHON);
            vi.stubEnv('ALMA_EVEROS_BRIDGE', path.resolve('integrations/everos/bridge.py'));
            db.time -= 86400000;
            vi.setSystemTime(db.time);
            // A room lane has metadata.botLane but no top-level botId.
            db.lane = 'a';
            expect((await run()).snapshot).toBe('');
            expect(fs.existsSync(path.join(db.root, 'everos-personal'))).toBe(false);
            db.lane = '';
            // A routed user row must not be mirrored to Markdown, even with plans-only turned off.
            db.fromWebhook = true;
            expect((await run()).snapshot).not.toContain('面试');
            const files = fs.readdirSync(db.root, { recursive: true }) as string[];
            for (const f of files.filter(f => f.endsWith('.md'))) {
                expect(fs.readFileSync(path.join(db.root, f), 'utf8')).not.toContain('面试');
            }
            db.fromWebhook = false;
            await run();
            await run();
            const dir = path.join(db.root, 'everos-personal');
            const md = (fs.readdirSync(dir, { recursive: true }) as string[]).find(f => f.endsWith('.md'))!;
            const body = fs.readFileSync(path.join(dir, md), 'utf8');
            expect(body.match(/<!-- entry:/g)).toHaveLength(1);
            db.time += 86400000;
            vi.setSystemTime(db.time);
            db.main = 'b';
            const after = await run();
            expect(after.prompt).toContain('EverOS restored');
            expect(after.prompt).toContain('5 (today)');
            expect(after.prompt).not.toContain('面试');
            expect(after.snapshot).toContain('明天下午面试');
            expect((await run(true)).snapshot).not.toContain('面试');
            db.memory = false;
            expect((await run()).snapshot).not.toContain('面试');
            db.memory = true;
            vi.stubEnv('ALMA_EVEROS_OWNER', 'different');
            expect((await run()).snapshot).not.toContain('面试');
            vi.stubEnv('ALMA_EVEROS_OWNER', 'fixture');
            db.hidden = true;
            expect((await run()).snapshot).not.toContain('面试');
            db.hidden = false;
            db.workspace = 'other';
            expect((await run()).snapshot).not.toContain('面试');
            db.workspace = 'studio';
            // An existing local episode is unusable if its source is now hidden.
            db.lane = 'a';
            expect((await run()).snapshot).not.toContain('面试');
            db.lane = '';
            // Notes from an earlier build are checked against the live author's metadata.
            db.fromWebhook = true;
            expect((await run()).snapshot).not.toContain('面试');
            db.fromWebhook = false;
            db.deleted = true;
            expect((await run()).snapshot).not.toContain('面试');
            db.deleted = false;
            db.update = '面试取消了';
            const cancelled = await run();
            expect(cancelled.snapshot).not.toContain('明天下午面试');
            expect(cancelled.prompt).not.toContain('Verify these leads');
            db.main = 'a';
            const reopened = await run();
            expect(reopened.prompt).not.toContain('Verify these leads');
            expect(reopened.snapshot).not.toContain('明天下午面试');
            db.main = 'b';
            vi.stubEnv('ALMA_EVEROS_PYTHON', path.join(db.root, 'missing'));
            expect((await run()).snapshot).toContain('面试取消了');
        } finally {
            db.fromWebhook = false;
            vi.useRealTimers();
        }
    },
    90000
);

it('keeps a complete Markdown response and exclusions after index failure, never a partial document', () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const record = { history: [], excluded: ['forgotten'] };
    const checkpoint = JSON.stringify({ ...record, stage: 'markdown', knowledge: [{ text: 'unverified' }] });
    const final = { ...record, indexed: true, knowledge: [] };
    expect(decodeEverOSResponse(checkpoint + '\n' + JSON.stringify(final) + '\n', false)).toEqual(final);
    expect(decodeEverOSResponse(checkpoint + '\n{"knowledge":', true)).toEqual(record);
    expect(log).toHaveBeenCalledOnce();
    expect(() => decodeEverOSResponse(checkpoint, true)).toThrow();
    expect(() => decodeEverOSResponse(JSON.stringify(record), true)).toThrow();
    expect(() => decodeEverOSResponse('null', false)).toThrow();
});
