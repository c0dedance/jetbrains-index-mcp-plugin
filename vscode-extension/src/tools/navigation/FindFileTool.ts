import * as vscode from 'vscode';
import * as path from 'path';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { FileResult, FileEntry } from '../models/ToolModels';
import { createCursor, getPage, MAX_PAGE_SIZE } from '../../server/PaginationService';
import * as ToolNames from '../../constants/ToolNames';

export class FindFileTool extends AbstractMcpTool {
    readonly name = ToolNames.FIND_FILE;
    readonly description =
        'Search for files by name using the IDE file index. ' +
        'Supports glob patterns. Returns matching file paths.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .stringProperty('query', 'File name or glob pattern to search for (e.g. "*.ts", "MyComponent").')
        .pageSize()
        .cursor()
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const cursorToken = this.getString(args, 'cursor');
        if (cursorToken) {
            const ps = this.getNumber(args, 'pageSize');
            const result = getPage(cursorToken, ps);
            if (!result.ok) return this.createErrorResult(result.message);
            const entries = result.page.items as FileEntry[];
            return this.createJsonResult<FileResult>({
                files: entries,
                totalCount: entries.length,
                nextCursor: result.page.nextCursor,
                stale: result.page.stale,
            });
        }

        const query = this.getString(args, 'query');
        if (!query) return this.createErrorResult('Missing required parameter: query');

        const isGlob = /[*?{}\[\]]/.test(query);
        const pattern = isGlob ? query : `**/*${query}*`;

        const uris = await vscode.workspace.findFiles(
            new vscode.RelativePattern(folder, pattern),
            '**/node_modules/**',
            500,
        );

        const entries: FileEntry[] = uris.map(u => ({
            name: path.basename(u.fsPath),
            path: this.getRelativePath(folder, u),
        }));

        const pageSize = Math.min(Math.max(1, this.getNumber(args, 'pageSize') ?? 50), MAX_PAGE_SIZE);
        const { firstPage } = createCursor(entries, pageSize);
        return this.createJsonResult<FileResult>({
            files: firstPage.items as FileEntry[],
            totalCount: entries.length,
            nextCursor: firstPage.nextCursor,
            stale: firstPage.stale,
        });
    }
}
