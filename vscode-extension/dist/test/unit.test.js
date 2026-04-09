"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// test/suite/unit.test.ts
var assert = __toESM(require("assert"));

// src/server/models/JsonRpcModels.ts
var JsonRpcErrorCodes = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603
};
function createJsonRpcResponse(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}
function createJsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

// src/server/PaginationService.ts
var MAX_CACHE_SIZE = 20;
var TTL_MS = 10 * 60 * 1e3;
var MAX_CACHED_ITEMS = 5e3;
var cursorCounter = 0;
var cache = /* @__PURE__ */ new Map();
function createCursor(items, pageSize) {
  const capped = items.slice(0, MAX_CACHED_ITEMS);
  const page = capped.slice(0, pageSize);
  const hasMore = capped.length > pageSize;
  if (!hasMore) {
    return { firstPage: { items: page, offset: 0, pageSize, hasMore: false, stale: false } };
  }
  const id = `c${++cursorCounter}`;
  evictIfNeeded();
  cache.set(id, { items: capped, createdAt: Date.now(), lastAccessedAt: Date.now(), pageSize });
  const nextCursor = encodeCursor(id, pageSize, pageSize);
  return {
    firstPage: { items: page, offset: 0, pageSize, hasMore: true, nextCursor, stale: false }
  };
}
function getPage(cursorToken, explicitPageSize) {
  const decoded = decodeCursor(cursorToken);
  if (!decoded) {
    return { ok: false, message: "Invalid cursor token" };
  }
  const { entryId, offset, pageSize: embeddedPageSize } = decoded;
  const entry = cache.get(entryId);
  if (!entry) {
    return { ok: false, message: "Cursor expired or not found" };
  }
  if (Date.now() - entry.lastAccessedAt > TTL_MS) {
    cache.delete(entryId);
    return { ok: false, message: "Cursor expired" };
  }
  entry.lastAccessedAt = Date.now();
  const ps = explicitPageSize ?? embeddedPageSize;
  const page = entry.items.slice(offset, offset + ps);
  const hasMore = offset + ps < entry.items.length;
  const nextCursor = hasMore ? encodeCursor(entryId, offset + ps, ps) : void 0;
  return {
    ok: true,
    page: { items: page, offset, pageSize: ps, hasMore, nextCursor, stale: false }
  };
}
function encodeCursor(id, offset, pageSize) {
  return Buffer.from(`${id}:${offset}:${pageSize}`).toString("base64url");
}
function decodeCursor(token) {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf-8");
    const parts = decoded.split(":");
    if (parts.length < 3) return null;
    return { entryId: parts[0], offset: parseInt(parts[1], 10), pageSize: parseInt(parts[2], 10) };
  } catch {
    return null;
  }
}
function evictIfNeeded() {
  if (cache.size < MAX_CACHE_SIZE) return;
  let oldest = null;
  let oldestTime = Infinity;
  for (const [k, v] of cache) {
    if (v.lastAccessedAt < oldestTime) {
      oldestTime = v.lastAccessedAt;
      oldest = k;
    }
  }
  if (oldest) cache.delete(oldest);
}

