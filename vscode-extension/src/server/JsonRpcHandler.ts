import * as JsonRpcMethods from '../constants/JsonRpcMethods';
import * as McpConstants from '../constants/McpConstants';
import * as ErrorMessages from '../constants/ErrorMessages';
import * as ParamNames from '../constants/ParamNames';
import {
    JsonRpcRequest,
    JsonRpcResponse,
    JsonRpcErrorCodes,
    createJsonRpcResponse,
    createJsonRpcError,
} from './models/JsonRpcModels';
import {
    InitializeResult,
    ServerCapabilities,
    ToolCallResult,
    ToolsListResult,
} from './models/McpModels';
import { ToolRegistry } from '../tools/ToolRegistry';
import { resolveProject } from './ProjectResolver';
import { CommandHistoryService } from '../history/CommandHistoryService';

export class JsonRpcHandler {
    constructor(private readonly toolRegistry: ToolRegistry) {}

    async handleRequest(jsonString: string, protocolVersion: string = McpConstants.MCP_PROTOCOL_VERSION): Promise<string | null> {
        let request: JsonRpcRequest;
        try {
            request = JSON.parse(jsonString) as JsonRpcRequest;
        } catch {
            return JSON.stringify(createJsonRpcError(null, JsonRpcErrorCodes.PARSE_ERROR, ErrorMessages.PARSE_ERROR));
        }

        if (request.jsonrpc !== '2.0') {
            return JSON.stringify(
                createJsonRpcError(request.id, JsonRpcErrorCodes.INVALID_REQUEST, `Invalid JSON-RPC version: ${request.jsonrpc}. Expected "2.0".`),
            );
        }

        try {
            const response = await this.routeRequest(request, protocolVersion);
            return response ? JSON.stringify(response) : null;
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'Unknown error';
            return JSON.stringify(createJsonRpcError(request.id, JsonRpcErrorCodes.INTERNAL_ERROR, msg));
        }
    }

    private async routeRequest(request: JsonRpcRequest, protocolVersion: string): Promise<JsonRpcResponse | null> {
        switch (request.method) {
            case JsonRpcMethods.INITIALIZE:
                return this.processInitialize(request, protocolVersion);
            case JsonRpcMethods.NOTIFICATIONS_INITIALIZED:
                return null;
            case JsonRpcMethods.TOOLS_LIST:
                return this.processToolsList(request);
            case JsonRpcMethods.TOOLS_CALL:
                return this.processToolCall(request);
            case JsonRpcMethods.PING:
                return createJsonRpcResponse(request.id, {});
            default:
                return createJsonRpcError(request.id, JsonRpcErrorCodes.METHOD_NOT_FOUND, ErrorMessages.methodNotFound(request.method));
        }
    }

    private processInitialize(request: JsonRpcRequest, protocolVersion: string): JsonRpcResponse {
        const result: InitializeResult = {
            protocolVersion,
            serverInfo: {
                name: McpConstants.SERVER_NAME,
                version: McpConstants.SERVER_VERSION,
                description: McpConstants.SERVER_DESCRIPTION,
            },
            capabilities: {
                tools: { listChanged: false },
            } satisfies ServerCapabilities,
        };
        return createJsonRpcResponse(request.id, result);
    }

    private processToolsList(request: JsonRpcRequest): JsonRpcResponse {
        const tools = this.toolRegistry.getToolDefinitions();
        const result: ToolsListResult = { tools };
        return createJsonRpcResponse(request.id, result);
    }

    private async processToolCall(request: JsonRpcRequest): Promise<JsonRpcResponse> {
        const params = request.params;
        if (!params) {
            return createJsonRpcError(request.id, JsonRpcErrorCodes.INVALID_PARAMS, ErrorMessages.MISSING_PARAMS);
        }

        const toolName = params[ParamNames.NAME] as string | undefined;
        if (!toolName) {
            return createJsonRpcError(request.id, JsonRpcErrorCodes.INVALID_PARAMS, ErrorMessages.MISSING_TOOL_NAME);
        }

        const args = (params[ParamNames.ARGUMENTS] ?? {}) as Record<string, unknown>;
        const tool = this.toolRegistry.getTool(toolName);
        if (!tool) {
            return createJsonRpcError(request.id, JsonRpcErrorCodes.METHOD_NOT_FOUND, ErrorMessages.toolNotFound(toolName));
        }

        const projectPath = args[ParamNames.PROJECT_PATH] as string | undefined;
        const projectResult = resolveProject(projectPath);
        if (!projectResult.ok) {
            const errorResult: ToolCallResult = {
                content: [{ type: 'text', text: `${projectResult.error.message}\nAvailable projects: ${projectResult.error.availableProjects.join(', ')}` }],
                isError: true,
            };
            return createJsonRpcResponse(request.id, errorResult);
        }

        const folder = projectResult.value.workspaceFolder;

        CommandHistoryService.instance?.recordCommand(toolName, args);

        const startTime = Date.now();
        try {
            const result = await tool.execute(folder, args);
            const duration = Date.now() - startTime;
            const summary = result.content[0]?.type === 'text' ? (result.content[0] as { text: string }).text : undefined;
            CommandHistoryService.instance?.updateStatus(
                toolName,
                result.isError ? 'error' : 'success',
                summary,
                duration,
            );
            return createJsonRpcResponse(request.id, result);
        } catch (e: unknown) {
            const duration = Date.now() - startTime;
            const msg = e instanceof Error ? e.message : ErrorMessages.UNKNOWN_ERROR;
            CommandHistoryService.instance?.updateStatus(toolName, 'error', msg, duration);
            const errorResult: ToolCallResult = {
                content: [{ type: 'text', text: msg }],
                isError: true,
            };
            return createJsonRpcResponse(request.id, errorResult);
        }
    }
}
