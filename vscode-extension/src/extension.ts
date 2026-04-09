import * as vscode from 'vscode';
import { McpServerService } from './server/McpServerService';
import { CommandHistoryService } from './history/CommandHistoryService';
import { StatusBarProvider } from './ui/StatusBarProvider';
import { StatusTreeProvider } from './ui/StatusTreeProvider';
import { HistoryTreeProvider } from './ui/HistoryTreeProvider';
import { getServerPort, getServerHost } from './settings/McpSettings';
import * as McpConstants from './constants/McpConstants';

let serverService: McpServerService | undefined;
let statusBar: StatusBarProvider | undefined;
let statusTree: StatusTreeProvider | undefined;
let historyTree: HistoryTreeProvider | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
    console.log('[MCP] Activating Index MCP Server extension');

    // History
    const historyService = new CommandHistoryService();
    CommandHistoryService.instance = historyService;
    context.subscriptions.push({ dispose: () => historyService.dispose() });

    // Server
    serverService = new McpServerService();
    context.subscriptions.push({ dispose: () => serverService?.dispose() });

    // UI — Status Bar
    statusBar = new StatusBarProvider();
    context.subscriptions.push(statusBar);

    // UI — Tree Views
    statusTree = new StatusTreeProvider();
    vscode.window.registerTreeDataProvider('indexMcp.status', statusTree);
    context.subscriptions.push(statusTree);

    historyTree = new HistoryTreeProvider(historyService);
    vscode.window.registerTreeDataProvider('indexMcp.history', historyTree);
    context.subscriptions.push(historyTree);

    // Listen for status changes
    serverService.onStatusChange(() => updateUI());

    // Commands
    context.subscriptions.push(
        vscode.commands.registerCommand('indexMcp.startServer', async () => {
            await serverService?.startServer(getServerHost(), getServerPort());
        }),
        vscode.commands.registerCommand('indexMcp.stopServer', () => {
            serverService?.stopServer();
            updateUI();
        }),
        vscode.commands.registerCommand('indexMcp.restartServer', async () => {
            await serverService?.restartServer();
        }),
        vscode.commands.registerCommand('indexMcp.copyServerUrl', () => {
            const url = serverService?.getServerUrl();
            if (url) {
                vscode.env.clipboard.writeText(url);
                vscode.window.showInformationMessage(`Copied MCP URL: ${url}`);
            } else {
                vscode.window.showWarningMessage('MCP server is not running.');
            }
        }),
        vscode.commands.registerCommand('indexMcp.clearHistory', () => {
            historyService.clear();
            vscode.window.showInformationMessage('Command history cleared.');
        }),
    );

    // React to config changes
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('indexMcp.serverPort') || e.affectsConfiguration('indexMcp.serverHost')) {
                serverService?.restartServer();
            }
        }),
    );

    // Start
    await serverService.initialize();
    updateUI();

    console.log('[MCP] Index MCP Server extension activated');
}

function updateUI(): void {
    if (!serverService || !statusBar || !statusTree) return;

    const running = serverService.isRunning();
    const error = serverService.getError();
    const port = getServerPort();

    if (error) {
        statusBar.updateError(error);
    } else if (running) {
        statusBar.updateRunning(port);
    } else {
        statusBar.updateStopped();
    }

    statusTree.update({
        running,
        port,
        host: getServerHost(),
        url: serverService.getServerUrl(),
        toolCount: serverService.getToolCount(),
        error,
    });
}

export function deactivate(): void {
    console.log('[MCP] Deactivating Index MCP Server extension');
    serverService?.dispose();
    serverService = undefined;
}