// src/tools/schema/SchemaBuilder.ts
var SchemaBuilder = class _SchemaBuilder {
  properties = {};
  requiredFields = [];
  static tool() {
    return new _SchemaBuilder();
  }
  projectPath() {
    this.properties["project_path"] = {
      type: "string",
      description: "Absolute path to the project/workspace root. Optional if only one workspace folder is open."
    };
    return this;
  }
  file(description) {
    this.properties["file"] = {
      type: "string",
      description: description ?? "File path relative to the project root."
    };
    return this;
  }
  lineAndColumn() {
    this.properties["line"] = {
      type: "integer",
      description: "1-based line number."
    };
    this.properties["column"] = {
      type: "integer",
      description: "1-based column number."
    };
    return this;
  }
  stringProperty(name, description) {
    this.properties[name] = { type: "string", description };
    return this;
  }
  intProperty(name, description) {
    this.properties[name] = { type: "integer", description };
    return this;
  }
  boolProperty(name, description) {
    this.properties[name] = { type: "boolean", description };
    return this;
  }
  enumProperty(name, description, values) {
    this.properties[name] = { type: "string", description, enum: values };
    return this;
  }
  property(name, schema) {
    this.properties[name] = schema;
    return this;
  }
  required(...names) {
    this.requiredFields.push(...names);
    return this;
  }
  pageSize(description) {
    this.properties["pageSize"] = {
      type: "integer",
      description: description ?? "Number of results per page."
    };
    return this;
  }
  cursor() {
    this.properties["cursor"] = {
      type: "string",
      description: "Opaque cursor token from a previous response to fetch the next page."
    };
    return this;
  }
  build() {
    const schema = {
      type: "object",
      properties: this.properties
    };
    if (this.requiredFields.length > 0) {
      schema["required"] = this.requiredFields;
    }
    return schema;
  }
};

// src/constants/McpConstants.ts
var MCP_PROTOCOL_VERSION = "2025-03-26";
var DEFAULT_SERVER_PORT = 29170;
var STREAMABLE_HTTP_ENDPOINT_PATH = "/index-mcp/streamable-http";

// src/constants/ToolNames.ts
var ToolNames_exports = {};
__export(ToolNames_exports, {
  BUILD_PROJECT: () => BUILD_PROJECT,
  CALL_HIERARCHY: () => CALL_HIERARCHY,
  DIAGNOSTICS: () => DIAGNOSTICS,
  FILE_STRUCTURE: () => FILE_STRUCTURE,
  FIND_CLASS: () => FIND_CLASS,
  FIND_DEFINITION: () => FIND_DEFINITION,
  FIND_FILE: () => FIND_FILE,
  FIND_IMPLEMENTATIONS: () => FIND_IMPLEMENTATIONS,
  FIND_REFERENCES: () => FIND_REFERENCES,
  FIND_SYMBOL: () => FIND_SYMBOL,
  GET_ACTIVE_FILE: () => GET_ACTIVE_FILE,
  INDEX_STATUS: () => INDEX_STATUS,
  MOVE_FILE: () => MOVE_FILE,
  OPEN_FILE: () => OPEN_FILE,
  OPTIMIZE_IMPORTS: () => OPTIMIZE_IMPORTS,
  READ_FILE: () => READ_FILE,
  REFACTOR_RENAME: () => REFACTOR_RENAME,
  REFORMAT_CODE: () => REFORMAT_CODE,
  SEARCH_TEXT: () => SEARCH_TEXT,
  SYNC_FILES: () => SYNC_FILES,
  TYPE_HIERARCHY: () => TYPE_HIERARCHY
});
var FIND_REFERENCES = "ide_find_references";
var FIND_DEFINITION = "ide_find_definition";
var FIND_CLASS = "ide_find_class";
var FIND_FILE = "ide_find_file";
var SEARCH_TEXT = "ide_search_text";
var READ_FILE = "ide_read_file";
var TYPE_HIERARCHY = "ide_type_hierarchy";
var CALL_HIERARCHY = "ide_call_hierarchy";
var FIND_IMPLEMENTATIONS = "ide_find_implementations";
var FIND_SYMBOL = "ide_find_symbol";
var FILE_STRUCTURE = "ide_file_structure";
var DIAGNOSTICS = "ide_diagnostics";
var INDEX_STATUS = "ide_index_status";
var SYNC_FILES = "ide_sync_files";
var BUILD_PROJECT = "ide_build_project";
var GET_ACTIVE_FILE = "ide_get_active_file";
var OPEN_FILE = "ide_open_file";
var REFACTOR_RENAME = "ide_refactor_rename";
var MOVE_FILE = "ide_move_file";
var REFORMAT_CODE = "ide_reformat_code";
var OPTIMIZE_IMPORTS = "ide_optimize_imports";

// src/constants/JsonRpcMethods.ts
var INITIALIZE = "initialize";
var TOOLS_CALL = "tools/call";

