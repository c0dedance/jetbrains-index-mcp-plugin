import * as http from 'http';
import * as McpConstants from '../../constants/McpConstants';
import { SseSessionManager } from './SseSessionManager';
import { StreamableHttpSessionManager } from './StreamableHttpSessionManager';
import { createJsonRpcError } from '../models/JsonRpcModels';

type JsonRpcRequestHandler = (body: string, protocolVersion: string) => Promise<string | null>;

export class HttpMcpServer {
    private server: http.Server | null = null;
    private readonly sseSessionManager: SseSessionManager;
    private readonly streamableSessionManager: StreamableHttpSessionManager;
    private readonly handleJsonRpc: JsonRpcRequestHandler;

    constructor(
        sseSessionManager: SseSessionManager,
        streamableSessionManager: StreamableHttpSessionManager,
        handler: JsonRpcRequestHandler,
    ) {
        this.sseSessionManager = sseSessionManager;
        this.streamableSessionManager = streamableSessionManager;
        this.handleJsonRpc = handler;
    }

    async start(host: string, port: number): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            this.server = http.createServer((req, res) => {
                this.route(req, res).catch(err => {
                    console.error('[MCP] Unhandled error in route', err);
                    if (!res.writableEnded) {
                        res.writeHead(500);
                        res.end(JSON.stringify(createJsonRpcError(null, -32603, 'Internal server error')));
                    }
                });
            });
            this.server.on('error', (err: NodeJS.ErrnoException) => {
                if (err.code === 'EADDRINUSE') {
                    reject(new Error(`Port ${port} is already in use`));
                } else {
                    reject(err);
                }
            });
            this.server.listen(port, host, () => {
                console.log(`[MCP] Server started on http://${host}:${port}`);
                resolve();
            });
        });
    }

    stop(): void {
        if (this.server) {
            this.server.close();
            this.server = null;
            this.sseSessionManager.closeAllSessions();
            this.streamableSessionManager.closeAllSessions();
            console.log('[MCP] Server stopped');
        }
    }

    isRunning(): boolean {
        return this.server !== null && this.server.listening;
    }

    // ── routing ─────────────────────────────────────────────────────

    private async route(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
        const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
        const pathname = url.pathname;
        const method = (req.method ?? 'GET').toUpperCase();

        if (method === 'OPTIONS') {
            this.handleCorsPreflight(req, res);
            return;
        }

        if (pathname === McpConstants.STREAMABLE_HTTP_ENDPOINT_PATH) {
            if (method === 'POST') {
                await this.handleStreamablePost(req, res);
            } else if (method === 'GET') {
                if (!this.validateOrigin(req, res)) return;
                res.setHeader('Allow', 'POST, DELETE');
                res.writeHead(405);
                res.end();
            } else if (method === 'DELETE') {
                await this.handleStreamableDelete(req, res);
            } else {
                res.writeHead(405);
                res.end();
            }
            return;
        }

        if (pathname === McpConstants.SSE_ENDPOINT_PATH) {
            if (method === 'GET') {
                await this.handleSseConnect(req, res);
            } else if (method === 'POST') {
                await this.handleLegacyPost(req, res, url);
            } else {
                res.writeHead(405);
                res.end();
            }
            return;
        }

        if (pathname === McpConstants.MCP_ENDPOINT_PATH) {
            if (method === 'POST') {
                await this.handleLegacyPost(req, res, url);
            } else {
                res.writeHead(405);
                res.end();
            }
            return;
        }

        res.writeHead(404);
        res.end('Not found');
    }

    // ── Streamable HTTP (MCP 2025-03-26) ───────────────────────────

    private async handleStreamablePost(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
        if (!this.validateOrigin(req, res)) return;

        const body = await readBody(req);
        if (!body) {
            this.respondJson(res, 400, createJsonRpcError(null, -32700, 'Empty request body'));
            return;
        }

        let parsed: Record<string, unknown>;
        try {
            parsed = JSON.parse(body);
        } catch {
            this.respondJson(res, 400, createJsonRpcError(null, -32700, 'Parse error'));
            return;
        }

        if (Array.isArray(parsed)) {
            await this.handleStreamableBatch(req, res, parsed as Record<string, unknown>[]);
            return;
        }

        const method = parsed['method'] as string | undefined;
        const hasId = parsed['id'] !== undefined && parsed['id'] !== null;

        if (method === 'initialize') {
            await this.handleStreamableInitialize(res, body);
            return;
        }

        if (!this.validateStreamableSession(req, res, parsed['id'])) return;

        if (!method && (parsed['result'] !== undefined || parsed['error'] !== undefined)) {
            res.writeHead(202);
            res.end();
            return;
        }

        if (!hasId) {
            try { await this.handleJsonRpc(body, McpConstants.STREAMABLE_HTTP_MCP_PROTOCOL_VERSION); } catch { /* ignore */ }
            res.writeHead(202);
            res.end();
            return;
        }

        try {
            const response = await this.handleJsonRpc(body, McpConstants.STREAMABLE_HTTP_MCP_PROTOCOL_VERSION);
            if (response) {
                this.respondRaw(res, 200, response);
            } else {
                res.writeHead(202);
                res.end();
            }
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'Internal error';
            this.respondJson(res, 200, createJsonRpcError(parsed['id'] as string | number | null, -32603, msg));
        }
    }

    private async handleStreamableBatch(req: http.IncomingMessage, res: http.ServerResponse, batch: Record<string, unknown>[]): Promise<void> {
        if (batch.length === 0) {
            this.respondJson(res, 400, createJsonRpcError(null, -32600, 'Batch must not be empty'));
            return;
        }
        if (batch.some(m => m['method'] === 'initialize')) {
            this.respondJson(res, 400, createJsonRpcError(null, -32600, 'Initialize must not be batched'));
            return;
        }
        if (!this.validateStreamableSession(req, res, null)) return;

        const responses: unknown[] = [];
        for (const message of batch) {
            const hasId = message['id'] !== undefined && message['id'] !== null;
            try {
                const r = await this.handleJsonRpc(JSON.stringify(message), McpConstants.STREAMABLE_HTTP_MCP_PROTOCOL_VERSION);
                if (hasId && r) {
                    responses.push(JSON.parse(r));
                }
            } catch { /* skip */ }
        }

        if (responses.length === 0) {
            res.writeHead(202);
            res.end();
        } else {
            this.respondRaw(res, 200, JSON.stringify(responses));
        }
    }

    private async handleStreamableInitialize(res: http.ServerResponse, body: string): Promise<void> {
        try {
            const response = await this.handleJsonRpc(body, McpConstants.STREAMABLE_HTTP_MCP_PROTOCOL_VERSION);
            if (response) {
                const parsed = JSON.parse(response);
                if (parsed.result) {
                    const sessionId = this.streamableSessionManager.createSession();
                    res.setHeader(McpConstants.MCP_SESSION_ID_HEADER, sessionId);
                }
                this.respondRaw(res, 200, response);
            } else {
                res.writeHead(500);
                res.end();
            }
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'Internal error';
            this.respondJson(res, 200, createJsonRpcError(null, -32603, msg));
        }
    }

    private async handleStreamableDelete(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
        if (!this.validateOrigin(req, res)) return;
        const sessionId = req.headers[McpConstants.MCP_SESSION_ID_HEADER.toLowerCase()] as string | undefined;
        if (!sessionId) {
            this.respondJson(res, 400, createJsonRpcError(null, -32600, `Missing ${McpConstants.MCP_SESSION_ID_HEADER}`));
            return;
        }
        if (!this.streamableSessionManager.getSession(sessionId)) {
            this.respondJson(res, 404, createJsonRpcError(null, -32600, 'Session not found'));
            return;
        }
        this.streamableSessionManager.removeSession(sessionId);
        res.writeHead(200);
        res.end();
    }

    // ── Legacy SSE (MCP 2024-11-05) ────────────────────────────────

    private async handleSseConnect(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
        if (!this.validateOrigin(req, res)) return;

        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
        });

        const sessionId = this.sseSessionManager.createSession(res);
        const endpointPath = `${McpConstants.MCP_ENDPOINT_PATH}?${McpConstants.SESSION_ID_PARAM}=${sessionId}`;
        res.write(`event: endpoint\ndata: ${endpointPath}\n\n`);

        req.on('close', () => {
            this.sseSessionManager.removeSession(sessionId);
        });
    }

    private async handleLegacyPost(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<void> {
        if (!this.validateOrigin(req, res)) return;
        const body = await readBody(req);
        if (!body) {
            this.respondJson(res, 200, createJsonRpcError(null, -32700, 'Empty request body'));
            return;
        }

        const sessionId = url.searchParams.get(McpConstants.SESSION_ID_PARAM);

        if (!sessionId) {
            // Stateless mode
            try {
                const response = await this.handleJsonRpc(body, McpConstants.LEGACY_MCP_PROTOCOL_VERSION);
                if (response) {
                    this.respondRaw(res, 200, response);
                } else {
                    res.writeHead(202);
                    res.end();
                }
            } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : 'Internal error';
                this.respondJson(res, 200, createJsonRpcError(null, -32603, msg));
            }
            return;
        }

        // SSE transport mode
        const session = this.sseSessionManager.getSession(sessionId);
        if (!session) {
            res.writeHead(404);
            res.end(`Session not found: ${sessionId}`);
            return;
        }

        res.writeHead(202);
        res.end();

        try {
            const response = await this.handleJsonRpc(body, McpConstants.LEGACY_MCP_PROTOCOL_VERSION);
            if (response) {
                this.sseSessionManager.sendEvent(sessionId, 'message', response);
            }
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'Internal error';
            this.sseSessionManager.sendEvent(sessionId, 'message', JSON.stringify(createJsonRpcError(null, -32603, msg)));
        }
    }

    // ── CORS ────────────────────────────────────────────────────────

    private handleCorsPreflight(req: http.IncomingMessage, res: http.ServerResponse): void {
        const origin = req.headers['origin'];
        if (!origin || !this.isAllowedOrigin(origin)) {
            res.writeHead(403);
            res.end('Origin not allowed');
            return;
        }
        res.writeHead(204, {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': `Content-Type, Accept, ${McpConstants.MCP_SESSION_ID_HEADER}`,
            'Access-Control-Expose-Headers': McpConstants.MCP_SESSION_ID_HEADER,
            'Vary': 'Origin',
        });
        res.end();
    }

    private validateOrigin(req: http.IncomingMessage, res: http.ServerResponse): boolean {
        const origin = req.headers['origin'];
        if (!origin) return true;
        if (this.isAllowedOrigin(origin)) {
            res.setHeader('Access-Control-Allow-Origin', origin);
            res.setHeader('Access-Control-Expose-Headers', McpConstants.MCP_SESSION_ID_HEADER);
            res.setHeader('Vary', 'Origin');
            return true;
        }
        res.writeHead(403);
        res.end('Origin not allowed');
        return false;
    }

    private validateStreamableSession(req: http.IncomingMessage, res: http.ServerResponse, requestId: unknown): boolean {
        const sessionId = req.headers[McpConstants.MCP_SESSION_ID_HEADER.toLowerCase()] as string | undefined;
        if (!sessionId) {
            this.respondJson(res, 400, createJsonRpcError(requestId as string | number | null, -32600, `Missing ${McpConstants.MCP_SESSION_ID_HEADER}`));
            return false;
        }
        if (!this.streamableSessionManager.getSession(sessionId)) {
            this.respondJson(res, 404, createJsonRpcError(requestId as string | number | null, -32600, 'Session not found'));
            return false;
        }
        return true;
    }

    private isAllowedOrigin(origin: string): boolean {
        try {
            const u = new URL(origin);
            const scheme = u.protocol.replace(':', '');
            const host = u.hostname.replace(/^\[|]$/g, '');
            return ['http', 'https'].includes(scheme) && ['127.0.0.1', 'localhost', '::1'].includes(host);
        } catch {
            return false;
        }
    }

    // ── Helpers ─────────────────────────────────────────────────────

    private respondJson(res: http.ServerResponse, statusCode: number, body: unknown): void {
        const payload = JSON.stringify(body);
        res.writeHead(statusCode, { 'Content-Type': 'application/json' });
        res.end(payload);
    }

    private respondRaw(res: http.ServerResponse, statusCode: number, body: string): void {
        res.writeHead(statusCode, { 'Content-Type': 'application/json' });
        res.end(body);
    }
}

function readBody(req: http.IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
        req.on('error', reject);
    });
}
