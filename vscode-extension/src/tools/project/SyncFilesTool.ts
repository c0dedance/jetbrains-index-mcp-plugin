import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import * as ToolNames from '../../constants/ToolNames';

export class SyncFilesTool extends AbstractMcpTool {
    readonly name = ToolNames.SYNC_FILES;
    readonly description =
        'Force VS Code to refresh its file system cache and re-read files from disk. ' +
        'Useful when files have been modified externally.';

    readonly inputSchema = SchemaBuilder.tool().projectPath().build();

    async doExecute(_folder: vscode.WorkspaceFolder, _args: Record<string, unknown>): Promise<ToolCallResult> {
        await vscode.commands.executeCommand('workbench.action.files.revert');
        return this.createSuccessResult('File system cache refreshed.');
    }
}
