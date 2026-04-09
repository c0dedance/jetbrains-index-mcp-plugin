import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { ReadFileResult } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class ReadFileTool extends AbstractMcpTool {
    readonly name = ToolNames.READ_FILE;
    readonly description =
        'Read file content by path. Returns the file text, line count, and detected language.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file('File path relative to project root.')
        .intProperty('startLine', 'First line to read (1-based). Omit to start from beginning.')
        .intProperty('endLine', 'Last line to read (1-based, inclusive). Omit to read to end.')
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const file = this.getString(args, 'file');
        if (!file) return this.createErrorResult('Missing required parameter: file');

        const uri = this.resolveFileUri(folder, file);
        if (!uri) return this.createErrorResult(`File not found: ${file}`);

        const doc = await this.openDocument(uri);
        const startLine = this.getNumber(args, 'startLine');
        const endLine = this.getNumber(args, 'endLine');

        let content: string;
        if (startLine !== undefined || endLine !== undefined) {
            const s = Math.max(0, (startLine ?? 1) - 1);
            const e = Math.min(doc.lineCount, endLine ?? doc.lineCount);
            const range = new vscode.Range(s, 0, e, 0);
            content = doc.getText(range);
        } else {
            content = doc.getText();
        }

        const result: ReadFileResult = {
            file: this.getRelativePath(folder, uri),
            content,
            lineCount: doc.lineCount,
            language: doc.languageId,
        };
        return this.createJsonResult(result);
    }
}
