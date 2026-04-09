import * as vscode from 'vscode';
import * as path from 'path';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { MoveFileResult } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class MoveFileTool extends AbstractMcpTool {
    readonly name = ToolNames.MOVE_FILE;
    readonly description =
        'Move a file to a new directory. Uses WorkspaceEdit.renameFile which triggers ' +
        'reference updates from language extensions that support it.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file('Current file path relative to project root.')
        .stringProperty('targetDirectory', 'Target directory path relative to project root.')
        .boolProperty('updateReferences', 'Whether to update references. Default: true.')
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const file = this.getString(args, 'file');
        const targetDir = this.getString(args, 'targetDirectory');
        if (!file || !targetDir) {
            return this.createErrorResult('Missing required parameters: file, targetDirectory');
        }

        const oldUri = this.resolveFileUri(folder, file);
        if (!oldUri) return this.createErrorResult(`File not found: ${file}`);

        const fileName = path.basename(oldUri.fsPath);
        const newDirPath = path.isAbsolute(targetDir)
            ? targetDir
            : path.join(folder.uri.fsPath, targetDir);
        const newUri = vscode.Uri.file(path.join(newDirPath, fileName));

        const edit = new vscode.WorkspaceEdit();
        edit.renameFile(oldUri, newUri, { overwrite: false, ignoreIfExists: false });

        const applied = await vscode.workspace.applyEdit(edit);

        const result: MoveFileResult = {
            moved: applied,
            oldPath: this.getRelativePath(folder, oldUri),
            newPath: path.relative(folder.uri.fsPath, newUri.fsPath),
            message: applied
                ? `Moved ${fileName} to ${targetDir}`
                : 'Failed to move file.',
        };
        return this.createJsonResult(result);
    }
}
