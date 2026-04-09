export const PARSE_ERROR = 'Failed to parse JSON-RPC request';
export const MISSING_PARAMS = 'Missing params in tools/call request';
export const MISSING_TOOL_NAME = 'Missing tool name in params';
export const UNKNOWN_ERROR = 'Unknown error';

export function toolNotFound(name: string): string {
    return `Tool not found: ${name}`;
}

export function methodNotFound(method: string): string {
    return `Method not found: ${method}`;
}

export function missingParam(param: string): string {
    return `Missing required parameter: ${param}`;
}

export function noElementAtPosition(file: string, line: number, column: number): string {
    return `No element found at ${file}:${line}:${column}`;
}
