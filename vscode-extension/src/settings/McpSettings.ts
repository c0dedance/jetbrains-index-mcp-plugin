import * as vscode from 'vscode';
import * as McpConstants from '../constants/McpConstants';

export function getServerPort(): number {
    return vscode.workspace.getConfiguration('indexMcp').get('serverPort') ?? McpConstants.DEFAULT_SERVER_PORT;
}

export function getServerHost(): string {
    return vscode.workspace.getConfiguration('indexMcp').get('serverHost') ?? McpConstants.DEFAULT_SERVER_HOST;
}

export function getDisabledTools(): Set<string> {
    const list: string[] = vscode.workspace.getConfiguration('indexMcp').get('disabledTools') ?? [];
    return new Set(list);
}

export function getMaxHistorySize(): number {
    return vscode.workspace.getConfiguration('indexMcp').get('maxHistorySize') ?? 100;
}

export function isToolEnabled(toolName: string): boolean {
    return !getDisabledTools().has(toolName);
}
