import * as crypto from 'crypto';

interface StreamableSession {
    id: string;
    createdAt: number;
}

export class StreamableHttpSessionManager {
    private sessions = new Map<string, StreamableSession>();

    createSession(): string {
        const id = crypto.randomUUID();
        this.sessions.set(id, { id, createdAt: Date.now() });
        return id;
    }

    getSession(id: string): StreamableSession | undefined {
        return this.sessions.get(id);
    }

    removeSession(id: string): void {
        this.sessions.delete(id);
    }

    closeAllSessions(): void {
        this.sessions.clear();
    }
}
