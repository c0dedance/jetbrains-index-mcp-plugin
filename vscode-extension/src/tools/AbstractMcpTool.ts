import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { McpTool } from './McpTool';
import { ToolCallResult, ContentBlock } from '../server/models/McpModels';

export abstract class AbstractMcpTool implements McpTool {
    abstract readonly name: string;
    abstract readonly description: string;
    abstract readonly inputSchema: Record<string, unknown>;

    abstract doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult>;

    async execute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        return this.doExecute(folder, args);
    }

    // ── File resolution ─────────────────────────────────────────

    protected resolveFileUri(folder: vscode.WorkspaceFolder, filePath: string): vscode.Uri | undefined {
        if (path.isAbsolute(filePath)) {
            if (filePath.startsWith(folder.uri.fsPath)) {
                return vscode.Uri.file(filePath);
            }
            return undefined;
        }
        const absolute = path.join(folder.uri.fsPath, filePath);
        if (fs.existsSync(absolute)) {
            return vscode.Uri.file(absolute);
        }
        return undefined;
    }

    protected getRelativePath(folder: vscode.WorkspaceFolder, uri: vscode.Uri): string {
        return path.relative(folder.uri.fsPath, uri.fsPath);
    }

    protected toPosition(line: number, column: number): vscode.Position {
        return new vscode.Position(Math.max(0, line - 1), Math.max(0, column - 1));
    }

    // ── Document helpers ────────────────────────────────────────

    protected async openDocument(uri: vscode.Uri): Promise<vscode.TextDocument> {
        return vscode.workspace.openTextDocument(uri);
    }

    protected getLineText(doc: vscode.TextDocument, line: number): string {
        const idx = line - 1;
        if (idx < 0 || idx >= doc.lineCount) return '';
        return doc.lineAt(idx).text;
    }

    // ── Result helpers ──────────────────────────────────────────

    protected createSuccessResult(text: string): ToolCallResult {
        return { content: [{ type: 'text', text }], isError: false };
    }

    protected createErrorResult(message: string): ToolCallResult {
        return { content: [{ type: 'text', text: message }], isError: true };
    }

    protected createJsonResult<T>(data: T): ToolCallResult {
        return { content: [{ type: 'text', text: JSON.stringify(data) }], isError: false };
    }

    // ── Param helpers ───────────────────────────────────────────

    protected getString(args: Record<string, unknown>, key: string): string | undefined {
        const v = args[key];
        return typeof v === 'string' ? v : undefined;
    }

    protected getNumber(args: Record<string, unknown>, key: string): number | undefined {
        const v = args[key];
        return typeof v === 'number' ? v : undefined;
    }

    protected getBoolean(args: Record<string, unknown>, key: string): boolean | undefined {
        const v = args[key];
        return typeof v === 'boolean' ? v : undefined;
    }
}
