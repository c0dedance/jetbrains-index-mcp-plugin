import * as assert from 'assert';

// We test pure-logic modules that don't depend on the vscode API

// ── JSON-RPC Models ─────────────────────────────────────────────

import { createJsonRpcResponse, createJsonRpcError, JsonRpcErrorCodes } from '../../src/server/models/JsonRpcModels';

describe('JsonRpcModels', () => {
    it('createJsonRpcResponse wraps result', () => {
        const res = createJsonRpcResponse(1, { foo: 'bar' });
        assert.strictEqual(res.jsonrpc, '2.0');
        assert.strictEqual(res.id, 1);
        assert.deepStrictEqual(res.result, { foo: 'bar' });
        assert.strictEqual(res.error, undefined);
    });

    it('createJsonRpcError wraps error', () => {
        const res = createJsonRpcError(null, JsonRpcErrorCodes.PARSE_ERROR, 'bad');
        assert.strictEqual(res.jsonrpc, '2.0');
        assert.strictEqual(res.id, null);
        assert.strictEqual(res.error?.code, -32700);
        assert.strictEqual(res.error?.message, 'bad');
    });

    it('handles undefined id by defaulting to null', () => {
        const res = createJsonRpcResponse(undefined, {});
        assert.strictEqual(res.id, null);
    });
});

// ── Pagination Service ──────────────────────────────────────────

import { createCursor, getPage } from '../../src/server/PaginationService';

describe('PaginationService', () => {
    it('returns all items when count <= pageSize', () => {
        const items = [1, 2, 3];
        const { firstPage } = createCursor(items, 10);
        assert.deepStrictEqual(firstPage.items, [1, 2, 3]);
        assert.strictEqual(firstPage.hasMore, false);
        assert.strictEqual(firstPage.nextCursor, undefined);
    });

    it('paginates when count > pageSize', () => {
        const items = Array.from({ length: 25 }, (_, i) => i);
        const { firstPage } = createCursor(items, 10);
        assert.strictEqual(firstPage.items.length, 10);
        assert.strictEqual(firstPage.hasMore, true);
        assert.ok(firstPage.nextCursor);

        const secondResult = getPage(firstPage.nextCursor!);
        assert.ok(secondResult.ok);
        if (secondResult.ok) {
            assert.strictEqual(secondResult.page.items.length, 10);
            assert.strictEqual(secondResult.page.hasMore, true);
        }
    });

    it('returns error for invalid cursor', () => {
        const result = getPage('not-a-real-cursor');
        assert.strictEqual(result.ok, false);
    });
});

// ── Schema Builder ──────────────────────────────────────────────

import { SchemaBuilder } from '../../src/tools/schema/SchemaBuilder';

describe('SchemaBuilder', () => {
    it('builds a basic schema', () => {
        const schema = SchemaBuilder.tool()
            .projectPath()
            .file()
            .lineAndColumn()
            .build();
        assert.strictEqual(schema['type'], 'object');
        const props = schema['properties'] as Record<string, unknown>;
        assert.ok(props['project_path']);
        assert.ok(props['file']);
        assert.ok(props['line']);
        assert.ok(props['column']);
    });

    it('supports enum properties', () => {
        const schema = SchemaBuilder.tool()
            .enumProperty('mode', 'desc', ['a', 'b'])
            .build();
        const props = schema['properties'] as Record<string, Record<string, unknown>>;
        assert.deepStrictEqual(props['mode']['enum'], ['a', 'b']);
    });

    it('supports required fields', () => {
        const schema = SchemaBuilder.tool()
            .stringProperty('name', 'desc')
            .required('name')
            .build();
        assert.deepStrictEqual(schema['required'], ['name']);
    });
});

// ── Constants ───────────────────────────────────────────────────

import * as McpConstants from '../../src/constants/McpConstants';
import * as ToolNames from '../../src/constants/ToolNames';
import * as JsonRpcMethods from '../../src/constants/JsonRpcMethods';
import * as ErrorMessages from '../../src/constants/ErrorMessages';

describe('Constants', () => {
    it('McpConstants has expected values', () => {
        assert.strictEqual(McpConstants.MCP_PROTOCOL_VERSION, '2025-03-26');
        assert.strictEqual(McpConstants.DEFAULT_SERVER_PORT, 29170);
        assert.ok(McpConstants.STREAMABLE_HTTP_ENDPOINT_PATH.includes('streamable'));
    });

    it('ToolNames are unique', () => {
        const values = Object.values(ToolNames);
        const unique = new Set(values);
        assert.strictEqual(values.length, unique.size, 'Tool names must be unique');
    });

    it('JsonRpcMethods has expected values', () => {
        assert.strictEqual(JsonRpcMethods.INITIALIZE, 'initialize');
        assert.strictEqual(JsonRpcMethods.TOOLS_CALL, 'tools/call');
    });

    it('ErrorMessages.toolNotFound includes name', () => {
        assert.ok(ErrorMessages.toolNotFound('foo').includes('foo'));
    });
});
