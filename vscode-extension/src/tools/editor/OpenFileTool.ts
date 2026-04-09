import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import * as ToolNames from '../../constants/ToolNames';

export class OpenFileTool extends AbstractMcpTool {
    readonly name = ToolNames.OPEN_FILE;
    readonly description =
        'Open a file in the editor with optional line/column navigation.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file('File path relative to project root.')
        .lineAndColumn()
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const file = this.getString(args, 'file');
        if (!file) return this.createErrorResult('Missing required parameter: file');

        const uri = this.resolveFileUri(folder, file);
        if (!uri) return this.createErrorResult(`File not found: ${file}`);

        const doc = await vscode.workspace.openTextDocument(uri);
        const line = this.getNumber(args, 'line');
        const column = this.getNumber(args, 'column');

        const options: vscode.TextDocumentShowOptions = {};
        if (line !== undefined) {
            const pos = this.toPosition(line, column ?? 1);
            options.selection = new vscode.Range(pos, pos);
        }

        await vscode.window.showTextDocument(doc, options);
        return this.createSuccessResult(`Opened ${file}`);
    }
}
