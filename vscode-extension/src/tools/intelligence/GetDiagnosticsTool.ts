import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { DiagnosticsResult, DiagnosticEntry } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

function severityName(sev: vscode.DiagnosticSeverity): string {
    switch (sev) {
        case vscode.DiagnosticSeverity.Error: return 'error';
        case vscode.DiagnosticSeverity.Warning: return 'warning';
        case vscode.DiagnosticSeverity.Information: return 'information';
        case vscode.DiagnosticSeverity.Hint: return 'hint';
        default: return 'unknown';
    }
}

export class GetDiagnosticsTool extends AbstractMcpTool {
    readonly name = ToolNames.DIAGNOSTICS;
    readonly description =
        'Get code diagnostics (errors, warnings, information, hints) for a file or the entire workspace. ' +
        'Includes messages from language servers, linters, and build tools.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file('File path relative to project root. Omit to get diagnostics for all files.')
        .enumProperty('severity', 'Filter by minimum severity level.', ['error', 'warning', 'information', 'hint'])
        .intProperty('maxResults', 'Maximum number of diagnostics to return. Default: 200.')
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const file = this.getString(args, 'file');
        const severityFilter = this.getString(args, 'severity');
        const maxResults = this.getNumber(args, 'maxResults') ?? 200;

        let diagnosticPairs: [vscode.Uri, readonly vscode.Diagnostic[]][];

        if (file) {
            const uri = this.resolveFileUri(folder, file);
            if (!uri) return this.createErrorResult(`File not found: ${file}`);
            const diags = vscode.languages.getDiagnostics(uri);
            diagnosticPairs = [[uri, diags]];
        } else {
            diagnosticPairs = vscode.languages.getDiagnostics() as [vscode.Uri, readonly vscode.Diagnostic[]][];
        }

        const minSeverity = this.parseSeverity(severityFilter);
        const entries: DiagnosticEntry[] = [];

        for (const [uri, diags] of diagnosticPairs) {
            if (!uri.fsPath.startsWith(folder.uri.fsPath)) continue;
            for (const d of diags) {
                if (minSeverity !== undefined && d.severity > minSeverity) continue;
                if (entries.length >= maxResults) break;
                entries.push({
                    file: this.getRelativePath(folder, uri),
                    line: d.range.start.line + 1,
                    column: d.range.start.character + 1,
                    endLine: d.range.end.line + 1,
                    endColumn: d.range.end.character + 1,
                    severity: severityName(d.severity),
                    message: d.message,
                    source: d.source,
                    code: typeof d.code === 'object' ? String(d.code.value) : d.code !== undefined ? d.code : undefined,
                });
            }
            if (entries.length >= maxResults) break;
        }

        const result: DiagnosticsResult = {
            file: file || undefined,
            diagnostics: entries,
            totalCount: entries.length,
        };
        return this.createJsonResult(result);
    }

    private parseSeverity(s?: string): vscode.DiagnosticSeverity | undefined {
        switch (s) {
            case 'error': return vscode.DiagnosticSeverity.Error;
            case 'warning': return vscode.DiagnosticSeverity.Warning;
            case 'information': return vscode.DiagnosticSeverity.Information;
            case 'hint': return vscode.DiagnosticSeverity.Hint;
            default: return undefined;
        }
    }
}
