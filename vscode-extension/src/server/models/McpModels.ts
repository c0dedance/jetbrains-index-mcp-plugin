export interface InitializeResult {
    protocolVersion: string;
    serverInfo: ServerInfo;
    capabilities: ServerCapabilities;
}

export interface ServerInfo {
    name: string;
    version: string;
    description?: string;
}

export interface ServerCapabilities {
    tools?: ToolCapability;
}

export interface ToolCapability {
    listChanged: boolean;
}

export interface ToolDefinition {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
}

export interface ToolCallResult {
    content: ContentBlock[];
    isError: boolean;
}

export type ContentBlock =
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mimeType: string };

export interface ToolsListResult {
    tools: ToolDefinition[];
}
