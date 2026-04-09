import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { ImplementationResult, ImplementationEntry } from '../models/ToolModels';
import { createCursor, getPage, MAX_PAGE_SIZE } from '../../server/PaginationService';
import * as ToolNames from '../../constants/ToolNames';

export class FindImplementationsTool extends AbstractMcpTool {
    readonly name = ToolNames.FIND_IMPLEMENTATIONS;
    readonly description =
        'Find implementations of an interface, abstract class, or abstract method. ' +
        'Returns file locations of implementing types or methods.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file()
        .lineAndColumn()
        .pageSize()
        .cursor()
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const cursorToken = this.getString(args, 'cursor');
        if (cursorToken) {
            const ps = this.getNumber(args, 'pageSize');
            const result = getPage(cursorToken, ps);
            if (!result.ok) return this.createErrorResult(result.message);
            const entries = result.page.items as ImplementationEntry[];
            return this.createJsonResult<ImplementationResult>({
                implementations: entries,
                totalCount: entries.length,
                nextCursor: result.page.nextCursor,
                stale: result.page.stale,
            });
        }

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

        const locations = await vscode.commands.executeCommand<vscode.Location[]>(
            'vscode.executeImplementationProvider',
            doc.uri,
            position,
        );

        if (!locations || locations.length === 0) {
            return this.createJsonResult<ImplementationResult>({ implementations: [], totalCount: 0 });
        }

        const entries: ImplementationEntry[] = [];
        for (const loc of locations) {
            let name = '';
            try {
                const implDoc = await vscode.workspace.openTextDocument(loc.uri);
                name = implDoc.lineAt(loc.range.start.line).text.trim();
            } catch { /* skip */ }
            entries.push({
                name,
                file: this.getRelativePath(folder, loc.uri),
                line: loc.range.start.line + 1,
                column: loc.range.start.character + 1,
                kind: 'implementation',
            });
        }

        const pageSize = Math.min(Math.max(1, this.getNumber(args, 'pageSize') ?? 50), MAX_PAGE_SIZE);
        const { firstPage } = createCursor(entries, pageSize);
        return this.createJsonResult<ImplementationResult>({
            implementations: firstPage.items as ImplementationEntry[],
            totalCount: entries.length,
            nextCursor: firstPage.nextCursor,
            stale: firstPage.stale,
        });
    }
}
