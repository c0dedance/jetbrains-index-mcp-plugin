import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { FormatResult } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class OptimizeImportsTool extends AbstractMcpTool {
    readonly name = ToolNames.OPTIMIZE_IMPORTS;
    readonly description =
        'Optimize imports (remove unused, sort) without reformatting the rest of the code. ' +
        'Equivalent to the "Organize Imports" command.';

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

        const codeActions = await vscode.commands.executeCommand<vscode.CodeAction[]>(
            'vscode.executeCodeActionProvider',
            doc.uri,
            new vscode.Range(0, 0, doc.lineCount, 0),
            vscode.CodeActionKind.SourceOrganizeImports.value,
        );

        if (!codeActions || codeActions.length === 0) {
            return this.createJsonResult<FormatResult>({
                formatted: true,
                file: this.getRelativePath(folder, uri),
                message: 'Imports already organized or no organize-imports provider available.',
            });
        }

        let applied = false;
        for (const action of codeActions) {
            if (action.edit) {
                applied = await vscode.workspace.applyEdit(action.edit) || applied;
            }
        }

        if (applied) {
            await doc.save();
        }

        return this.createJsonResult<FormatResult>({
            formatted: applied,
            file: this.getRelativePath(folder, uri),
            message: applied
                ? `Optimized imports in ${file}.`
                : 'No import changes needed.',
        });
    }
}
