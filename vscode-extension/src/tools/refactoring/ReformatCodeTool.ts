import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { FormatResult } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class ReformatCodeTool extends AbstractMcpTool {
    readonly name = ToolNames.REFORMAT_CODE;
    readonly description =
        'Reformat code using the configured formatter (Prettier, ESLint, etc.). ' +
        'Requires a formatting extension for the file language.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file('File path relative to project root.')
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const file = this.getString(args, 'file');
        if (!file) return this.createErrorResult('Missing required parameter: file');

        const uri = this.resolveFileUri(folder, file);
        if (!uri) return this.createErrorResult(`File not found: ${file}`);

        const doc = await this.openDocument(uri);

        const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>(
            'vscode.executeFormatDocumentProvider',
            doc.uri,
            { tabSize: 4, insertSpaces: true } as vscode.FormattingOptions,
        );

        if (!edits || edits.length === 0) {
            return this.createJsonResult<FormatResult>({
                formatted: true,
                file: this.getRelativePath(folder, uri),
                message: 'File already formatted or no formatter available.',
            });
        }

        const edit = new vscode.WorkspaceEdit();
        for (const e of edits) {
            edit.replace(doc.uri, e.range, e.newText);
        }
        const applied = await vscode.workspace.applyEdit(edit);
        if (applied) {
            await doc.save();
        }

        return this.createJsonResult<FormatResult>({
            formatted: applied,
            file: this.getRelativePath(folder, uri),
            message: applied
                ? `Formatted ${file} (${edits.length} edit(s) applied).`
                : 'Failed to apply formatting.',
        });
    }
}
