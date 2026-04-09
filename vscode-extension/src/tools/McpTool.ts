import * as vscode from 'vscode';
import { ToolCallResult } from '../server/models/McpModels';

export interface McpTool {
    readonly name: string;
    readonly description: string;
    readonly inputSchema: Record<string, unknown>;
    execute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult>;
}
