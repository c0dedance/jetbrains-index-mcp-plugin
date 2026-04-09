const MAX_CACHE_SIZE = 20;
const TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHED_ITEMS = 5000;

export const MAX_PAGE_SIZE = 500;

interface CursorEntry {
    items: unknown[];
    createdAt: number;
    lastAccessedAt: number;
    pageSize: number;
}

export interface PaginationPage {
    items: unknown[];
    offset: number;
    pageSize: number;
    hasMore: boolean;
    nextCursor?: string;
    stale: boolean;
}

export type GetPageResult =
    | { ok: true; page: PaginationPage }
    | { ok: false; message: string };

let cursorCounter = 0;
const cache = new Map<string, CursorEntry>();

export function createCursor(items: unknown[], pageSize: number): { firstPage: PaginationPage; cursor?: string } {
    const capped = items.slice(0, MAX_CACHED_ITEMS);
    const page = capped.slice(0, pageSize);
    const hasMore = capped.length > pageSize;

    if (!hasMore) {
        return { firstPage: { items: page, offset: 0, pageSize, hasMore: false, stale: false } };
    }

    const id = `c${++cursorCounter}`;
    evictIfNeeded();
    cache.set(id, { items: capped, createdAt: Date.now(), lastAccessedAt: Date.now(), pageSize });

    const nextCursor = encodeCursor(id, pageSize, pageSize);

    return {
        firstPage: { items: page, offset: 0, pageSize, hasMore: true, nextCursor, stale: false },
    };
}

export function getPage(cursorToken: string, explicitPageSize?: number): GetPageResult {
    const decoded = decodeCursor(cursorToken);
    if (!decoded) {
        return { ok: false, message: 'Invalid cursor token' };
    }
    const { entryId, offset, pageSize: embeddedPageSize } = decoded;
    const entry = cache.get(entryId);
    if (!entry) {
        return { ok: false, message: 'Cursor expired or not found' };
    }

    if (Date.now() - entry.lastAccessedAt > TTL_MS) {
        cache.delete(entryId);
        return { ok: false, message: 'Cursor expired' };
    }

    entry.lastAccessedAt = Date.now();

    const ps = explicitPageSize ?? embeddedPageSize;
    const page = entry.items.slice(offset, offset + ps);
    const hasMore = offset + ps < entry.items.length;
    const nextCursor = hasMore ? encodeCursor(entryId, offset + ps, ps) : undefined;

    return {
        ok: true,
        page: { items: page, offset, pageSize: ps, hasMore, nextCursor, stale: false },
    };
}

function encodeCursor(id: string, offset: number, pageSize: number): string {
    return Buffer.from(`${id}:${offset}:${pageSize}`).toString('base64url');
}

function decodeCursor(token: string): { entryId: string; offset: number; pageSize: number } | null {
    try {
        const decoded = Buffer.from(token, 'base64url').toString('utf-8');
        const parts = decoded.split(':');
        if (parts.length < 3) return null;
        return { entryId: parts[0], offset: parseInt(parts[1], 10), pageSize: parseInt(parts[2], 10) };
    } catch {
        return null;
    }
}

function evictIfNeeded(): void {
    if (cache.size < MAX_CACHE_SIZE) return;
    let oldest: string | null = null;
    let oldestTime = Infinity;
    for (const [k, v] of cache) {
        if (v.lastAccessedAt < oldestTime) {
            oldestTime = v.lastAccessedAt;
            oldest = k;
        }
    }
    if (oldest) cache.delete(oldest);
}
