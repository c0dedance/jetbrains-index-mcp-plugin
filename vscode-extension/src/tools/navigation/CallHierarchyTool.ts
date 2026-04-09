import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { CallHierarchyResult, CallElement } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class CallHierarchyTool extends AbstractMcpTool {
    readonly name = ToolNames.CALL_HIERARCHY;
    readonly description =
        'Get the call hierarchy (callers or callees) for a function or method. ' +
        'Requires a language extension that supports the CallHierarchy API.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .file()
        .lineAndColumn()
        .enumProperty('direction', 'Direction of the call hierarchy.', ['callers', 'callees'])
        .intProperty('depth', 'Maximum traversal depth. Default: 2.')
        .build();

    async doExecute(folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const file = this.getString(args, 'file');
        const line = this.getNumber(args, 'line');
        const column = this.getNumber(args, 'column');
        if (!file || line === undefined || column === undefined) {
            return this.createErrorResult('Missing required parameters: file, line, column');
        }

        const direction = (this.getString(args, 'direction') ?? 'callers') as 'callers' | 'callees';
        const depth = this.getNumber(args, 'depth') ?? 2;

        const uri = this.resolveFileUri(folder, file);
        if (!uri) return this.createErrorResult(`File not found: ${file}`);

        const doc = await this.openDocument(uri);
        const position = this.toPosition(line, column);

        const items = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>(
            'vscode.prepareCallHierarchy',
            doc.uri,
            position,
        );

        if (!items || items.length === 0) {
            return this.createErrorResult('No call hierarchy available at this position.');
        }

        const root = items[0];
        const calls = await this.collectCalls(root, direction, depth, folder);

        const result: CallHierarchyResult = {
            element: this.toCallElement(root, folder),
            calls,
        };
        return this.createJsonResult(result);
    }

    private async collectCalls(
        item: vscode.CallHierarchyItem,
        direction: 'callers' | 'callees',
        depth: number,
        folder: vscode.WorkspaceFolder,
    ): Promise<CallElement[]> {
        if (depth <= 0) return [];

        if (direction === 'callers') {
            const incoming = await vscode.commands.executeCommand<vscode.CallHierarchyIncomingCall[]>(
                'vscode.provideIncomingCalls',
                item,
            );
            if (!incoming) return [];
            return incoming.map(c => this.toCallElement(c.from, folder));
        } else {
            const outgoing = await vscode.commands.executeCommand<vscode.CallHierarchyOutgoingCall[]>(
                'vscode.provideOutgoingCalls',
                item,
            );
            if (!outgoing) return [];
            return outgoing.map(c => this.toCallElement(c.to, folder));
        }
    }

    private toCallElement(item: vscode.CallHierarchyItem, folder: vscode.WorkspaceFolder): CallElement {
        return {
            name: item.name,
            detail: item.detail || undefined,
            file: this.getRelativePath(folder, item.uri),
            line: item.range.start.line + 1,
            column: item.range.start.character + 1,
        };
    }
}
