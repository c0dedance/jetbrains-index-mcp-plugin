import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as path from 'path';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { SearchTextResult, SearchTextMatch } from '../models/ToolModels';
import { createCursor, getPage, MAX_PAGE_SIZE } from '../../server/PaginationService';
import * as ToolNames from '../../constants/ToolNames';

export class SearchTextTool extends AbstractMcpTool {
    readonly name = ToolNames.SEARCH_TEXT;
    readonly description =
        'Search for text across the project using ripgrep. ' +
        'Returns matching lines with file paths and context.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .stringProperty('query', 'Text or regex pattern to search for.')
        .boolProperty('regex', 'Treat query as a regular expression. Default: false.')
        .boolProperty('caseSensitive', 'Case-sensitive search. Default: false.')
        .stringProperty('includePattern', 'Glob pattern for files to include (e.g. "*.ts").')
        .stringProperty('excludePattern', 'Glob pattern for files to exclude.')
        .intProperty('contextLines', 'Number of surrounding context lines to include. Default: 0.')
        .pageSize()
        .cursor()
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const cursorToken = this.getString(args, 'cursor');
        if (cursorToken) {
            const ps = this.getNumber(args, 'pageSize');
            const result = getPage(cursorToken, ps);
            if (!result.ok) return this.createErrorResult(result.message);
            const entries = result.page.items as SearchTextMatch[];
            return this.createJsonResult<SearchTextResult>({
                matches: entries,
                totalCount: entries.length,
                nextCursor: result.page.nextCursor,
                stale: result.page.stale,
            });
        }

        const query = this.getString(args, 'query');
        if (!query) return this.createErrorResult('Missing required parameter: query');

        const isRegex = this.getBoolean(args, 'regex') ?? false;
        const caseSensitive = this.getBoolean(args, 'caseSensitive') ?? false;
        const includePattern = this.getString(args, 'includePattern');
        const excludePattern = this.getString(args, 'excludePattern');

        const rgArgs = ['--json', '--line-number', '--no-heading', '--max-count=500'];
        if (!caseSensitive) rgArgs.push('--ignore-case');
        if (!isRegex) rgArgs.push('--fixed-strings');
        if (includePattern) rgArgs.push('--glob', includePattern);
        if (excludePattern) rgArgs.push('--glob', `!${excludePattern}`);
        rgArgs.push('--', query, '.');

        try {
            const output = await this.runRipgrep(rgArgs, folder.uri.fsPath);
            const entries = this.parseRipgrepJson(output, folder);

            const pageSize = Math.min(Math.max(1, this.getNumber(args, 'pageSize') ?? 50), MAX_PAGE_SIZE);
            const { firstPage } = createCursor(entries, pageSize);
            return this.createJsonResult<SearchTextResult>({
                matches: firstPage.items as SearchTextMatch[],
                totalCount: entries.length,
                nextCursor: firstPage.nextCursor,
                stale: firstPage.stale,
            });
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'Search failed';
            if (msg.includes('exit code 1')) {
                return this.createJsonResult<SearchTextResult>({ matches: [], totalCount: 0 });
            }
            return this.createErrorResult(`Text search failed: ${msg}`);
        }
    }

    private runRipgrep(args: string[], cwd: string): Promise<string> {
        return new Promise((resolve, reject) => {
            const rgPath = this.findRipgrep();
            const proc = cp.spawn(rgPath, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
            const chunks: Buffer[] = [];
            proc.stdout.on('data', (d: Buffer) => chunks.push(d));
            let stderr = '';
            proc.stderr.on('data', (d: Buffer) => { stderr += d.toString(); });
            proc.on('close', (code) => {
                if (code === 0 || code === 1) {
                    resolve(Buffer.concat(chunks).toString('utf-8'));
                } else {
                    reject(new Error(`rg exit code ${code}: ${stderr}`));
                }
            });
            proc.on('error', reject);
        });
    }

    private findRipgrep(): string {
        try {
            const rgPath = (vscode as unknown as Record<string, unknown>)['env'];
            void rgPath;
        } catch { /* ignore */ }
        return 'rg';
    }

    private parseRipgrepJson(output: string, folder: vscode.WorkspaceFolder): SearchTextMatch[] {
        const results: SearchTextMatch[] = [];
        for (const line of output.split('\n')) {
            if (!line.trim()) continue;
            try {
                const obj = JSON.parse(line);
                if (obj.type === 'match') {
                    const data = obj.data;
                    const filePath = typeof data.path?.text === 'string' ? data.path.text : '';
                    const relPath = path.isAbsolute(filePath)
                        ? path.relative(folder.uri.fsPath, filePath)
                        : filePath;
                    const lineNum = data.line_number ?? 1;
                    const context = typeof data.lines?.text === 'string' ? data.lines.text.trimEnd() : '';
                    const col = data.submatches?.[0]?.start ?? 0;
                    results.push({
                        file: relPath,
                        line: lineNum,
                        column: col + 1,
                        context,
                    });
                }
            } catch { /* skip malformed lines */ }
        }
        return results;
    }
}
