import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { ReferenceResult, ReferenceEntry } from '../models/ToolModels';
import { createCursor, getPage, MAX_PAGE_SIZE } from '../../server/PaginationService';
import * as ToolNames from '../../constants/ToolNames';

export class FindUsagesTool extends AbstractMcpTool {
    readonly name = ToolNames.FIND_REFERENCES;
    readonly description =
        'Find all references to a symbol across the project. ' +
        'Returns file locations with line numbers and context snippets. ' +
        'Supports pagination via cursor tokens.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file('File path relative to project root containing the symbol.')
        .lineAndColumn()
        .pageSize()
        .cursor()
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const cursorToken = this.getString(args, 'cursor');
        if (cursorToken) {
            const pageSize = this.getNumber(args, 'pageSize');
            const result = getPage(cursorToken, pageSize);
            if (!result.ok) return this.createErrorResult(result.message);
            const entries = result.page.items as ReferenceEntry[];
            const res: ReferenceResult = {
                references: entries,
                totalCount: entries.length,
                nextCursor: result.page.nextCursor,
                stale: result.page.stale,
            };
            return this.createJsonResult(res);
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
            'vscode.executeReferenceProvider',
            doc.uri,
            position,
        );

        if (!locations || locations.length === 0) {
            return this.createJsonResult<ReferenceResult>({ references: [], totalCount: 0 });
        }

        const entries: ReferenceEntry[] = [];
        for (const loc of locations) {
            const refDoc = await vscode.workspace.openTextDocument(loc.uri);
            const context = refDoc.lineAt(loc.range.start.line).text.trim();
            entries.push({
                file: this.getRelativePath(folder, loc.uri),
                line: loc.range.start.line + 1,
                column: loc.range.start.character + 1,
                endLine: loc.range.end.line + 1,
                endColumn: loc.range.end.character + 1,
                context,
            });
        }

        const pageSize = this.getNumber(args, 'pageSize') ?? 50;
        const ps = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE);
        const { firstPage } = createCursor(entries, ps);
        const result: ReferenceResult = {
            references: firstPage.items as ReferenceEntry[],
            totalCount: entries.length,
            nextCursor: firstPage.nextCursor,
            stale: firstPage.stale,
        };
        return this.createJsonResult(result);
    }
}
