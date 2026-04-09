import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { SymbolResult, SymbolEntry } from '../models/ToolModels';
import { createCursor, getPage, MAX_PAGE_SIZE } from '../../server/PaginationService';
import * as ToolNames from '../../constants/ToolNames';

function symbolKindName(kind: vscode.SymbolKind): string {
    return vscode.SymbolKind[kind] ?? 'Unknown';
}

export class FindSymbolTool extends AbstractMcpTool {
    readonly name = ToolNames.FIND_SYMBOL;
    readonly description =
        'Search for symbols (classes, methods, fields, variables) by name across the workspace. ' +
        'Uses the workspace symbol provider, which supports fuzzy and camelCase matching.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .stringProperty('query', 'Symbol name or pattern to search for.')
        .pageSize()
        .cursor()
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const cursorToken = this.getString(args, 'cursor');
        if (cursorToken) {
            const ps = this.getNumber(args, 'pageSize');
            const result = getPage(cursorToken, ps);
            if (!result.ok) return this.createErrorResult(result.message);
            const entries = result.page.items as SymbolEntry[];
            return this.createJsonResult<SymbolResult>({
                symbols: entries,
                totalCount: entries.length,
                nextCursor: result.page.nextCursor,
                stale: result.page.stale,
            });
        }

        const query = this.getString(args, 'query');
        if (!query) return this.createErrorResult('Missing required parameter: query');

        const symbols = await vscode.commands.executeCommand<vscode.SymbolInformation[]>(
            'vscode.executeWorkspaceSymbolProvider',
            query,
        );

        if (!symbols || symbols.length === 0) {
            return this.createJsonResult<SymbolResult>({ symbols: [], totalCount: 0 });
        }

        const entries: SymbolEntry[] = symbols.map(s => ({
            name: s.name,
            qualifiedName: s.containerName ? `${s.containerName}.${s.name}` : s.name,
            kind: symbolKindName(s.kind),
            file: this.getRelativePath(folder, s.location.uri),
            line: s.location.range.start.line + 1,
            column: s.location.range.start.character + 1,
            containerName: s.containerName || undefined,
        }));

        const pageSize = Math.min(Math.max(1, this.getNumber(args, 'pageSize') ?? 50), MAX_PAGE_SIZE);
        const { firstPage } = createCursor(entries, pageSize);
        return this.createJsonResult<SymbolResult>({
            symbols: firstPage.items as SymbolEntry[],
            totalCount: entries.length,
            nextCursor: firstPage.nextCursor,
            stale: firstPage.stale,
        });
    }
}
