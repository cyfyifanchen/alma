import { conversationBlocks, type ConversationEntry } from '../conversationFile';
import { databaseService } from '../database-sqlite';
import { redactSecrets } from '../tools/secretRedaction';
import { assessCheckIn, type CheckInReason } from './checkInMemory';
import { recallEverOS, type Recall } from './everos';
import { isOthersWords } from './othersWords';

export type CheckInPreview = {
    reason: CheckInReason | 'unavailable' | 'disabled' | 'no-main';
    scope: 'chat' | 'markdown' | 'indexed' | 'unavailable';
    checkedAt: string;
    sources: {
        kind: 'plan' | 'preference' | 'reference';
        origin: 'chat' | 'memory' | 'knowledge';
        text: string;
        at?: string;
        label?: string;
    }[];
};

type Main = () => string | null | undefined;
type Rows = Parameters<typeof conversationBlocks>[0];

export function checkInSettings() {
    const memory = JSON.parse(databaseService.getSettings()?.settingsData || '{}').memory;
    return { plansOnly: memory?.checkInPlansOnly === true, enabled: memory?.enabled !== false };
}

export function noPlan(reason: CheckInPreview['reason']): CheckInPreview {
    return { reason, scope: reason === 'unavailable' ? 'unavailable' : 'chat', checkedAt: new Date().toISOString(), sources: [] };
}

/** Metadata comes from the actual selection, never from a model explanation.
 * The full chat, file paths, row IDs and rejected evidence stay off the wire. */
export function checkInPlan(messages: Rows, recalled?: Recall, now = new Date()): CheckInPreview {
    const earlier = new Set(recalled?.entries);
    const own = messages.filter(m => !isOthersWords(m));
    const review = assessCheckIn(conversationBlocks(own, recalled?.entries), now);
    const reason =
        recalled?.scope === 'unavailable'
            ? 'unavailable'
            : recalled?.reason === 'unanswered'
              ? 'unanswered'
              : review.reason === 'ready'
                ? 'ready'
                : recalled?.reason && recalled.reason !== 'ready'
                  ? recalled.reason
                  : review.reason;
    const preview: CheckInPreview = { reason, scope: recalled?.scope ?? 'chat', checkedAt: now.toISOString(), sources: [] };
    if (reason !== 'ready') return preview;
    const add = (entry: ConversationEntry, kind: 'plan' | 'preference', label?: string) => {
        preview.sources.push({
            kind,
            origin: earlier.has(entry) ? 'memory' : 'chat',
            at: entry.createdAt || undefined,
            label,
            text: redactSecrets(entry.text).slice(0, 500),
        });
    };
    for (const lead of review.leads) add(lead.entry, 'plan', lead.label);
    if (review.preference) add(review.preference.entry, 'preference');
    for (const row of recalled?.citations.slice(0, 2) ?? []) {
        try {
            const hit = JSON.parse(row);
            if (typeof hit?.source !== 'string' || typeof hit.excerpt !== 'string') continue;
            preview.sources.push({
                kind: 'reference',
                origin: 'knowledge',
                label: redactSecrets(hit.source).slice(0, 160),
                text: redactSecrets(hit.excerpt).slice(0, 420),
            });
        } catch {
            // Omit a malformed citation. Never substitute an unparsed row.
        }
    }
    return preview;
}

export async function syncCheckInMemory(thread: string, dataDir: string): Promise<Recall | undefined> {
    if (!process.env.ALMA_EVEROS_OWNER) return;
    try {
        return await recallEverOS(thread, dataDir);
    } catch {
        console.warn('[CronService] EverOS unavailable, using the current conversation only');
        return { scope: 'unavailable', entries: [], excluded: new Set(), citations: [] };
    }
}

/** Explicit preview performs the normal opt-in local memory sync. It never
 * creates a snapshot, starts a generation, opens a cron run or sends a message. */
export async function previewCheckIn(main: Main, dataDir: string): Promise<CheckInPreview> {
    const id = main();
    if (!id) return noPlan('no-main');
    const thread = databaseService.getThreadById(id);
    if (!thread || thread.isIncognito || thread.metadata?.botId || !checkInSettings().enabled) return noPlan('disabled');
    const recalled = await syncCheckInMemory(id, dataDir);
    const live = databaseService.getThreadById(id);
    if (main() !== id || !live || live.isIncognito || live.metadata?.botId || live.workspaceId !== thread.workspaceId || !checkInSettings().enabled) {
        return noPlan('disabled');
    }
    const messages = databaseService.getActivePathMessages(id).filter(m => !recalled?.excluded.has(m.id));
    return checkInPlan(messages, recalled);
}
