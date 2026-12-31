import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { isAbsolute, join } from 'node:path';
import { redactSecrets } from '../tools/secretRedaction';
import { databaseService } from '../database-sqlite';
import { conversationEntries, type ConversationEntry } from '../conversationFile';
import { isOthersWords } from './othersWords';
import { allowsPersonalCheckIn, assessCheckIn, isFollowUpEntry, type CheckInReason } from './checkInMemory';

type Episode = { id: string; thread: string; timestamp: number; text: string; original?: string; edited?: boolean };
type Citation = { doc: string; title: string; topic: string; ref: string; text: string };
type Response = { history: Episode[]; excluded: string[]; knowledge?: Citation[]; indexed?: boolean };
export type Recall = {
    entries: ConversationEntry[];
    excluded: Set<string>;
    citations: string[];
    scope?: 'markdown' | 'indexed' | 'chat' | 'unavailable';
    reason?: CheckInReason;
};
const safeId = /^[a-zA-Z0-9_-]{1,160}$/;

/** Only a complete pre-index record may survive a failed child process. */
export function decodeEverOSResponse(stdout: string, failed: boolean): Response {
    const lines = stdout.split('\n');
    const first = JSON.parse(lines[0]);
    if (!Array.isArray(first?.history) || !Array.isArray(first?.excluded)) throw new Error('Invalid memory response');
    if (first.stage !== 'markdown') {
        if (failed || lines.slice(1).some(line => line.trim())) throw new Error('Incomplete memory response');
        return first;
    }
    if (!failed && lines.length > 1 && lines[1]) {
        const last = JSON.parse(lines[1]);
        if (last?.indexed === true && Array.isArray(last.history) && Array.isArray(last.excluded)) return last;
    }
    if (lines.length < 2) throw new Error('Incomplete memory checkpoint');
    console.warn('[CronService] EverOS index unavailable, using verified Markdown only');
    return { history: first.history, excluded: first.excluded };
}

function exchange(python: string, script: string, input: object): Promise<Response> {
    return new Promise((resolve, reject) => {
        const child = execFile(
            python,
            ['-I', script],
            {
                // Both modes import EverOS and can wait for the same profile's 8s writer lock.
                timeout: 20_000,
                maxBuffer: 1024 * 1024,
                windowsHide: true,
                env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, HOME: process.env.HOME, APP_ROOT: '', VITE_PUBLIC: '' },
            },
            (error, out) => {
                try {
                    resolve(decodeEverOSResponse(out.toString(), !!error));
                } catch (err) {
                    reject(err);
                }
            }
        );
        child.stdin?.on('error', reject);
        child.stdin?.end(JSON.stringify(input));
    });
}