// src/constants/ErrorMessages.ts
function toolNotFound(name) {
  return `Tool not found: ${name}`;
}

// test/suite/unit.test.ts
describe("JsonRpcModels", () => {
  it("createJsonRpcResponse wraps result", () => {
    const res = createJsonRpcResponse(1, { foo: "bar" });
    assert.strictEqual(res.jsonrpc, "2.0");
    assert.strictEqual(res.id, 1);
    assert.deepStrictEqual(res.result, { foo: "bar" });
    assert.strictEqual(res.error, void 0);
  });
  it("createJsonRpcError wraps error", () => {
    const res = createJsonRpcError(null, JsonRpcErrorCodes.PARSE_ERROR, "bad");
    assert.strictEqual(res.jsonrpc, "2.0");
    assert.strictEqual(res.id, null);
    assert.strictEqual(res.error?.code, -32700);
    assert.strictEqual(res.error?.message, "bad");
  });
  it("handles undefined id by defaulting to null", () => {
    const res = createJsonRpcResponse(void 0, {});
    assert.strictEqual(res.id, null);
  });
});
describe("PaginationService", () => {
  it("returns all items when count <= pageSize", () => {
    const items = [1, 2, 3];
    const { firstPage } = createCursor(items, 10);
    assert.deepStrictEqual(firstPage.items, [1, 2, 3]);
    assert.strictEqual(firstPage.hasMore, false);
    assert.strictEqual(firstPage.nextCursor, void 0);
  });
  it("paginates when count > pageSize", () => {
    const items = Array.from({ length: 25 }, (_, i) => i);
    const { firstPage } = createCursor(items, 10);
    assert.strictEqual(firstPage.items.length, 10);
    assert.strictEqual(firstPage.hasMore, true);
    assert.ok(firstPage.nextCursor);
    const secondResult = getPage(firstPage.nextCursor);
    assert.ok(secondResult.ok);
    if (secondResult.ok) {
      assert.strictEqual(secondResult.page.items.length, 10);
      assert.strictEqual(secondResult.page.hasMore, true);
    }
  });
  it("returns error for invalid cursor", () => {
    const result = getPage("not-a-real-cursor");
    assert.strictEqual(result.ok, false);
  });
});
describe("SchemaBuilder", () => {
  it("builds a basic schema", () => {
    const schema = SchemaBuilder.tool().projectPath().file().lineAndColumn().build();
    assert.strictEqual(schema["type"], "object");
    const props = schema["properties"];
    assert.ok(props["project_path"]);
    assert.ok(props["file"]);
    assert.ok(props["line"]);
    assert.ok(props["column"]);
  });
  it("supports enum properties", () => {
    const schema = SchemaBuilder.tool().enumProperty("mode", "desc", ["a", "b"]).build();
    const props = schema["properties"];
    assert.deepStrictEqual(props["mode"]["enum"], ["a", "b"]);
  });
  it("supports required fields", () => {
    const schema = SchemaBuilder.tool().stringProperty("name", "desc").required("name").build();
    assert.deepStrictEqual(schema["required"], ["name"]);
  });
});
describe("Constants", () => {
  it("McpConstants has expected values", () => {
    assert.strictEqual(MCP_PROTOCOL_VERSION, "2025-03-26");
    assert.strictEqual(DEFAULT_SERVER_PORT, 29170);
    assert.ok(STREAMABLE_HTTP_ENDPOINT_PATH.includes("streamable"));
  });
  it("ToolNames are unique", () => {
    const values = Object.values(ToolNames_exports);
    const unique = new Set(values);
    assert.strictEqual(values.length, unique.size, "Tool names must be unique");
  });
  it("JsonRpcMethods has expected values", () => {
    assert.strictEqual(INITIALIZE, "initialize");
    assert.strictEqual(TOOLS_CALL, "tools/call");
  });
  it("ErrorMessages.toolNotFound includes name", () => {
    assert.ok(toolNotFound("foo").includes("foo"));
  });
});
