import * as vscode from 'vscode';
import { McpTool } from './McpTool';
import { ToolDefinition } from '../server/models/McpModels';

import { FindUsagesTool } from './navigation/FindUsagesTool';
import { FindDefinitionTool } from './navigation/FindDefinitionTool';
import { FindClassTool } from './navigation/FindClassTool';
import { FindFileTool } from './navigation/FindFileTool';
import { SearchTextTool } from './navigation/SearchTextTool';
import { ReadFileTool } from './navigation/ReadFileTool';
import { TypeHierarchyTool } from './navigation/TypeHierarchyTool';
import { CallHierarchyTool } from './navigation/CallHierarchyTool';
import { FindImplementationsTool } from './navigation/FindImplementationsTool';
import { FindSymbolTool } from './navigation/FindSymbolTool';
import { FileStructureTool } from './navigation/FileStructureTool';
import { GetDiagnosticsTool } from './intelligence/GetDiagnosticsTool';
import { GetIndexStatusTool } from './project/GetIndexStatusTool';
import { SyncFilesTool } from './project/SyncFilesTool';
import { BuildProjectTool } from './project/BuildProjectTool';
import { GetActiveFileTool } from './editor/GetActiveFileTool';
import { OpenFileTool } from './editor/OpenFileTool';
import { RenameSymbolTool } from './refactoring/RenameSymbolTool';
import { MoveFileTool } from './refactoring/MoveFileTool';
import { ReformatCodeTool } from './refactoring/ReformatCodeTool';
import { OptimizeImportsTool } from './refactoring/OptimizeImportsTool';

export class ToolRegistry {
    private tools = new Map<string, McpTool>();

    register(tool: McpTool): void {
        this.tools.set(tool.name, tool);
    }

    unregister(name: string): void {
        this.tools.delete(name);
    }

    getTool(name: string): McpTool | undefined {
        return this.tools.get(name);
    }

    getAllTools(): McpTool[] {
        return Array.from(this.tools.values());
    }

    getToolDefinitions(): ToolDefinition[] {
        const disabled = this.getDisabledTools();
        return this.getAllTools()
            .filter(t => !disabled.has(t.name))
            .map(t => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }));
    }

    getAllToolDefinitions(): ToolDefinition[] {
        return this.getAllTools().map(t => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
        }));
    }

    registerBuiltInTools(): void {
        // Navigation
        this.register(new FindUsagesTool());
        this.register(new FindDefinitionTool());
        this.register(new FindClassTool());
        this.register(new FindFileTool());
        this.register(new SearchTextTool());
        this.register(new ReadFileTool());
        this.register(new TypeHierarchyTool());
        this.register(new CallHierarchyTool());
        this.register(new FindImplementationsTool());
        this.register(new FindSymbolTool());
        this.register(new FileStructureTool());

        // Intelligence
        this.register(new GetDiagnosticsTool());

        // Project
        this.register(new GetIndexStatusTool());
        this.register(new SyncFilesTool());
        this.register(new BuildProjectTool());

        // Editor
        this.register(new GetActiveFileTool());
        this.register(new OpenFileTool());

        // Refactoring
        this.register(new RenameSymbolTool());
        this.register(new MoveFileTool());
        this.register(new ReformatCodeTool());
        this.register(new OptimizeImportsTool());

        console.log(`[MCP] Registered ${this.tools.size} built-in tools`);
    }

    private getDisabledTools(): Set<string> {
        const config = vscode.workspace.getConfiguration('indexMcp');
        const disabled: string[] = config.get('disabledTools') ?? [];
        return new Set(disabled);
    }
}