export async function recallEverOS(threadId: string, dataDir: string): Promise<Recall> {
    const empty: Recall = { entries: [], excluded: new Set(), citations: [], scope: 'chat' };
    const { ALMA_EVEROS_PYTHON: python, ALMA_EVEROS_BRIDGE: script, ALMA_EVEROS_OWNER: owner } = process.env;
    if (!python || !script || !owner || !isAbsolute(python) || !isAbsolute(script) || !safeId.test(owner) || !safeId.test(threadId)) return empty;
    function memoryAllowed() {
        const settings = JSON.parse(databaseService.getSettings()?.settingsData || '{}').memory;
        return settings?.enabled !== false && settings?.autoRetrieve !== false && settings?.autoSummarize !== false;
    }
    if (!memoryAllowed()) return empty;
    const main = databaseService.getThreadById(threadId);
    if (!main?.workspaceId || !allowsPersonalCheckIn(main)) return empty;
    const partition = createHash('sha256')
        .update(JSON.stringify([owner, main.workspaceId]))
        .digest('hex');
    const now = Date.now();
    const since = now - 30 * 86400000;
    const messages = databaseService.getActivePathMessages(threadId).slice(-400);
    const rows: Episode[] = [];
    for (const message of messages) {
        // Routed messages can have role 'user'. Check authorship before losing their metadata.
        if (isOthersWords(message)) continue;
        const timestamp = Date.parse(message.createdAt);
        if (!(timestamp >= since && timestamp <= now) || !safeId.test(message.id) || message.threadId !== threadId) continue;
        const [entry] = conversationEntries([message]);
        if (entry && isFollowUpEntry(entry)) rows.push({ id: message.id, thread: threadId, timestamp, text: entry.text });
    }
    const result = await exchange(python, script, {
        partition,
        root: join(dataDir, 'everos-personal'),
        since,
        rows,
        currentIds: messages.map(m => m.id).filter(id => safeId.test(id)),
        indexed: process.env.ALMA_EVEROS_INDEX === '1',
        stream: true,
    });
    const excluded = new Set(result.excluded.filter(id => safeId.test(id)));
    const live = databaseService.getThreadById(threadId);
    if (!memoryAllowed() || !live || !allowsPersonalCheckIn(live) || live.workspaceId !== main.workspaceId) return empty;
    const current = databaseService.getActivePathMessages(threadId).filter(m => !excluded.has(m.id) && !isOthersWords(m));
    const recent = new Set(current.slice(-400).map(m => m.id));
    const branches = new Map<string, Set<string>>();
    const history: ConversationEntry[] = [];
    // Manual notes are explicit user data. Mirrored notes, including corrections,
    // require a live active-branch source matching its original fingerprint.
    for (const row of result.history.slice(-60)) {
        if (typeof row.text !== 'string' || row.text.length > 500 || redactSecrets(row.text) !== row.text) continue;
        if (row.thread === 'manual' && /^note_[a-f0-9]{32}$/.test(row.id) && row.timestamp <= now) {
            const note: ConversationEntry = { role: 'user', text: row.text, createdAt: new Date(row.timestamp).toISOString() };
            if (isFollowUpEntry(note)) history.push(note);
            continue;
        }
        if (!safeId.test(row.id) || !safeId.test(row.thread) || recent.has(row.id) || !(row.timestamp >= since && row.timestamp <= now)) continue;
        if (!branches.has(row.thread)) {
            const source = databaseService.getThreadById(row.thread);
            const active = source?.metadata?.activePath;
            const allowed = source && allowsPersonalCheckIn(source) && source.workspaceId === live.workspaceId;
            branches.set(row.thread, new Set(allowed && Array.isArray(active) ? active : []));
        }
        if (!branches.get(row.thread)?.has(row.id)) continue;
        const original = databaseService.getMessageById(row.id);
        // Also verify authorship for notes saved before routed messages were filtered.
        if (!original || original.threadId !== row.thread || Date.parse(original.createdAt) !== row.timestamp || isOthersWords(original)) continue;
        const [entry] = conversationEntries([original]);
        if (!entry || createHash('sha256').update(entry.text).digest('hex') !== row.original) continue;
        if (entry.text !== row.text && !row.edited) continue;
        const corrected = { ...entry, text: row.text };
        if (isFollowUpEntry(corrected)) history.push(corrected);
    }
    // A cancellation or earlier nudge can live in another conversation. Keep a
    // stale plan out of the snapshot when the user reopens its original thread.
    const withdrawn = new Set<ConversationEntry>();
    const originals = new Map<ConversationEntry, string>();
    for (const msg of current.slice(-400)) {
        const [entry] = conversationEntries([msg]);
        if (entry) originals.set(entry, msg.id);
    }
    const combined = [...history, ...originals.keys()].sort((a, b) => Date.parse(a.createdAt ?? '') - Date.parse(b.createdAt ?? ''));
    const review = assessCheckIn(combined, new Date(now), withdrawn);
    const selected = new Set(review.leads.map(lead => lead.entry));
    if (review.preference) selected.add(review.preference.entry);
    for (const row of withdrawn) {
        const id = originals.get(row);
        if (id) excluded.add(id);
    }
    const entries = history.filter(entry => selected.has(entry));
    const citations: string[] = [];
    const query = [...selected].map(e => e.text.toLowerCase()).join(' ');
    const words = new Set(query.match(/[a-z]{4,}/g));
    const common = new Set(['this', 'that', 'with', 'will', 'when', 'today', 'tomorrow', 'from', 'have', 'should', 'reviewed']);
    if (query && Array.isArray(result.knowledge)) {
        for (const hit of result.knowledge) {
            if (!safeId.test(hit.ref)) continue;
            const label = hit.title + ' / ' + hit.topic;
            const keywords = label.toLowerCase().match(/[a-z]{4,}|[\p{Script=Han}]{2,}/gu) ?? [];
            if (!keywords.some(k => !common.has(k) && (/^[a-z]/.test(k) ? words.has(k) : query.includes(k)))) continue;
            citations.push(redactSecrets(JSON.stringify({ ref: hit.ref, source: label.slice(0, 160), excerpt: hit.text.slice(0, 420) })));
            if (citations.length === 2) break;
        }
    }
    return { entries, excluded, citations, reason: review.reason, scope: result.indexed ? 'indexed' : 'markdown' };
}
