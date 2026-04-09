import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { IndexStatusResult } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class GetIndexStatusTool extends AbstractMcpTool {
    readonly name = ToolNames.INDEX_STATUS;
    readonly description =
        'Check the workspace status. Returns open workspace folders and installed language extensions.';

    readonly inputSchema = SchemaBuilder.tool().projectPath().build();

    async doExecute(_folder: vscode.WorkspaceFolder, _args: Record<string, unknown>): Promise<ToolCallResult> {
        const folders = vscode.workspace.workspaceFolders ?? [];
        const result: IndexStatusResult = {
            ready: folders.length > 0,
            workspaceFolders: folders.map(f => f.uri.fsPath),
            message: folders.length > 0
                ? `Workspace ready with ${folders.length} folder(s).`
                : 'No workspace folders are open.',
        };
        return this.createJsonResult(result);
    }
}
