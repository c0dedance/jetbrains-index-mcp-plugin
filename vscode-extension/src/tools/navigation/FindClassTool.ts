import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { ClassResult, ClassEntry } from '../models/ToolModels';
import { createCursor, getPage, MAX_PAGE_SIZE } from '../../server/PaginationService';
import * as ToolNames from '../../constants/ToolNames';

const CLASS_KINDS = new Set([
    vscode.SymbolKind.Class,
    vscode.SymbolKind.Interface,
    vscode.SymbolKind.Enum,
    vscode.SymbolKind.Struct,
]);

function symbolKindName(kind: vscode.SymbolKind): string {
    return vscode.SymbolKind[kind] ?? 'Unknown';
}

export class FindClassTool extends AbstractMcpTool {
    readonly name = ToolNames.FIND_CLASS;
    readonly description =
        'Search for classes, interfaces, enums, or structs by name using the IDE index. ' +
        'Supports camelCase, substring, and wildcard matching depending on the language server.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .stringProperty('query', 'Class name or pattern to search for.')
        .pageSize()
        .cursor()
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const cursorToken = this.getString(args, 'cursor');
        if (cursorToken) {
            const ps = this.getNumber(args, 'pageSize');
            const result = getPage(cursorToken, ps);
            if (!result.ok) return this.createErrorResult(result.message);
            const entries = result.page.items as ClassEntry[];
            return this.createJsonResult<ClassResult>({
                classes: entries,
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
            return this.createJsonResult<ClassResult>({ classes: [], totalCount: 0 });
        }

        const entries: ClassEntry[] = symbols
            .filter(s => CLASS_KINDS.has(s.kind))
            .map(s => ({
                name: s.name,
                qualifiedName: s.containerName ? `${s.containerName}.${s.name}` : s.name,
                file: this.getRelativePath(folder, s.location.uri),
                line: s.location.range.start.line + 1,
                column: s.location.range.start.character + 1,
                kind: symbolKindName(s.kind),
                containerName: s.containerName || undefined,
            }));

        const pageSize = Math.min(Math.max(1, this.getNumber(args, 'pageSize') ?? 50), MAX_PAGE_SIZE);
        const { firstPage } = createCursor(entries, pageSize);
        return this.createJsonResult<ClassResult>({
            classes: firstPage.items as ClassEntry[],
            totalCount: entries.length,
            nextCursor: firstPage.nextCursor,
            stale: firstPage.stale,
        });
    }
}
