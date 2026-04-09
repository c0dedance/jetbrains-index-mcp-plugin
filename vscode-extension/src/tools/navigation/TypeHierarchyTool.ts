import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { TypeHierarchyResult, TypeElement } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class TypeHierarchyTool extends AbstractMcpTool {
    readonly name = ToolNames.TYPE_HIERARCHY;
    readonly description =
        'Get the type hierarchy (supertypes and subtypes) for a class or interface. ' +
        'Requires a language extension that supports the TypeHierarchy API.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file()
        .lineAndColumn()
        .intProperty('depth', 'Maximum hierarchy depth. Default: 3.')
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

        const items = await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>(
            'vscode.prepareTypeHierarchy',
            doc.uri,
            position,
        );

        if (!items || items.length === 0) {
            return this.createErrorResult('No type hierarchy available at this position. Ensure a language extension with TypeHierarchy support is installed.');
        }

        const root = items[0];
        const depth = this.getNumber(args, 'depth') ?? 3;

        const supertypes = await this.collectHierarchy(root, 'supertypes', depth, folder);
        const subtypes = await this.collectHierarchy(root, 'subtypes', depth, folder);

        const result: TypeHierarchyResult = {
            element: this.toTypeElement(root, folder),
            supertypes,
            subtypes,
        };
        return this.createJsonResult(result);
    }

    private async collectHierarchy(
        item: vscode.TypeHierarchyItem,
        direction: 'supertypes' | 'subtypes',
        depth: number,
        folder: vscode.WorkspaceFolder,
    ): Promise<TypeElement[]> {
        if (depth <= 0) return [];
        const cmd = direction === 'supertypes'
            ? 'vscode.provideTypeHierarchySupertypes'
            : 'vscode.provideTypeHierarchySubtypes';

        const children = await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>(cmd, item);
        if (!children) return [];

        return children.map(c => this.toTypeElement(c, folder));
    }

    private toTypeElement(item: vscode.TypeHierarchyItem, folder: vscode.WorkspaceFolder): TypeElement {
        return {
            name: item.name,
            qualifiedName: item.detail || undefined,
            file: this.getRelativePath(folder, item.uri),
            line: item.range.start.line + 1,
            kind: vscode.SymbolKind[item.kind] ?? 'Unknown',
        };
    }
}
