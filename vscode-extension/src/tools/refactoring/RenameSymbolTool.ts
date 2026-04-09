import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { RenameResult } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class RenameSymbolTool extends AbstractMcpTool {
    readonly name = ToolNames.REFACTOR_RENAME;
    readonly description =
        'Rename a symbol across the project. Updates all references automatically. ' +
        'Works for any language that has a rename provider (TypeScript, Python, Java, etc.).';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file('File path relative to project root containing the symbol to rename.')
        .lineAndColumn()
        .stringProperty('newName', 'New name for the symbol.')
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const file = this.getString(args, 'file');
        const line = this.getNumber(args, 'line');
        const column = this.getNumber(args, 'column');
        const newName = this.getString(args, 'newName');

        if (!file || line === undefined || column === undefined || !newName) {
            return this.createErrorResult('Missing required parameters: file, line, column, newName');
        }

        const uri = this.resolveFileUri(folder, file);
        if (!uri) return this.createErrorResult(`File not found: ${file}`);

        const doc = await this.openDocument(uri);
        const position = this.toPosition(line, column);

        const edit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>(
            'vscode.executeDocumentRenameProvider',
            doc.uri,
            position,
            newName,
        );

        if (!edit) {
            return this.createErrorResult('Rename not available at this position. Ensure a language extension with rename support is installed.');
        }

        const affectedFiles = new Set<string>();
        for (const [entryUri] of edit.entries()) {
            affectedFiles.add(this.getRelativePath(folder, entryUri));
        }

        const applied = await vscode.workspace.applyEdit(edit);

        const result: RenameResult = {
            renamed: applied,
            affectedFiles: Array.from(affectedFiles),
            message: applied
                ? `Renamed to "${newName}" across ${affectedFiles.size} file(s).`
                : 'Failed to apply rename.',
        };
        return this.createJsonResult(result);
    }
}
