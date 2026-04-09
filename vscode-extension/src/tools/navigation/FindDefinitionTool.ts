import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { DefinitionResult, DefinitionEntry } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class FindDefinitionTool extends AbstractMcpTool {
    readonly name = ToolNames.FIND_DEFINITION;
    readonly description =
        'Find the definition location of a symbol. ' +
        'Returns file path, line, and column of the definition.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file('File path relative to project root containing the symbol.')
        .lineAndColumn()
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const file = this.getString(args, 'file');
        const line = this.getNumber(args, 'line');
        const column = this.getNumber(args, 'column');
        if (!file || line === undefined || column === undefined) {
            return this.createErrorResult('Missing required parameters: file, line, column');
        }

        const uri = this.resolveFileUri(folder, file);
        if (!uri) return this.createErrorResult(`File not found: ${file}`);

        const doc = await this.openDocument(uri);
        const position = this.toPosition(line, column);

        const locations = await vscode.commands.executeCommand<(vscode.Location | vscode.LocationLink)[]>(
            'vscode.executeDefinitionProvider',
            doc.uri,
            position,
        );

        if (!locations || locations.length === 0) {
            return this.createJsonResult<DefinitionResult>({ definitions: [] });
        }

        const entries: DefinitionEntry[] = [];
        for (const loc of locations) {
            const targetUri = 'targetUri' in loc ? loc.targetUri : loc.uri;
            const targetRange = 'targetRange' in loc ? loc.targetRange : loc.range;

            let context: string | undefined;
            try {
                const defDoc = await vscode.workspace.openTextDocument(targetUri);
                context = defDoc.lineAt(targetRange.start.line).text.trim();
            } catch { /* external resource */ }

            entries.push({
                file: this.getRelativePath(folder, targetUri),
                line: targetRange.start.line + 1,
                column: targetRange.start.character + 1,
                endLine: targetRange.end.line + 1,
                endColumn: targetRange.end.character + 1,
                context,
            });
        }

        return this.createJsonResult<DefinitionResult>({ definitions: entries });
    }
}
