import * as http from 'http';
import * as crypto from 'crypto';

interface SseSession {
    id: string;
    response: http.ServerResponse;
    createdAt: number;
}

export class SseSessionManager {
    private sessions = new Map<string, SseSession>();

    createSession(res: http.ServerResponse): string {
        const id = crypto.randomUUID();
        this.sessions.set(id, { id, response: res, createdAt: Date.now() });
        return id;
    }

    getSession(id: string): SseSession | undefined {
        return this.sessions.get(id);
    }

    sendEvent(sessionId: string, event: string, data: string): boolean {
        const session = this.sessions.get(sessionId);
        if (!session || session.response.writableEnded) {
            return false;
        }
        try {
            session.response.write(`event: ${event}\ndata: ${data}\n\n`);
            return true;
        } catch {
            this.removeSession(sessionId);
            return false;
        }
    }

    removeSession(id: string): void {
        const session = this.sessions.get(id);
        if (session) {
            try {
                if (!session.response.writableEnded) {
                    session.response.end();
                }
            } catch { /* ignore */ }
            this.sessions.delete(id);
        }
    }

    closeAllSessions(): void {
        for (const id of this.sessions.keys()) {
            this.removeSession(id);
        }
    }
}
