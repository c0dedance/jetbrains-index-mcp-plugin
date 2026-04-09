import * as vscode from 'vscode';
import * as McpConstants from '../constants/McpConstants';
import { ToolRegistry } from '../tools/ToolRegistry';
import { JsonRpcHandler } from './JsonRpcHandler';
import { HttpMcpServer } from './transport/HttpServer';
import { SseSessionManager } from './transport/SseSessionManager';
import { StreamableHttpSessionManager } from './transport/StreamableHttpSessionManager';
import { getServerPort, getServerHost } from '../settings/McpSettings';

export class McpServerService {
    private readonly toolRegistry: ToolRegistry;
    private readonly jsonRpcHandler: JsonRpcHandler;
    private readonly sseSessionManager: SseSessionManager;
    private readonly streamableSessionManager: StreamableHttpSessionManager;
    private httpServer: HttpMcpServer | null = null;
    private serverError: string | undefined;

    private readonly _onStatusChange = new vscode.EventEmitter<void>();
    readonly onStatusChange = this._onStatusChange.event;

    constructor() {
        this.toolRegistry = new ToolRegistry();
        this.jsonRpcHandler = new JsonRpcHandler(this.toolRegistry);
        this.sseSessionManager = new SseSessionManager();
        this.streamableSessionManager = new StreamableHttpSessionManager();
    }

    async initialize(): Promise<void> {
        this.toolRegistry.registerBuiltInTools();
        const port = getServerPort();
        const host = getServerHost();
        await this.startServer(host, port);
    }

    async startServer(host: string, port: number): Promise<boolean> {
        this.stopServer();

        this.httpServer = new HttpMcpServer(
            this.sseSessionManager,
            this.streamableSessionManager,
            (body, proto) => this.jsonRpcHandler.handleRequest(body, proto),
        );

        try {
            await this.httpServer.start(host, port);
            this.serverError = undefined;
            console.log(`[MCP] Server started on ${host}:${port}`);
            this._onStatusChange.fire();
            return true;
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'Unknown error';
            this.serverError = msg;
            this.httpServer = null;
            console.error(`[MCP] Failed to start server: ${msg}`);
            vscode.window.showErrorMessage(`Index MCP Server failed to start: ${msg}`);
            this._onStatusChange.fire();
            return false;
        }
    }

    stopServer(): void {
        if (this.httpServer) {
            this.httpServer.stop();
            this.httpServer = null;
            this._onStatusChange.fire();
        }
    }

    async restartServer(): Promise<boolean> {
        const port = getServerPort();
        const host = getServerHost();
        return this.startServer(host, port);
    }

    isRunning(): boolean {
        return this.httpServer?.isRunning() === true;
    }

    getError(): string | undefined {
        return this.serverError;
    }

    getServerUrl(): string | undefined {
        if (!this.isRunning()) return undefined;
        const port = getServerPort();
        const host = getServerHost();
        return `http://${host}:${port}${McpConstants.STREAMABLE_HTTP_ENDPOINT_PATH}`;
    }

    getToolCount(): number {
        return this.toolRegistry.getAllTools().length;
    }

    getToolRegistry(): ToolRegistry {
        return this.toolRegistry;
    }

    dispose(): void {
        this.stopServer();
        this.sseSessionManager.closeAllSessions();
        this.streamableSessionManager.closeAllSessions();
        this._onStatusChange.dispose();
    }
}
