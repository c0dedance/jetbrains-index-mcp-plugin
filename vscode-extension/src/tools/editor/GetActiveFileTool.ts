import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { ActiveFileResult, ActiveFileEntry } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class GetActiveFileTool extends AbstractMcpTool {
    readonly name = ToolNames.GET_ACTIVE_FILE;
    readonly description =
        'Get the currently active file(s) open in the editor. ' +
        'Returns file path, language, and cursor position.';

    readonly inputSchema = SchemaBuilder.tool().projectPath().build();

    async doExecute(folder: vscode.WorkspaceFolder, _args: Record<string, unknown>): Promise<ToolCallResult> {
        const editors = vscode.window.visibleTextEditors;
        if (editors.length === 0) {
            return this.createJsonResult<ActiveFileResult>({ files: [] });
        }

        const entries: ActiveFileEntry[] = editors.map(e => {
            const entry: ActiveFileEntry = {
                file: this.getRelativePath(folder, e.document.uri),
                language: e.document.languageId,
            };
            if (e.selection) {
                entry.line = e.selection.active.line + 1;
                entry.column = e.selection.active.character + 1;
            }
            return entry;
        });

        return this.createJsonResult<ActiveFileResult>({ files: entries });
    }
}
