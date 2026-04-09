import * as assert from 'assert';
import * as http from 'http';
import { SseSessionManager } from '../../src/server/transport/SseSessionManager';
import { StreamableHttpSessionManager } from '../../src/server/transport/StreamableHttpSessionManager';
import { HttpMcpServer } from '../../src/server/transport/HttpServer';

// ── Session Managers ────────────────────────────────────────────

describe('SseSessionManager', () => {
    it('creates and removes sessions', () => {
        const mgr = new SseSessionManager();
        const fakeRes = { writableEnded: false, write: () => true, end: () => {} } as unknown as http.ServerResponse;
        const id = mgr.createSession(fakeRes);
        assert.ok(id);
        assert.ok(mgr.getSession(id));
        mgr.removeSession(id);
        assert.strictEqual(mgr.getSession(id), undefined);
    });

    it('closeAllSessions clears all', () => {
        const mgr = new SseSessionManager();
        const fakeRes = { writableEnded: false, write: () => true, end: () => {} } as unknown as http.ServerResponse;
        const id1 = mgr.createSession(fakeRes);
        const id2 = mgr.createSession(fakeRes);
        mgr.closeAllSessions();
        assert.strictEqual(mgr.getSession(id1), undefined);
        assert.strictEqual(mgr.getSession(id2), undefined);
    });
});

describe('StreamableHttpSessionManager', () => {
    it('creates and removes sessions', () => {
        const mgr = new StreamableHttpSessionManager();
        const id = mgr.createSession();
        assert.ok(id);
        assert.ok(mgr.getSession(id));
        mgr.removeSession(id);
        assert.strictEqual(mgr.getSession(id), undefined);
    });
});

// ── HTTP Server ─────────────────────────────────────────────────

describe('HttpMcpServer', () => {
    let server: HttpMcpServer;
    const PORT = 39170; // unique port for tests

    beforeEach(async () => {
        const sseMgr = new SseSessionManager();
        const streamMgr = new StreamableHttpSessionManager();
        server = new HttpMcpServer(sseMgr, streamMgr, async (body, _proto) => {
            const req = JSON.parse(body);
            if (req.method === 'initialize') {
                return JSON.stringify({
                    jsonrpc: '2.0',
                    id: req.id,
                    result: {
                        protocolVersion: '2025-03-26',
                        serverInfo: { name: 'test', version: '1.0.0' },
                        capabilities: { tools: { listChanged: false } },
                    },
                });
            }
            if (req.method === 'ping') {
                return JSON.stringify({ jsonrpc: '2.0', id: req.id, result: {} });
            }
            return null;
        });
        await server.start('127.0.0.1', PORT);
    });

    afterEach(() => {
        server.stop();
    });

    function post(path: string, body: string, headers?: Record<string, string>): Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }> {
        return new Promise((resolve, reject) => {
            const req = http.request({ hostname: '127.0.0.1', port: PORT, path, method: 'POST', headers: { 'Content-Type': 'application/json', ...headers } }, res => {
                const chunks: Buffer[] = [];
                res.on('data', (c: Buffer) => chunks.push(c));
                res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString(), headers: res.headers }));
            });
            req.on('error', reject);
            req.end(body);
        });
    }

    it('responds to initialize on streamable-http', async () => {
        const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
        const res = await post('/index-mcp/streamable-http', body);
        assert.strictEqual(res.status, 200);
        const parsed = JSON.parse(res.body);
        assert.ok(parsed.result);
        assert.strictEqual(parsed.result.protocolVersion, '2025-03-26');
        assert.ok(res.headers['mcp-session-id']);
    });

    it('responds to ping with session', async () => {
        // First initialize to get session ID
        const initBody = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
        const initRes = await post('/index-mcp/streamable-http', initBody);
        const sessionId = initRes.headers['mcp-session-id'] as string;
        assert.ok(sessionId);

        // Ping with session
        const pingBody = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'ping' });
        const pingRes = await post('/index-mcp/streamable-http', pingBody, { 'Mcp-Session-Id': sessionId });
        assert.strictEqual(pingRes.status, 200);
        const parsed = JSON.parse(pingRes.body);
        assert.deepStrictEqual(parsed.result, {});
    });

    it('rejects streamable-http without session', async () => {
        const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' });
        const res = await post('/index-mcp/streamable-http', body);
        assert.strictEqual(res.status, 400); // missing session
    });

    it('handles stateless legacy POST', async () => {
        const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
        const res = await post('/index-mcp', body);
        assert.strictEqual(res.status, 200);
        const parsed = JSON.parse(res.body);
        assert.ok(parsed.result);
    });

    it('returns 404 for unknown paths', async () => {
        const res = await post('/unknown', '{}');
        assert.strictEqual(res.status, 404);
    });
});
