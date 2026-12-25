import { afterEach, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { CHECK_IN_PROMPT } from '../personal/checkInPrompt';
import { prepareMainSession, type CronJobPayload, type CronJobRecord } from './cronService';

const state = vi.hoisted(() => ({ root: '', incognito: false }));
vi.mock('../headless/electron-shim', () => ({ app: { getPath: () => state.root } }));
vi.mock('../database-sqlite', () => ({
    databaseService: {
        getThreadById: () => ({ id: 'main', model: 'test:model', isIncognito: state.incognito }),
        getSettings: () => null,
        getActivePathMessages: () =>
            Array.from({ length: 401 }, (_, i) => ({
                createdAt: new Date().toISOString(),
                message: { role: 'user', parts: [{ type: 'text', text: i === 0 ? '今天面试' : i === 2 ? '今天提交秘密材料' : 'line one\nline two' }] },
            })),
    },
}));

function prompt(overrides: CronJobPayload = {}) {
    const payload = { threadId: 'main', personalCheckIn: true, systemEvent: CHECK_IN_PROMPT, ...overrides };
    return prepareMainSession({ name: 'check', payload } as CronJobRecord, 'main')!.messageText;
}

afterEach(() => {
    if (state.root) fs.rmSync(state.root, { recursive: true, force: true });
    state.incognito = false;
});

it('points to the exact retained multiline snapshot without copying personal text into cron', () => {
    state.root = fs.mkdtempSync(path.join(os.tmpdir(), 'alma-review-'));
    const out = prompt();
    expect(out).toContain('Verify these leads in the file: 10 (today)');
    expect(out).not.toContain('秘密材料');
    const dir = path.join(state.root, 'conversation-snapshots');
    const file = fs.readFileSync(path.join(dir, fs.readdirSync(dir)[0]), 'utf8');
    expect(file).not.toContain('面试');
    expect(file.split('\n')[9]).toMatch(/^## user/);
    expect(file.split('\n')[11]).toBe('今天提交秘密材料');
});

it('leaves ordinary, customized, external, mismatched and incognito routines alone', () => {
    state.root = fs.mkdtempSync(path.join(os.tmpdir(), 'alma-review-'));
    for (const overrides of [{ personalCheckIn: false }, { systemEvent: 'custom' }, { deliverTo: '123' }, { viaAgent: true }, { threadId: 'other' }]) {
        expect(prompt(overrides)).not.toContain('Follow-up review');
    }
    state.incognito = true;
    expect(prompt()).not.toContain('Follow-up review');
});
