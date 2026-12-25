import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { isAbsolute, join } from 'node:path';
import { databaseService } from '../database-sqlite';
import { conversationEntries, type ConversationEntry } from '../conversationFile';
import { checkInMemory, isFollowUpEntry } from './checkInMemory';

type Episode = { id: string; thread: string; timestamp: number; text: string };
const safeId = /^[a-zA-Z0-9_-]{1,160}$/;

function exchange(python: string, script: string, input: object): Promise<Episode[]> {
    return new Promise((resolve, reject) => {
        const child = execFile(
            python,
            ['-I', script],
            {
                timeout: 6500,
                maxBuffer: 512 * 1024,
                windowsHide: true,
                env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, HOME: process.env.HOME, APP_ROOT: '', VITE_PUBLIC: '' },
            },
            (error, out) => {
                if (error) return reject(error);
                try {
                    const { history } = JSON.parse(out.toString());
                    resolve(Array.isArray(history) ? history.slice(-60) : []);
                } catch (err) {
                    reject(err);
                }
            }
        );
        child.stdin?.on('error', reject);
        child.stdin?.end(JSON.stringify(input));
    });
}

export async function recallEverOS(threadId: string, dataDir: string): Promise<ConversationEntry[]> {
    const { ALMA_EVEROS_PYTHON: python, ALMA_EVEROS_BRIDGE: script, ALMA_EVEROS_OWNER: owner } = process.env;
    if (!python || !script || !owner || !isAbsolute(python) || !isAbsolute(script) || !safeId.test(owner) || !safeId.test(threadId)) return [];
    const settings = JSON.parse(databaseService.getSettings()?.settingsData || '{}').memory;
    if (settings?.enabled === false || settings?.autoRetrieve === false || settings?.autoSummarize === false) return [];
    const main = databaseService.getThreadById(threadId);
    if (!main?.workspaceId || main.isIncognito || main.metadata?.botId) return [];
    const partition = createHash('sha256')
        .update(JSON.stringify([owner, main.workspaceId]))
        .digest('hex');
    const now = Date.now();
    const since = now - 30 * 86400000;
    const messages = databaseService.getActivePathMessages(threadId).slice(-400);
    const rows: Episode[] = [];
    for (const message of messages) {
        const timestamp = Date.parse(message.createdAt);
        if (!(timestamp >= since && timestamp <= now) || !safeId.test(message.id) || message.threadId !== threadId) continue;
        const [entry] = conversationEntries([message]);
        if (entry && isFollowUpEntry(entry)) rows.push({ id: message.id, thread: threadId, timestamp, text: entry.text });
    }
    const result = await exchange(python, script, { partition, root: join(dataDir, 'everos-personal'), since, rows });
    const live = databaseService.getThreadById(threadId);
    if (!live || live.isIncognito || live.workspaceId !== main.workspaceId || live.metadata?.botId) return [];
    const current = databaseService.getActivePathMessages(threadId);
    const recent = new Set(current.slice(-400).map(m => m.id));
    const branches = new Map<string, Set<string>>();
    const history: ConversationEntry[] = [];
    // Markdown is not an authority. Require a surviving source on the active branch,
    // in this workspace, still byte-identical after redaction.
    for (const row of result) {
        if (!safeId.test(row.id) || !safeId.test(row.thread) || recent.has(row.id) || !(row.timestamp >= since && row.timestamp <= now)) continue;
        if (!branches.has(row.thread)) {
            const source = databaseService.getThreadById(row.thread);
            const active = source?.metadata?.activePath;
            const allowed = source && !source.isIncognito && !source.metadata?.botId && source.workspaceId === live.workspaceId;
            branches.set(row.thread, new Set(allowed && Array.isArray(active) ? active : []));
        }
        if (!branches.get(row.thread)?.has(row.id)) continue;
        const original = databaseService.getMessageById(row.id);
        if (!original || original.threadId !== row.thread || Date.parse(original.createdAt) !== row.timestamp) continue;
        const [entry] = conversationEntries([original]);
        if (entry && entry.text === row.text && isFollowUpEntry(entry)) history.push(entry);
    }
    const selected = new Set<ConversationEntry>();
    const combined = [...history, ...conversationEntries(current)].sort((a, b) => Date.parse(a.createdAt ?? '') - Date.parse(b.createdAt ?? ''));
    checkInMemory(combined, new Date(now), selected);
    return history.filter(entry => selected.has(entry));
}
