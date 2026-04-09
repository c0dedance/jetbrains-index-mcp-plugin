import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { StructureNode, FileStructureResult } from '../models/StructureModels';
import * as ToolNames from '../../constants/ToolNames';

export class FileStructureTool extends AbstractMcpTool {
    readonly name = ToolNames.FILE_STRUCTURE;
    readonly description =
        'Get the hierarchical structure of a source file (classes, methods, fields). ' +
        'Similar to the Outline view in VS Code. Requires a language extension with DocumentSymbol support.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file('File path relative to project root.')
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const file = this.getString(args, 'file');
        if (!file) return this.createErrorResult('Missing required parameter: file');

        const uri = this.resolveFileUri(folder, file);
        if (!uri) return this.createErrorResult(`File not found: ${file}`);

        const doc = await this.openDocument(uri);

        const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
            'vscode.executeDocumentSymbolProvider',
            doc.uri,
        );

        if (!symbols || symbols.length === 0) {
            return this.createJsonResult<FileStructureResult>({
                file: this.getRelativePath(folder, uri),
                structure: [],
            });
        }

        const structure = symbols.map(s => this.toStructureNode(s, folder, uri));

        return this.createJsonResult<FileStructureResult>({
            file: this.getRelativePath(folder, uri),
            structure,
        });
    }

    private toStructureNode(symbol: vscode.DocumentSymbol, folder: vscode.WorkspaceFolder, fileUri: vscode.Uri): StructureNode {
        const node: StructureNode = {
            name: symbol.name,
            kind: vscode.SymbolKind[symbol.kind] ?? 'Unknown',
            detail: symbol.detail || undefined,
            file: this.getRelativePath(folder, fileUri),
            line: symbol.range.start.line + 1,
            column: symbol.range.start.character + 1,
        };
        if (symbol.children && symbol.children.length > 0) {
            node.children = symbol.children.map(c => this.toStructureNode(c, folder, fileUri));
        }
        return node;
    }
}
