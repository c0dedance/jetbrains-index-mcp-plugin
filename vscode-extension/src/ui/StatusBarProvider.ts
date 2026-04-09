import * as vscode from 'vscode';

export class StatusBarProvider {
    private item: vscode.StatusBarItem;

    constructor() {
        this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
        this.item.command = 'indexMcp.copyServerUrl';
    }

    updateRunning(port: number): void {
        this.item.text = `$(server) MCP :${port}`;
        this.item.tooltip = `Index MCP Server running on port ${port}. Click to copy URL.`;
        this.item.backgroundColor = undefined;
        this.item.show();
    }

    updateStopped(): void {
        this.item.text = '$(server) MCP Stopped';
        this.item.tooltip = 'Index MCP Server is stopped.';
        this.item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
        this.item.show();
    }

    updateError(message: string): void {
        this.item.text = '$(error) MCP Error';
        this.item.tooltip = `Index MCP Server error: ${message}`;
        this.item.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
        this.item.show();
    }

    dispose(): void {
        this.item.dispose();
    }
}
