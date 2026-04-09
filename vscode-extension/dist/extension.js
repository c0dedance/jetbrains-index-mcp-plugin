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
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/extension.ts
var extension_exports = {};
__export(extension_exports, {
  activate: () => activate,
  deactivate: () => deactivate
});
module.exports = __toCommonJS(extension_exports);
var vscode31 = __toESM(require("vscode"));

// src/server/McpServerService.ts
var vscode27 = __toESM(require("vscode"));

// src/constants/McpConstants.ts
var MCP_PROTOCOL_VERSION = "2025-03-26";
var LEGACY_MCP_PROTOCOL_VERSION = "2024-11-05";
var STREAMABLE_HTTP_MCP_PROTOCOL_VERSION = MCP_PROTOCOL_VERSION;
var SERVER_NAME = "vscode-index";
var SERVER_VERSION = "1.0.0";
var SERVER_DESCRIPTION = "VS Code Index MCP Server \u2013 exposes IDE intelligence to coding agents";
var DEFAULT_SERVER_HOST = "127.0.0.1";
var DEFAULT_SERVER_PORT = 29170;
var MCP_ENDPOINT_PATH = "/index-mcp";
var SSE_ENDPOINT_PATH = "/index-mcp/sse";
var STREAMABLE_HTTP_ENDPOINT_PATH = "/index-mcp/streamable-http";
var SESSION_ID_PARAM = "sessionId";
var MCP_SESSION_ID_HEADER = "Mcp-Session-Id";

// src/tools/ToolRegistry.ts
var vscode23 = __toESM(require("vscode"));

// src/tools/navigation/FindUsagesTool.ts
var vscode2 = __toESM(require("vscode"));

// src/tools/AbstractMcpTool.ts
var vscode = __toESM(require("vscode"));
var path = __toESM(require("path"));
var fs = __toESM(require("fs"));
var AbstractMcpTool = class {
  async execute(folder, args) {
    return this.doExecute(folder, args);
  }
  // ── File resolution ─────────────────────────────────────────
  resolveFileUri(folder, filePath) {
    if (path.isAbsolute(filePath)) {
      if (filePath.startsWith(folder.uri.fsPath)) {
        return vscode.Uri.file(filePath);
      }
      return void 0;
    }
    const absolute = path.join(folder.uri.fsPath, filePath);
    if (fs.existsSync(absolute)) {
      return vscode.Uri.file(absolute);
    }
    return void 0;
  }
  getRelativePath(folder, uri) {
    return path.relative(folder.uri.fsPath, uri.fsPath);
  }
  toPosition(line, column) {
    return new vscode.Position(Math.max(0, line - 1), Math.max(0, column - 1));
  }
  // ── Document helpers ────────────────────────────────────────
  async openDocument(uri) {
    return vscode.workspace.openTextDocument(uri);
  }
  getLineText(doc, line) {
    const idx = line - 1;
    if (idx < 0 || idx >= doc.lineCount) return "";
    return doc.lineAt(idx).text;
  }
  // ── Result helpers ──────────────────────────────────────────
  createSuccessResult(text) {
    return { content: [{ type: "text", text }], isError: false };
  }
  createErrorResult(message) {
    return { content: [{ type: "text", text: message }], isError: true };
  }
  createJsonResult(data) {
    return { content: [{ type: "text", text: JSON.stringify(data) }], isError: false };
  }
  // ── Param helpers ───────────────────────────────────────────
  getString(args, key) {
    const v = args[key];
    return typeof v === "string" ? v : void 0;
  }
  getNumber(args, key) {
    const v = args[key];
    return typeof v === "number" ? v : void 0;
  }
  getBoolean(args, key) {
    const v = args[key];
    return typeof v === "boolean" ? v : void 0;
  }
};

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

// src/server/PaginationService.ts
var MAX_CACHE_SIZE = 20;
var TTL_MS = 10 * 60 * 1e3;
var MAX_CACHED_ITEMS = 5e3;
var MAX_PAGE_SIZE = 500;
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

// src/constants/ToolNames.ts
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

// src/tools/navigation/FindUsagesTool.ts
var FindUsagesTool = class extends AbstractMcpTool {
  name = FIND_REFERENCES;
  description = "Find all references to a symbol across the project. Returns file locations with line numbers and context snippets. Supports pagination via cursor tokens.";
  inputSchema = SchemaBuilder.tool().projectPath().file("File path relative to project root containing the symbol.").lineAndColumn().pageSize().cursor().build();
  async doExecute(folder, args) {
    const cursorToken = this.getString(args, "cursor");
    if (cursorToken) {
      const pageSize2 = this.getNumber(args, "pageSize");
      const result2 = getPage(cursorToken, pageSize2);
      if (!result2.ok) return this.createErrorResult(result2.message);
      const entries2 = result2.page.items;
      const res = {
        references: entries2,
        totalCount: entries2.length,
        nextCursor: result2.page.nextCursor,
        stale: result2.page.stale
      };
      return this.createJsonResult(res);
    }
    const file = this.getString(args, "file");
    const line = this.getNumber(args, "line");
    const column = this.getNumber(args, "column");
    if (!file || line === void 0 || column === void 0) {
      return this.createErrorResult("Missing required parameters: file, line, column");
    }
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const position = this.toPosition(line, column);
    const locations = await vscode2.commands.executeCommand(
      "vscode.executeReferenceProvider",
      doc.uri,
      position
    );
    if (!locations || locations.length === 0) {
      return this.createJsonResult({ references: [], totalCount: 0 });
    }
    const entries = [];
    for (const loc of locations) {
      const refDoc = await vscode2.workspace.openTextDocument(loc.uri);
      const context = refDoc.lineAt(loc.range.start.line).text.trim();
      entries.push({
        file: this.getRelativePath(folder, loc.uri),
        line: loc.range.start.line + 1,
        column: loc.range.start.character + 1,
        endLine: loc.range.end.line + 1,
        endColumn: loc.range.end.character + 1,
        context
      });
    }
    const pageSize = this.getNumber(args, "pageSize") ?? 50;
    const ps = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE);
    const { firstPage } = createCursor(entries, ps);
    const result = {
      references: firstPage.items,
      totalCount: entries.length,
      nextCursor: firstPage.nextCursor,
      stale: firstPage.stale
    };
    return this.createJsonResult(result);
  }
};

// src/tools/navigation/FindDefinitionTool.ts
var vscode3 = __toESM(require("vscode"));
var FindDefinitionTool = class extends AbstractMcpTool {
  name = FIND_DEFINITION;
  description = "Find the definition location of a symbol. Returns file path, line, and column of the definition.";
  inputSchema = SchemaBuilder.tool().projectPath().file("File path relative to project root containing the symbol.").lineAndColumn().build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    const line = this.getNumber(args, "line");
    const column = this.getNumber(args, "column");
    if (!file || line === void 0 || column === void 0) {
      return this.createErrorResult("Missing required parameters: file, line, column");
    }
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const position = this.toPosition(line, column);
    const locations = await vscode3.commands.executeCommand(
      "vscode.executeDefinitionProvider",
      doc.uri,
      position
    );
    if (!locations || locations.length === 0) {
      return this.createJsonResult({ definitions: [] });
    }
    const entries = [];
    for (const loc of locations) {
      const targetUri = "targetUri" in loc ? loc.targetUri : loc.uri;
      const targetRange = "targetRange" in loc ? loc.targetRange : loc.range;
      let context;
      try {
        const defDoc = await vscode3.workspace.openTextDocument(targetUri);
        context = defDoc.lineAt(targetRange.start.line).text.trim();
      } catch {
      }
      entries.push({
        file: this.getRelativePath(folder, targetUri),
        line: targetRange.start.line + 1,
        column: targetRange.start.character + 1,
        endLine: targetRange.end.line + 1,
        endColumn: targetRange.end.character + 1,
        context
      });
    }
    return this.createJsonResult({ definitions: entries });
  }
};

// src/tools/navigation/FindClassTool.ts
var vscode4 = __toESM(require("vscode"));
var CLASS_KINDS = /* @__PURE__ */ new Set([
  vscode4.SymbolKind.Class,
  vscode4.SymbolKind.Interface,
  vscode4.SymbolKind.Enum,
  vscode4.SymbolKind.Struct
]);
function symbolKindName(kind) {
  return vscode4.SymbolKind[kind] ?? "Unknown";
}
var FindClassTool = class extends AbstractMcpTool {
  name = FIND_CLASS;
  description = "Search for classes, interfaces, enums, or structs by name using the IDE index. Supports camelCase, substring, and wildcard matching depending on the language server.";
  inputSchema = SchemaBuilder.tool().projectPath().stringProperty("query", "Class name or pattern to search for.").pageSize().cursor().build();
  async doExecute(folder, args) {
    const cursorToken = this.getString(args, "cursor");
    if (cursorToken) {
      const ps = this.getNumber(args, "pageSize");
      const result = getPage(cursorToken, ps);
      if (!result.ok) return this.createErrorResult(result.message);
      const entries2 = result.page.items;
      return this.createJsonResult({
        classes: entries2,
        totalCount: entries2.length,
        nextCursor: result.page.nextCursor,
        stale: result.page.stale
      });
    }
    const query = this.getString(args, "query");
    if (!query) return this.createErrorResult("Missing required parameter: query");
    const symbols = await vscode4.commands.executeCommand(
      "vscode.executeWorkspaceSymbolProvider",
      query
    );
    if (!symbols || symbols.length === 0) {
      return this.createJsonResult({ classes: [], totalCount: 0 });
    }
    const entries = symbols.filter((s) => CLASS_KINDS.has(s.kind)).map((s) => ({
      name: s.name,
      qualifiedName: s.containerName ? `${s.containerName}.${s.name}` : s.name,
      file: this.getRelativePath(folder, s.location.uri),
      line: s.location.range.start.line + 1,
      column: s.location.range.start.character + 1,
      kind: symbolKindName(s.kind),
      containerName: s.containerName || void 0
    }));
    const pageSize = Math.min(Math.max(1, this.getNumber(args, "pageSize") ?? 50), MAX_PAGE_SIZE);
    const { firstPage } = createCursor(entries, pageSize);
    return this.createJsonResult({
      classes: firstPage.items,
      totalCount: entries.length,
      nextCursor: firstPage.nextCursor,
      stale: firstPage.stale
    });
  }
};

// src/tools/navigation/FindFileTool.ts
var vscode5 = __toESM(require("vscode"));
var path2 = __toESM(require("path"));
var FindFileTool = class extends AbstractMcpTool {
  name = FIND_FILE;
  description = "Search for files by name using the IDE file index. Supports glob patterns. Returns matching file paths.";
  inputSchema = SchemaBuilder.tool().projectPath().stringProperty("query", 'File name or glob pattern to search for (e.g. "*.ts", "MyComponent").').pageSize().cursor().build();
  async doExecute(folder, args) {
    const cursorToken = this.getString(args, "cursor");
    if (cursorToken) {
      const ps = this.getNumber(args, "pageSize");
      const result = getPage(cursorToken, ps);
      if (!result.ok) return this.createErrorResult(result.message);
      const entries2 = result.page.items;
      return this.createJsonResult({
        files: entries2,
        totalCount: entries2.length,
        nextCursor: result.page.nextCursor,
        stale: result.page.stale
      });
    }
    const query = this.getString(args, "query");
    if (!query) return this.createErrorResult("Missing required parameter: query");
    const isGlob = /[*?{}\[\]]/.test(query);
    const pattern = isGlob ? query : `**/*${query}*`;
    const uris = await vscode5.workspace.findFiles(
      new vscode5.RelativePattern(folder, pattern),
      "**/node_modules/**",
      500
    );
    const entries = uris.map((u) => ({
      name: path2.basename(u.fsPath),
      path: this.getRelativePath(folder, u)
    }));
    const pageSize = Math.min(Math.max(1, this.getNumber(args, "pageSize") ?? 50), MAX_PAGE_SIZE);
    const { firstPage } = createCursor(entries, pageSize);
    return this.createJsonResult({
      files: firstPage.items,
      totalCount: entries.length,
      nextCursor: firstPage.nextCursor,
      stale: firstPage.stale
    });
  }
};

// src/tools/navigation/SearchTextTool.ts
var vscode6 = __toESM(require("vscode"));
var cp = __toESM(require("child_process"));
var path3 = __toESM(require("path"));
var SearchTextTool = class extends AbstractMcpTool {
  name = SEARCH_TEXT;
  description = "Search for text across the project using ripgrep. Returns matching lines with file paths and context.";
  inputSchema = SchemaBuilder.tool().projectPath().stringProperty("query", "Text or regex pattern to search for.").boolProperty("regex", "Treat query as a regular expression. Default: false.").boolProperty("caseSensitive", "Case-sensitive search. Default: false.").stringProperty("includePattern", 'Glob pattern for files to include (e.g. "*.ts").').stringProperty("excludePattern", "Glob pattern for files to exclude.").intProperty("contextLines", "Number of surrounding context lines to include. Default: 0.").pageSize().cursor().build();
  async doExecute(folder, args) {
    const cursorToken = this.getString(args, "cursor");
    if (cursorToken) {
      const ps = this.getNumber(args, "pageSize");
      const result = getPage(cursorToken, ps);
      if (!result.ok) return this.createErrorResult(result.message);
      const entries = result.page.items;
      return this.createJsonResult({
        matches: entries,
        totalCount: entries.length,
        nextCursor: result.page.nextCursor,
        stale: result.page.stale
      });
    }
    const query = this.getString(args, "query");
    if (!query) return this.createErrorResult("Missing required parameter: query");
    const isRegex = this.getBoolean(args, "regex") ?? false;
    const caseSensitive = this.getBoolean(args, "caseSensitive") ?? false;
    const includePattern = this.getString(args, "includePattern");
    const excludePattern = this.getString(args, "excludePattern");
    const rgArgs = ["--json", "--line-number", "--no-heading", "--max-count=500"];
    if (!caseSensitive) rgArgs.push("--ignore-case");
    if (!isRegex) rgArgs.push("--fixed-strings");
    if (includePattern) rgArgs.push("--glob", includePattern);
    if (excludePattern) rgArgs.push("--glob", `!${excludePattern}`);
    rgArgs.push("--", query, ".");
    try {
      const output = await this.runRipgrep(rgArgs, folder.uri.fsPath);
      const entries = this.parseRipgrepJson(output, folder);
      const pageSize = Math.min(Math.max(1, this.getNumber(args, "pageSize") ?? 50), MAX_PAGE_SIZE);
      const { firstPage } = createCursor(entries, pageSize);
      return this.createJsonResult({
        matches: firstPage.items,
        totalCount: entries.length,
        nextCursor: firstPage.nextCursor,
        stale: firstPage.stale
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Search failed";
      if (msg.includes("exit code 1")) {
        return this.createJsonResult({ matches: [], totalCount: 0 });
      }
      return this.createErrorResult(`Text search failed: ${msg}`);
    }
  }
  runRipgrep(args, cwd) {
    return new Promise((resolve2, reject) => {
      const rgPath = this.findRipgrep();
      const proc = cp.spawn(rgPath, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
      const chunks = [];
      proc.stdout.on("data", (d) => chunks.push(d));
      let stderr = "";
      proc.stderr.on("data", (d) => {
        stderr += d.toString();
      });
      proc.on("close", (code) => {
        if (code === 0 || code === 1) {
          resolve2(Buffer.concat(chunks).toString("utf-8"));
        } else {
          reject(new Error(`rg exit code ${code}: ${stderr}`));
        }
      });
      proc.on("error", reject);
    });
  }
  findRipgrep() {
    try {
      const rgPath = vscode6["env"];
    } catch {
    }
    return "rg";
  }
  parseRipgrepJson(output, folder) {
    const results = [];
    for (const line of output.split("\n")) {
      if (!line.trim()) continue;
      try {
        const obj = JSON.parse(line);
        if (obj.type === "match") {
          const data = obj.data;
          const filePath = typeof data.path?.text === "string" ? data.path.text : "";
          const relPath = path3.isAbsolute(filePath) ? path3.relative(folder.uri.fsPath, filePath) : filePath;
          const lineNum = data.line_number ?? 1;
          const context = typeof data.lines?.text === "string" ? data.lines.text.trimEnd() : "";
          const col = data.submatches?.[0]?.start ?? 0;
          results.push({
            file: relPath,
            line: lineNum,
            column: col + 1,
            context
          });
        }
      } catch {
      }
    }
    return results;
  }
};

// src/tools/navigation/ReadFileTool.ts
var vscode7 = __toESM(require("vscode"));
var ReadFileTool = class extends AbstractMcpTool {
  name = READ_FILE;
  description = "Read file content by path. Returns the file text, line count, and detected language.";
  inputSchema = SchemaBuilder.tool().projectPath().file("File path relative to project root.").intProperty("startLine", "First line to read (1-based). Omit to start from beginning.").intProperty("endLine", "Last line to read (1-based, inclusive). Omit to read to end.").build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    if (!file) return this.createErrorResult("Missing required parameter: file");
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const startLine = this.getNumber(args, "startLine");
    const endLine = this.getNumber(args, "endLine");
    let content;
    if (startLine !== void 0 || endLine !== void 0) {
      const s = Math.max(0, (startLine ?? 1) - 1);
      const e = Math.min(doc.lineCount, endLine ?? doc.lineCount);
      const range = new vscode7.Range(s, 0, e, 0);
      content = doc.getText(range);
    } else {
      content = doc.getText();
    }
    const result = {
      file: this.getRelativePath(folder, uri),
      content,
      lineCount: doc.lineCount,
      language: doc.languageId
    };
    return this.createJsonResult(result);
  }
};

// src/tools/navigation/TypeHierarchyTool.ts
var vscode8 = __toESM(require("vscode"));
var TypeHierarchyTool = class extends AbstractMcpTool {
  name = TYPE_HIERARCHY;
  description = "Get the type hierarchy (supertypes and subtypes) for a class or interface. Requires a language extension that supports the TypeHierarchy API.";
  inputSchema = SchemaBuilder.tool().projectPath().file().lineAndColumn().intProperty("depth", "Maximum hierarchy depth. Default: 3.").build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    const line = this.getNumber(args, "line");
    const column = this.getNumber(args, "column");
    if (!file || line === void 0 || column === void 0) {
      return this.createErrorResult("Missing required parameters: file, line, column");
    }
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const position = this.toPosition(line, column);
    const items = await vscode8.commands.executeCommand(
      "vscode.prepareTypeHierarchy",
      doc.uri,
      position
    );
    if (!items || items.length === 0) {
      return this.createErrorResult("No type hierarchy available at this position. Ensure a language extension with TypeHierarchy support is installed.");
    }
    const root = items[0];
    const depth = this.getNumber(args, "depth") ?? 3;
    const supertypes = await this.collectHierarchy(root, "supertypes", depth, folder);
    const subtypes = await this.collectHierarchy(root, "subtypes", depth, folder);
    const result = {
      element: this.toTypeElement(root, folder),
      supertypes,
      subtypes
    };
    return this.createJsonResult(result);
  }
  async collectHierarchy(item, direction, depth, folder) {
    if (depth <= 0) return [];
    const cmd = direction === "supertypes" ? "vscode.provideTypeHierarchySupertypes" : "vscode.provideTypeHierarchySubtypes";
    const children = await vscode8.commands.executeCommand(cmd, item);
    if (!children) return [];
    return children.map((c) => this.toTypeElement(c, folder));
  }
  toTypeElement(item, folder) {
    return {
      name: item.name,
      qualifiedName: item.detail || void 0,
      file: this.getRelativePath(folder, item.uri),
      line: item.range.start.line + 1,
      kind: vscode8.SymbolKind[item.kind] ?? "Unknown"
    };
  }
};

// src/tools/navigation/CallHierarchyTool.ts
var vscode9 = __toESM(require("vscode"));
var CallHierarchyTool = class extends AbstractMcpTool {
  name = CALL_HIERARCHY;
  description = "Get the call hierarchy (callers or callees) for a function or method. Requires a language extension that supports the CallHierarchy API.";
  inputSchema = SchemaBuilder.tool().projectPath().file().lineAndColumn().enumProperty("direction", "Direction of the call hierarchy.", ["callers", "callees"]).intProperty("depth", "Maximum traversal depth. Default: 2.").build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    const line = this.getNumber(args, "line");
    const column = this.getNumber(args, "column");
    if (!file || line === void 0 || column === void 0) {
      return this.createErrorResult("Missing required parameters: file, line, column");
    }
    const direction = this.getString(args, "direction") ?? "callers";
    const depth = this.getNumber(args, "depth") ?? 2;
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const position = this.toPosition(line, column);
    const items = await vscode9.commands.executeCommand(
      "vscode.prepareCallHierarchy",
      doc.uri,
      position
    );
    if (!items || items.length === 0) {
      return this.createErrorResult("No call hierarchy available at this position.");
    }
    const root = items[0];
    const calls = await this.collectCalls(root, direction, depth, folder);
    const result = {
      element: this.toCallElement(root, folder),
      calls
    };
    return this.createJsonResult(result);
  }
  async collectCalls(item, direction, depth, folder) {
    if (depth <= 0) return [];
    if (direction === "callers") {
      const incoming = await vscode9.commands.executeCommand(
        "vscode.provideIncomingCalls",
        item
      );
      if (!incoming) return [];
      return incoming.map((c) => this.toCallElement(c.from, folder));
    } else {
      const outgoing = await vscode9.commands.executeCommand(
        "vscode.provideOutgoingCalls",
        item
      );
      if (!outgoing) return [];
      return outgoing.map((c) => this.toCallElement(c.to, folder));
    }
  }
  toCallElement(item, folder) {
    return {
      name: item.name,
      detail: item.detail || void 0,
      file: this.getRelativePath(folder, item.uri),
      line: item.range.start.line + 1,
      column: item.range.start.character + 1
    };
  }
};

// src/tools/navigation/FindImplementationsTool.ts
var vscode10 = __toESM(require("vscode"));
var FindImplementationsTool = class extends AbstractMcpTool {
  name = FIND_IMPLEMENTATIONS;
  description = "Find implementations of an interface, abstract class, or abstract method. Returns file locations of implementing types or methods.";
  inputSchema = SchemaBuilder.tool().projectPath().file().lineAndColumn().pageSize().cursor().build();
  async doExecute(folder, args) {
    const cursorToken = this.getString(args, "cursor");
    if (cursorToken) {
      const ps = this.getNumber(args, "pageSize");
      const result = getPage(cursorToken, ps);
      if (!result.ok) return this.createErrorResult(result.message);
      const entries2 = result.page.items;
      return this.createJsonResult({
        implementations: entries2,
        totalCount: entries2.length,
        nextCursor: result.page.nextCursor,
        stale: result.page.stale
      });
    }
    const file = this.getString(args, "file");
    const line = this.getNumber(args, "line");
    const column = this.getNumber(args, "column");
    if (!file || line === void 0 || column === void 0) {
      return this.createErrorResult("Missing required parameters: file, line, column");
    }
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const position = this.toPosition(line, column);
    const locations = await vscode10.commands.executeCommand(
      "vscode.executeImplementationProvider",
      doc.uri,
      position
    );
    if (!locations || locations.length === 0) {
      return this.createJsonResult({ implementations: [], totalCount: 0 });
    }
    const entries = [];
    for (const loc of locations) {
      let name = "";
      try {
        const implDoc = await vscode10.workspace.openTextDocument(loc.uri);
        name = implDoc.lineAt(loc.range.start.line).text.trim();
      } catch {
      }
      entries.push({
        name,
        file: this.getRelativePath(folder, loc.uri),
        line: loc.range.start.line + 1,
        column: loc.range.start.character + 1,
        kind: "implementation"
      });
    }
    const pageSize = Math.min(Math.max(1, this.getNumber(args, "pageSize") ?? 50), MAX_PAGE_SIZE);
    const { firstPage } = createCursor(entries, pageSize);
    return this.createJsonResult({
      implementations: firstPage.items,
      totalCount: entries.length,
      nextCursor: firstPage.nextCursor,
      stale: firstPage.stale
    });
  }
};

// src/tools/navigation/FindSymbolTool.ts
var vscode11 = __toESM(require("vscode"));
function symbolKindName2(kind) {
  return vscode11.SymbolKind[kind] ?? "Unknown";
}
var FindSymbolTool = class extends AbstractMcpTool {
  name = FIND_SYMBOL;
  description = "Search for symbols (classes, methods, fields, variables) by name across the workspace. Uses the workspace symbol provider, which supports fuzzy and camelCase matching.";
  inputSchema = SchemaBuilder.tool().projectPath().stringProperty("query", "Symbol name or pattern to search for.").pageSize().cursor().build();
  async doExecute(folder, args) {
    const cursorToken = this.getString(args, "cursor");
    if (cursorToken) {
      const ps = this.getNumber(args, "pageSize");
      const result = getPage(cursorToken, ps);
      if (!result.ok) return this.createErrorResult(result.message);
      const entries2 = result.page.items;
      return this.createJsonResult({
        symbols: entries2,
        totalCount: entries2.length,
        nextCursor: result.page.nextCursor,
        stale: result.page.stale
      });
    }
    const query = this.getString(args, "query");
    if (!query) return this.createErrorResult("Missing required parameter: query");
    const symbols = await vscode11.commands.executeCommand(
      "vscode.executeWorkspaceSymbolProvider",
      query
    );
    if (!symbols || symbols.length === 0) {
      return this.createJsonResult({ symbols: [], totalCount: 0 });
    }
    const entries = symbols.map((s) => ({
      name: s.name,
      qualifiedName: s.containerName ? `${s.containerName}.${s.name}` : s.name,
      kind: symbolKindName2(s.kind),
      file: this.getRelativePath(folder, s.location.uri),
      line: s.location.range.start.line + 1,
      column: s.location.range.start.character + 1,
      containerName: s.containerName || void 0
    }));
    const pageSize = Math.min(Math.max(1, this.getNumber(args, "pageSize") ?? 50), MAX_PAGE_SIZE);
    const { firstPage } = createCursor(entries, pageSize);
    return this.createJsonResult({
      symbols: firstPage.items,
      totalCount: entries.length,
      nextCursor: firstPage.nextCursor,
      stale: firstPage.stale
    });
  }
};

// src/tools/navigation/FileStructureTool.ts
var vscode12 = __toESM(require("vscode"));
var FileStructureTool = class extends AbstractMcpTool {
  name = FILE_STRUCTURE;
  description = "Get the hierarchical structure of a source file (classes, methods, fields). Similar to the Outline view in VS Code. Requires a language extension with DocumentSymbol support.";
  inputSchema = SchemaBuilder.tool().projectPath().file("File path relative to project root.").build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    if (!file) return this.createErrorResult("Missing required parameter: file");
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const symbols = await vscode12.commands.executeCommand(
      "vscode.executeDocumentSymbolProvider",
      doc.uri
    );
    if (!symbols || symbols.length === 0) {
      return this.createJsonResult({
        file: this.getRelativePath(folder, uri),
        structure: []
      });
    }
    const structure = symbols.map((s) => this.toStructureNode(s, folder, uri));
    return this.createJsonResult({
      file: this.getRelativePath(folder, uri),
      structure
    });
  }
  toStructureNode(symbol, folder, fileUri) {
    const node = {
      name: symbol.name,
      kind: vscode12.SymbolKind[symbol.kind] ?? "Unknown",
      detail: symbol.detail || void 0,
      file: this.getRelativePath(folder, fileUri),
      line: symbol.range.start.line + 1,
      column: symbol.range.start.character + 1
    };
    if (symbol.children && symbol.children.length > 0) {
      node.children = symbol.children.map((c) => this.toStructureNode(c, folder, fileUri));
    }
    return node;
  }
};

// src/tools/intelligence/GetDiagnosticsTool.ts
var vscode13 = __toESM(require("vscode"));
function severityName(sev) {
  switch (sev) {
    case vscode13.DiagnosticSeverity.Error:
      return "error";
    case vscode13.DiagnosticSeverity.Warning:
      return "warning";
    case vscode13.DiagnosticSeverity.Information:
      return "information";
    case vscode13.DiagnosticSeverity.Hint:
      return "hint";
    default:
      return "unknown";
  }
}
var GetDiagnosticsTool = class extends AbstractMcpTool {
  name = DIAGNOSTICS;
  description = "Get code diagnostics (errors, warnings, information, hints) for a file or the entire workspace. Includes messages from language servers, linters, and build tools.";
  inputSchema = SchemaBuilder.tool().projectPath().file("File path relative to project root. Omit to get diagnostics for all files.").enumProperty("severity", "Filter by minimum severity level.", ["error", "warning", "information", "hint"]).intProperty("maxResults", "Maximum number of diagnostics to return. Default: 200.").build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    const severityFilter = this.getString(args, "severity");
    const maxResults = this.getNumber(args, "maxResults") ?? 200;
    let diagnosticPairs;
    if (file) {
      const uri = this.resolveFileUri(folder, file);
      if (!uri) return this.createErrorResult(`File not found: ${file}`);
      const diags = vscode13.languages.getDiagnostics(uri);
      diagnosticPairs = [[uri, diags]];
    } else {
      diagnosticPairs = vscode13.languages.getDiagnostics();
    }
    const minSeverity = this.parseSeverity(severityFilter);
    const entries = [];
    for (const [uri, diags] of diagnosticPairs) {
      if (!uri.fsPath.startsWith(folder.uri.fsPath)) continue;
      for (const d of diags) {
        if (minSeverity !== void 0 && d.severity > minSeverity) continue;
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
          code: typeof d.code === "object" ? String(d.code.value) : d.code !== void 0 ? d.code : void 0
        });
      }
      if (entries.length >= maxResults) break;
    }
    const result = {
      file: file || void 0,
      diagnostics: entries,
      totalCount: entries.length
    };
    return this.createJsonResult(result);
  }
  parseSeverity(s) {
    switch (s) {
      case "error":
        return vscode13.DiagnosticSeverity.Error;
      case "warning":
        return vscode13.DiagnosticSeverity.Warning;
      case "information":
        return vscode13.DiagnosticSeverity.Information;
      case "hint":
        return vscode13.DiagnosticSeverity.Hint;
      default:
        return void 0;
    }
  }
};

// src/tools/project/GetIndexStatusTool.ts
var vscode14 = __toESM(require("vscode"));
var GetIndexStatusTool = class extends AbstractMcpTool {
  name = INDEX_STATUS;
  description = "Check the workspace status. Returns open workspace folders and installed language extensions.";
  inputSchema = SchemaBuilder.tool().projectPath().build();
  async doExecute(_folder, _args) {
    const folders = vscode14.workspace.workspaceFolders ?? [];
    const result = {
      ready: folders.length > 0,
      workspaceFolders: folders.map((f) => f.uri.fsPath),
      message: folders.length > 0 ? `Workspace ready with ${folders.length} folder(s).` : "No workspace folders are open."
    };
    return this.createJsonResult(result);
  }
};

// src/tools/project/SyncFilesTool.ts
var vscode15 = __toESM(require("vscode"));
var SyncFilesTool = class extends AbstractMcpTool {
  name = SYNC_FILES;
  description = "Force VS Code to refresh its file system cache and re-read files from disk. Useful when files have been modified externally.";
  inputSchema = SchemaBuilder.tool().projectPath().build();
  async doExecute(_folder, _args) {
    await vscode15.commands.executeCommand("workbench.action.files.revert");
    return this.createSuccessResult("File system cache refreshed.");
  }
};

// src/tools/project/BuildProjectTool.ts
var vscode16 = __toESM(require("vscode"));
var BuildProjectTool = class extends AbstractMcpTool {
  name = BUILD_PROJECT;
  description = "Build the project using the VS Code task system. Executes the default build task or a named task.";
  inputSchema = SchemaBuilder.tool().projectPath().stringProperty("taskName", "Name of the build task to run. Omit to use the default build task.").build();
  async doExecute(_folder, args) {
    const taskName = this.getString(args, "taskName");
    const tasks2 = await vscode16.tasks.fetchTasks();
    let task;
    if (taskName) {
      task = tasks2.find((t) => t.name === taskName);
      if (!task) {
        return this.createErrorResult(`Build task not found: ${taskName}. Available: ${tasks2.map((t) => t.name).join(", ")}`);
      }
    } else {
      task = tasks2.find((t) => t.group?.id === "build");
      if (!task) {
        return this.createErrorResult("No default build task found. Configure one or specify taskName.");
      }
    }
    return new Promise((resolve2) => {
      const disposable = vscode16.tasks.onDidEndTaskProcess((e) => {
        if (e.execution.task === task) {
          disposable.dispose();
          const result = {
            success: e.exitCode === 0,
            message: e.exitCode === 0 ? `Build task "${task.name}" completed successfully.` : `Build task "${task.name}" failed with exit code ${e.exitCode}.`
          };
          resolve2(this.createJsonResult(result));
        }
      });
      vscode16.tasks.executeTask(task);
    });
  }
};

// src/tools/editor/GetActiveFileTool.ts
var vscode17 = __toESM(require("vscode"));
var GetActiveFileTool = class extends AbstractMcpTool {
  name = GET_ACTIVE_FILE;
  description = "Get the currently active file(s) open in the editor. Returns file path, language, and cursor position.";
  inputSchema = SchemaBuilder.tool().projectPath().build();
  async doExecute(folder, _args) {
    const editors = vscode17.window.visibleTextEditors;
    if (editors.length === 0) {
      return this.createJsonResult({ files: [] });
    }
    const entries = editors.map((e) => {
      const entry = {
        file: this.getRelativePath(folder, e.document.uri),
        language: e.document.languageId
      };
      if (e.selection) {
        entry.line = e.selection.active.line + 1;
        entry.column = e.selection.active.character + 1;
      }
      return entry;
    });
    return this.createJsonResult({ files: entries });
  }
};

// src/tools/editor/OpenFileTool.ts
var vscode18 = __toESM(require("vscode"));
var OpenFileTool = class extends AbstractMcpTool {
  name = OPEN_FILE;
  description = "Open a file in the editor with optional line/column navigation.";
  inputSchema = SchemaBuilder.tool().projectPath().file("File path relative to project root.").lineAndColumn().build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    if (!file) return this.createErrorResult("Missing required parameter: file");
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await vscode18.workspace.openTextDocument(uri);
    const line = this.getNumber(args, "line");
    const column = this.getNumber(args, "column");
    const options = {};
    if (line !== void 0) {
      const pos = this.toPosition(line, column ?? 1);
      options.selection = new vscode18.Range(pos, pos);
    }
    await vscode18.window.showTextDocument(doc, options);
    return this.createSuccessResult(`Opened ${file}`);
  }
};

// src/tools/refactoring/RenameSymbolTool.ts
var vscode19 = __toESM(require("vscode"));
var RenameSymbolTool = class extends AbstractMcpTool {
  name = REFACTOR_RENAME;
  description = "Rename a symbol across the project. Updates all references automatically. Works for any language that has a rename provider (TypeScript, Python, Java, etc.).";
  inputSchema = SchemaBuilder.tool().projectPath().file("File path relative to project root containing the symbol to rename.").lineAndColumn().stringProperty("newName", "New name for the symbol.").build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    const line = this.getNumber(args, "line");
    const column = this.getNumber(args, "column");
    const newName = this.getString(args, "newName");
    if (!file || line === void 0 || column === void 0 || !newName) {
      return this.createErrorResult("Missing required parameters: file, line, column, newName");
    }
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const position = this.toPosition(line, column);
    const edit = await vscode19.commands.executeCommand(
      "vscode.executeDocumentRenameProvider",
      doc.uri,
      position,
      newName
    );
    if (!edit) {
      return this.createErrorResult("Rename not available at this position. Ensure a language extension with rename support is installed.");
    }
    const affectedFiles = /* @__PURE__ */ new Set();
    for (const [entryUri] of edit.entries()) {
      affectedFiles.add(this.getRelativePath(folder, entryUri));
    }
    const applied = await vscode19.workspace.applyEdit(edit);
    const result = {
      renamed: applied,
      affectedFiles: Array.from(affectedFiles),
      message: applied ? `Renamed to "${newName}" across ${affectedFiles.size} file(s).` : "Failed to apply rename."
    };
    return this.createJsonResult(result);
  }
};

// src/tools/refactoring/MoveFileTool.ts
var vscode20 = __toESM(require("vscode"));
var path4 = __toESM(require("path"));
var MoveFileTool = class extends AbstractMcpTool {
  name = MOVE_FILE;
  description = "Move a file to a new directory. Uses WorkspaceEdit.renameFile which triggers reference updates from language extensions that support it.";
  inputSchema = SchemaBuilder.tool().projectPath().file("Current file path relative to project root.").stringProperty("targetDirectory", "Target directory path relative to project root.").boolProperty("updateReferences", "Whether to update references. Default: true.").build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    const targetDir = this.getString(args, "targetDirectory");
    if (!file || !targetDir) {
      return this.createErrorResult("Missing required parameters: file, targetDirectory");
    }
    const oldUri = this.resolveFileUri(folder, file);
    if (!oldUri) return this.createErrorResult(`File not found: ${file}`);
    const fileName = path4.basename(oldUri.fsPath);
    const newDirPath = path4.isAbsolute(targetDir) ? targetDir : path4.join(folder.uri.fsPath, targetDir);
    const newUri = vscode20.Uri.file(path4.join(newDirPath, fileName));
    const edit = new vscode20.WorkspaceEdit();
    edit.renameFile(oldUri, newUri, { overwrite: false, ignoreIfExists: false });
    const applied = await vscode20.workspace.applyEdit(edit);
    const result = {
      moved: applied,
      oldPath: this.getRelativePath(folder, oldUri),
      newPath: path4.relative(folder.uri.fsPath, newUri.fsPath),
      message: applied ? `Moved ${fileName} to ${targetDir}` : "Failed to move file."
    };
    return this.createJsonResult(result);
  }
};

// src/tools/refactoring/ReformatCodeTool.ts
var vscode21 = __toESM(require("vscode"));
var ReformatCodeTool = class extends AbstractMcpTool {
  name = REFORMAT_CODE;
  description = "Reformat code using the configured formatter (Prettier, ESLint, etc.). Requires a formatting extension for the file language.";
  inputSchema = SchemaBuilder.tool().projectPath().file("File path relative to project root.").build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    if (!file) return this.createErrorResult("Missing required parameter: file");
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const edits = await vscode21.commands.executeCommand(
      "vscode.executeFormatDocumentProvider",
      doc.uri,
      { tabSize: 4, insertSpaces: true }
    );
    if (!edits || edits.length === 0) {
      return this.createJsonResult({
        formatted: true,
        file: this.getRelativePath(folder, uri),
        message: "File already formatted or no formatter available."
      });
    }
    const edit = new vscode21.WorkspaceEdit();
    for (const e of edits) {
      edit.replace(doc.uri, e.range, e.newText);
    }
    const applied = await vscode21.workspace.applyEdit(edit);
    if (applied) {
      await doc.save();
    }
    return this.createJsonResult({
      formatted: applied,
      file: this.getRelativePath(folder, uri),
      message: applied ? `Formatted ${file} (${edits.length} edit(s) applied).` : "Failed to apply formatting."
    });
  }
};

// src/tools/refactoring/OptimizeImportsTool.ts
var vscode22 = __toESM(require("vscode"));
var OptimizeImportsTool = class extends AbstractMcpTool {
  name = OPTIMIZE_IMPORTS;
  description = 'Optimize imports (remove unused, sort) without reformatting the rest of the code. Equivalent to the "Organize Imports" command.';
  inputSchema = SchemaBuilder.tool().projectPath().file("File path relative to project root.").build();
  async doExecute(folder, args) {
    const file = this.getString(args, "file");
    if (!file) return this.createErrorResult("Missing required parameter: file");
    const uri = this.resolveFileUri(folder, file);
    if (!uri) return this.createErrorResult(`File not found: ${file}`);
    const doc = await this.openDocument(uri);
    const codeActions = await vscode22.commands.executeCommand(
      "vscode.executeCodeActionProvider",
      doc.uri,
      new vscode22.Range(0, 0, doc.lineCount, 0),
      vscode22.CodeActionKind.SourceOrganizeImports.value
    );
    if (!codeActions || codeActions.length === 0) {
      return this.createJsonResult({
        formatted: true,
        file: this.getRelativePath(folder, uri),
        message: "Imports already organized or no organize-imports provider available."
      });
    }
    let applied = false;
    for (const action of codeActions) {
      if (action.edit) {
        applied = await vscode22.workspace.applyEdit(action.edit) || applied;
      }
    }
    if (applied) {
      await doc.save();
    }
    return this.createJsonResult({
      formatted: applied,
      file: this.getRelativePath(folder, uri),
      message: applied ? `Optimized imports in ${file}.` : "No import changes needed."
    });
  }
};

// src/tools/ToolRegistry.ts
var ToolRegistry = class {
  tools = /* @__PURE__ */ new Map();
  register(tool) {
    this.tools.set(tool.name, tool);
  }
  unregister(name) {
    this.tools.delete(name);
  }
  getTool(name) {
    return this.tools.get(name);
  }
  getAllTools() {
    return Array.from(this.tools.values());
  }
  getToolDefinitions() {
    const disabled = this.getDisabledTools();
    return this.getAllTools().filter((t) => !disabled.has(t.name)).map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }));
  }
  getAllToolDefinitions() {
    return this.getAllTools().map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema
    }));
  }
  registerBuiltInTools() {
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
    this.register(new GetDiagnosticsTool());
    this.register(new GetIndexStatusTool());
    this.register(new SyncFilesTool());
    this.register(new BuildProjectTool());
    this.register(new GetActiveFileTool());
    this.register(new OpenFileTool());
    this.register(new RenameSymbolTool());
    this.register(new MoveFileTool());
    this.register(new ReformatCodeTool());
    this.register(new OptimizeImportsTool());
    console.log(`[MCP] Registered ${this.tools.size} built-in tools`);
  }
  getDisabledTools() {
    const config = vscode23.workspace.getConfiguration("indexMcp");
    const disabled = config.get("disabledTools") ?? [];
    return new Set(disabled);
  }
};

// src/constants/JsonRpcMethods.ts
var INITIALIZE = "initialize";
var NOTIFICATIONS_INITIALIZED = "notifications/initialized";
var TOOLS_LIST = "tools/list";
var TOOLS_CALL = "tools/call";
var PING = "ping";

// src/constants/ErrorMessages.ts
var PARSE_ERROR = "Failed to parse JSON-RPC request";
var MISSING_PARAMS = "Missing params in tools/call request";
var MISSING_TOOL_NAME = "Missing tool name in params";
var UNKNOWN_ERROR = "Unknown error";
function toolNotFound(name) {
  return `Tool not found: ${name}`;
}
function methodNotFound(method) {
  return `Method not found: ${method}`;
}

// src/constants/ParamNames.ts
var NAME = "name";
var ARGUMENTS = "arguments";
var PROJECT_PATH = "project_path";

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

// src/server/ProjectResolver.ts
var vscode24 = __toESM(require("vscode"));
var path5 = __toESM(require("path"));
function resolveProject(projectPath) {
  const folders = vscode24.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    return {
      ok: false,
      error: { message: "No workspace folder is open in VS Code.", availableProjects: [] }
    };
  }
  if (!projectPath) {
    return { ok: true, value: { workspaceFolder: folders[0] } };
  }
  const normalized = normalizePath(projectPath);
  for (const f of folders) {
    if (normalizePath(f.uri.fsPath) === normalized) {
      return { ok: true, value: { workspaceFolder: f } };
    }
  }
  for (const f of folders) {
    if (normalized.startsWith(normalizePath(f.uri.fsPath) + path5.sep)) {
      return { ok: true, value: { workspaceFolder: f } };
    }
  }
  for (const f of folders) {
    if (f.name === projectPath) {
      return { ok: true, value: { workspaceFolder: f } };
    }
  }
  return {
    ok: false,
    error: {
      message: `Project not found: ${projectPath}`,
      availableProjects: folders.map((f) => f.uri.fsPath)
    }
  };
}
function normalizePath(p) {
  return path5.resolve(p);
}

// src/history/CommandHistoryService.ts
var vscode26 = __toESM(require("vscode"));

// src/settings/McpSettings.ts
var vscode25 = __toESM(require("vscode"));
function getServerPort() {
  return vscode25.workspace.getConfiguration("indexMcp").get("serverPort") ?? DEFAULT_SERVER_PORT;
}
function getServerHost() {
  return vscode25.workspace.getConfiguration("indexMcp").get("serverHost") ?? DEFAULT_SERVER_HOST;
}
function getMaxHistorySize() {
  return vscode25.workspace.getConfiguration("indexMcp").get("maxHistorySize") ?? 100;
}

// src/history/CommandHistoryService.ts
var CommandHistoryService = class _CommandHistoryService {
  static instance;
  entries = [];
  counter = 0;
  _onDidChange = new vscode26.EventEmitter();
  onDidChange = this._onDidChange.event;
  recordCommand(toolName, params) {
    const id = `cmd-${++this.counter}`;
    this.entries.push({
      id,
      toolName,
      parameters: params,
      status: "running",
      startedAt: Date.now()
    });
    this.trim();
    this._onDidChange.fire();
    return id;
  }
  updateStatus(toolName, status, result, duration) {
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      if (e.toolName === toolName && e.status === "running") {
        e.status = status;
        e.result = result;
        e.duration = duration;
        break;
      }
    }
    this._onDidChange.fire();
  }
  getEntries() {
    return this.entries;
  }
  clear() {
    this.entries = [];
    this._onDidChange.fire();
  }
  trim() {
    const max = getMaxHistorySize();
    if (this.entries.length > max) {
      this.entries = this.entries.slice(this.entries.length - max);
    }
  }
  dispose() {
    this._onDidChange.dispose();
    _CommandHistoryService.instance = void 0;
  }
};

// src/server/JsonRpcHandler.ts
var JsonRpcHandler = class {
  constructor(toolRegistry) {
    this.toolRegistry = toolRegistry;
  }
  async handleRequest(jsonString, protocolVersion = MCP_PROTOCOL_VERSION) {
    let request;
    try {
      request = JSON.parse(jsonString);
    } catch {
      return JSON.stringify(createJsonRpcError(null, JsonRpcErrorCodes.PARSE_ERROR, PARSE_ERROR));
    }
    if (request.jsonrpc !== "2.0") {
      return JSON.stringify(
        createJsonRpcError(request.id, JsonRpcErrorCodes.INVALID_REQUEST, `Invalid JSON-RPC version: ${request.jsonrpc}. Expected "2.0".`)
      );
    }
    try {
      const response = await this.routeRequest(request, protocolVersion);
      return response ? JSON.stringify(response) : null;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      return JSON.stringify(createJsonRpcError(request.id, JsonRpcErrorCodes.INTERNAL_ERROR, msg));
    }
  }
  async routeRequest(request, protocolVersion) {
    switch (request.method) {
      case INITIALIZE:
        return this.processInitialize(request, protocolVersion);
      case NOTIFICATIONS_INITIALIZED:
        return null;
      case TOOLS_LIST:
        return this.processToolsList(request);
      case TOOLS_CALL:
        return this.processToolCall(request);
      case PING:
        return createJsonRpcResponse(request.id, {});
      default:
        return createJsonRpcError(request.id, JsonRpcErrorCodes.METHOD_NOT_FOUND, methodNotFound(request.method));
    }
  }
  processInitialize(request, protocolVersion) {
    const result = {
      protocolVersion,
      serverInfo: {
        name: SERVER_NAME,
        version: SERVER_VERSION,
        description: SERVER_DESCRIPTION
      },
      capabilities: {
        tools: { listChanged: false }
      }
    };
    return createJsonRpcResponse(request.id, result);
  }
  processToolsList(request) {
    const tools = this.toolRegistry.getToolDefinitions();
    const result = { tools };
    return createJsonRpcResponse(request.id, result);
  }
  async processToolCall(request) {
    const params = request.params;
    if (!params) {
      return createJsonRpcError(request.id, JsonRpcErrorCodes.INVALID_PARAMS, MISSING_PARAMS);
    }
    const toolName = params[NAME];
    if (!toolName) {
      return createJsonRpcError(request.id, JsonRpcErrorCodes.INVALID_PARAMS, MISSING_TOOL_NAME);
    }
    const args = params[ARGUMENTS] ?? {};
    const tool = this.toolRegistry.getTool(toolName);
    if (!tool) {
      return createJsonRpcError(request.id, JsonRpcErrorCodes.METHOD_NOT_FOUND, toolNotFound(toolName));
    }
    const projectPath = args[PROJECT_PATH];
    const projectResult = resolveProject(projectPath);
    if (!projectResult.ok) {
      const errorResult = {
        content: [{ type: "text", text: `${projectResult.error.message}
Available projects: ${projectResult.error.availableProjects.join(", ")}` }],
        isError: true
      };
      return createJsonRpcResponse(request.id, errorResult);
    }
    const folder = projectResult.value.workspaceFolder;
    CommandHistoryService.instance?.recordCommand(toolName, args);
    const startTime = Date.now();
    try {
      const result = await tool.execute(folder, args);
      const duration = Date.now() - startTime;
      const summary = result.content[0]?.type === "text" ? result.content[0].text : void 0;
      CommandHistoryService.instance?.updateStatus(
        toolName,
        result.isError ? "error" : "success",
        summary,
        duration
      );
      return createJsonRpcResponse(request.id, result);
    } catch (e) {
      const duration = Date.now() - startTime;
      const msg = e instanceof Error ? e.message : UNKNOWN_ERROR;
      CommandHistoryService.instance?.updateStatus(toolName, "error", msg, duration);
      const errorResult = {
        content: [{ type: "text", text: msg }],
        isError: true
      };
      return createJsonRpcResponse(request.id, errorResult);
    }
  }
};

// src/server/transport/HttpServer.ts
var http = __toESM(require("http"));
var HttpMcpServer = class {
  server = null;
  sseSessionManager;
  streamableSessionManager;
  handleJsonRpc;
  constructor(sseSessionManager, streamableSessionManager, handler) {
    this.sseSessionManager = sseSessionManager;
    this.streamableSessionManager = streamableSessionManager;
    this.handleJsonRpc = handler;
  }
  async start(host, port) {
    return new Promise((resolve2, reject) => {
      this.server = http.createServer((req, res) => {
        this.route(req, res).catch((err) => {
          console.error("[MCP] Unhandled error in route", err);
          if (!res.writableEnded) {
            res.writeHead(500);
            res.end(JSON.stringify(createJsonRpcError(null, -32603, "Internal server error")));
          }
        });
      });
      this.server.on("error", (err) => {
        if (err.code === "EADDRINUSE") {
          reject(new Error(`Port ${port} is already in use`));
        } else {
          reject(err);
        }
      });
      this.server.listen(port, host, () => {
        console.log(`[MCP] Server started on http://${host}:${port}`);
        resolve2();
      });
    });
  }
  stop() {
    if (this.server) {
      this.server.close();
      this.server = null;
      this.sseSessionManager.closeAllSessions();
      this.streamableSessionManager.closeAllSessions();
      console.log("[MCP] Server stopped");
    }
  }
  isRunning() {
    return this.server !== null && this.server.listening;
  }
  // ── routing ─────────────────────────────────────────────────────
  async route(req, res) {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    const pathname = url.pathname;
    const method = (req.method ?? "GET").toUpperCase();
    if (method === "OPTIONS") {
      this.handleCorsPreflight(req, res);
      return;
    }
    if (pathname === STREAMABLE_HTTP_ENDPOINT_PATH) {
      if (method === "POST") {
        await this.handleStreamablePost(req, res);
      } else if (method === "GET") {
        if (!this.validateOrigin(req, res)) return;
        res.setHeader("Allow", "POST, DELETE");
        res.writeHead(405);
        res.end();
      } else if (method === "DELETE") {
        await this.handleStreamableDelete(req, res);
      } else {
        res.writeHead(405);
        res.end();
      }
      return;
    }
    if (pathname === SSE_ENDPOINT_PATH) {
      if (method === "GET") {
        await this.handleSseConnect(req, res);
      } else if (method === "POST") {
        await this.handleLegacyPost(req, res, url);
      } else {
        res.writeHead(405);
        res.end();
      }
      return;
    }
    if (pathname === MCP_ENDPOINT_PATH) {
      if (method === "POST") {
        await this.handleLegacyPost(req, res, url);
      } else {
        res.writeHead(405);
        res.end();
      }
      return;
    }
    res.writeHead(404);
    res.end("Not found");
  }
  // ── Streamable HTTP (MCP 2025-03-26) ───────────────────────────
  async handleStreamablePost(req, res) {
    if (!this.validateOrigin(req, res)) return;
    const body = await readBody(req);
    if (!body) {
      this.respondJson(res, 400, createJsonRpcError(null, -32700, "Empty request body"));
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      this.respondJson(res, 400, createJsonRpcError(null, -32700, "Parse error"));
      return;
    }
    if (Array.isArray(parsed)) {
      await this.handleStreamableBatch(req, res, parsed);
      return;
    }
    const method = parsed["method"];
    const hasId = parsed["id"] !== void 0 && parsed["id"] !== null;
    if (method === "initialize") {
      await this.handleStreamableInitialize(res, body);
      return;
    }
    if (!this.validateStreamableSession(req, res, parsed["id"])) return;
    if (!method && (parsed["result"] !== void 0 || parsed["error"] !== void 0)) {
      res.writeHead(202);
      res.end();
      return;
    }
    if (!hasId) {
      try {
        await this.handleJsonRpc(body, STREAMABLE_HTTP_MCP_PROTOCOL_VERSION);
      } catch {
      }
      res.writeHead(202);
      res.end();
      return;
    }
    try {
      const response = await this.handleJsonRpc(body, STREAMABLE_HTTP_MCP_PROTOCOL_VERSION);
      if (response) {
        this.respondRaw(res, 200, response);
      } else {
        res.writeHead(202);
        res.end();
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Internal error";
      this.respondJson(res, 200, createJsonRpcError(parsed["id"], -32603, msg));
    }
  }
  async handleStreamableBatch(req, res, batch) {
    if (batch.length === 0) {
      this.respondJson(res, 400, createJsonRpcError(null, -32600, "Batch must not be empty"));
      return;
    }
    if (batch.some((m) => m["method"] === "initialize")) {
      this.respondJson(res, 400, createJsonRpcError(null, -32600, "Initialize must not be batched"));
      return;
    }
    if (!this.validateStreamableSession(req, res, null)) return;
    const responses = [];
    for (const message of batch) {
      const hasId = message["id"] !== void 0 && message["id"] !== null;
      try {
        const r = await this.handleJsonRpc(JSON.stringify(message), STREAMABLE_HTTP_MCP_PROTOCOL_VERSION);
        if (hasId && r) {
          responses.push(JSON.parse(r));
        }
      } catch {
      }
    }
    if (responses.length === 0) {
      res.writeHead(202);
      res.end();
    } else {
      this.respondRaw(res, 200, JSON.stringify(responses));
    }
  }
  async handleStreamableInitialize(res, body) {
    try {
      const response = await this.handleJsonRpc(body, STREAMABLE_HTTP_MCP_PROTOCOL_VERSION);
      if (response) {
        const parsed = JSON.parse(response);
        if (parsed.result) {
          const sessionId = this.streamableSessionManager.createSession();
          res.setHeader(MCP_SESSION_ID_HEADER, sessionId);
        }
        this.respondRaw(res, 200, response);
      } else {
        res.writeHead(500);
        res.end();
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Internal error";
      this.respondJson(res, 200, createJsonRpcError(null, -32603, msg));
    }
  }
  async handleStreamableDelete(req, res) {
    if (!this.validateOrigin(req, res)) return;
    const sessionId = req.headers[MCP_SESSION_ID_HEADER.toLowerCase()];
    if (!sessionId) {
      this.respondJson(res, 400, createJsonRpcError(null, -32600, `Missing ${MCP_SESSION_ID_HEADER}`));
      return;
    }
    if (!this.streamableSessionManager.getSession(sessionId)) {
      this.respondJson(res, 404, createJsonRpcError(null, -32600, "Session not found"));
      return;
    }
    this.streamableSessionManager.removeSession(sessionId);
    res.writeHead(200);
    res.end();
  }
  // ── Legacy SSE (MCP 2024-11-05) ────────────────────────────────
  async handleSseConnect(req, res) {
    if (!this.validateOrigin(req, res)) return;
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive"
    });
    const sessionId = this.sseSessionManager.createSession(res);
    const endpointPath = `${MCP_ENDPOINT_PATH}?${SESSION_ID_PARAM}=${sessionId}`;
    res.write(`event: endpoint
data: ${endpointPath}

`);
    req.on("close", () => {
      this.sseSessionManager.removeSession(sessionId);
    });
  }
  async handleLegacyPost(req, res, url) {
    if (!this.validateOrigin(req, res)) return;
    const body = await readBody(req);
    if (!body) {
      this.respondJson(res, 200, createJsonRpcError(null, -32700, "Empty request body"));
      return;
    }
    const sessionId = url.searchParams.get(SESSION_ID_PARAM);
    if (!sessionId) {
      try {
        const response = await this.handleJsonRpc(body, LEGACY_MCP_PROTOCOL_VERSION);
        if (response) {
          this.respondRaw(res, 200, response);
        } else {
          res.writeHead(202);
          res.end();
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Internal error";
        this.respondJson(res, 200, createJsonRpcError(null, -32603, msg));
      }
      return;
    }
    const session = this.sseSessionManager.getSession(sessionId);
    if (!session) {
      res.writeHead(404);
      res.end(`Session not found: ${sessionId}`);
      return;
    }
    res.writeHead(202);
    res.end();
    try {
      const response = await this.handleJsonRpc(body, LEGACY_MCP_PROTOCOL_VERSION);
      if (response) {
        this.sseSessionManager.sendEvent(sessionId, "message", response);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Internal error";
      this.sseSessionManager.sendEvent(sessionId, "message", JSON.stringify(createJsonRpcError(null, -32603, msg)));
    }
  }
  // ── CORS ────────────────────────────────────────────────────────
  handleCorsPreflight(req, res) {
    const origin = req.headers["origin"];
    if (!origin || !this.isAllowedOrigin(origin)) {
      res.writeHead(403);
      res.end("Origin not allowed");
      return;
    }
    res.writeHead(204, {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": `Content-Type, Accept, ${MCP_SESSION_ID_HEADER}`,
      "Access-Control-Expose-Headers": MCP_SESSION_ID_HEADER,
      "Vary": "Origin"
    });
    res.end();
  }
  validateOrigin(req, res) {
    const origin = req.headers["origin"];
    if (!origin) return true;
    if (this.isAllowedOrigin(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Expose-Headers", MCP_SESSION_ID_HEADER);
      res.setHeader("Vary", "Origin");
      return true;
    }
    res.writeHead(403);
    res.end("Origin not allowed");
    return false;
  }
  validateStreamableSession(req, res, requestId) {
    const sessionId = req.headers[MCP_SESSION_ID_HEADER.toLowerCase()];
    if (!sessionId) {
      this.respondJson(res, 400, createJsonRpcError(requestId, -32600, `Missing ${MCP_SESSION_ID_HEADER}`));
      return false;
    }
    if (!this.streamableSessionManager.getSession(sessionId)) {
      this.respondJson(res, 404, createJsonRpcError(requestId, -32600, "Session not found"));
      return false;
    }
    return true;
  }
  isAllowedOrigin(origin) {
    try {
      const u = new URL(origin);
      const scheme = u.protocol.replace(":", "");
      const host = u.hostname.replace(/^\[|]$/g, "");
      return ["http", "https"].includes(scheme) && ["127.0.0.1", "localhost", "::1"].includes(host);
    } catch {
      return false;
    }
  }
  // ── Helpers ─────────────────────────────────────────────────────
  respondJson(res, statusCode, body) {
    const payload = JSON.stringify(body);
    res.writeHead(statusCode, { "Content-Type": "application/json" });
    res.end(payload);
  }
  respondRaw(res, statusCode, body) {
    res.writeHead(statusCode, { "Content-Type": "application/json" });
    res.end(body);
  }
};
function readBody(req) {
  return new Promise((resolve2, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve2(Buffer.concat(chunks).toString("utf-8")));
    req.on("error", reject);
  });
}

// src/server/transport/SseSessionManager.ts
var crypto = __toESM(require("crypto"));
var SseSessionManager = class {
  sessions = /* @__PURE__ */ new Map();
  createSession(res) {
    const id = crypto.randomUUID();
    this.sessions.set(id, { id, response: res, createdAt: Date.now() });
    return id;
  }
  getSession(id) {
    return this.sessions.get(id);
  }
  sendEvent(sessionId, event, data) {
    const session = this.sessions.get(sessionId);
    if (!session || session.response.writableEnded) {
      return false;
    }
    try {
      session.response.write(`event: ${event}
data: ${data}

`);
      return true;
    } catch {
      this.removeSession(sessionId);
      return false;
    }
  }
  removeSession(id) {
    const session = this.sessions.get(id);
    if (session) {
      try {
        if (!session.response.writableEnded) {
          session.response.end();
        }
      } catch {
      }
      this.sessions.delete(id);
    }
  }
  closeAllSessions() {
    for (const id of this.sessions.keys()) {
      this.removeSession(id);
    }
  }
};

// src/server/transport/StreamableHttpSessionManager.ts
var crypto2 = __toESM(require("crypto"));
var StreamableHttpSessionManager = class {
  sessions = /* @__PURE__ */ new Map();
  createSession() {
    const id = crypto2.randomUUID();
    this.sessions.set(id, { id, createdAt: Date.now() });
    return id;
  }
  getSession(id) {
    return this.sessions.get(id);
  }
  removeSession(id) {
    this.sessions.delete(id);
  }
  closeAllSessions() {
    this.sessions.clear();
  }
};

// src/server/McpServerService.ts
var McpServerService = class {
  toolRegistry;
  jsonRpcHandler;
  sseSessionManager;
  streamableSessionManager;
  httpServer = null;
  serverError;
  _onStatusChange = new vscode27.EventEmitter();
  onStatusChange = this._onStatusChange.event;
  constructor() {
    this.toolRegistry = new ToolRegistry();
    this.jsonRpcHandler = new JsonRpcHandler(this.toolRegistry);
    this.sseSessionManager = new SseSessionManager();
    this.streamableSessionManager = new StreamableHttpSessionManager();
  }
  async initialize() {
    this.toolRegistry.registerBuiltInTools();
    const port = getServerPort();
    const host = getServerHost();
    await this.startServer(host, port);
  }
  async startServer(host, port) {
    this.stopServer();
    this.httpServer = new HttpMcpServer(
      this.sseSessionManager,
      this.streamableSessionManager,
      (body, proto) => this.jsonRpcHandler.handleRequest(body, proto)
    );
    try {
      await this.httpServer.start(host, port);
      this.serverError = void 0;
      console.log(`[MCP] Server started on ${host}:${port}`);
      this._onStatusChange.fire();
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      this.serverError = msg;
      this.httpServer = null;
      console.error(`[MCP] Failed to start server: ${msg}`);
      vscode27.window.showErrorMessage(`Index MCP Server failed to start: ${msg}`);
      this._onStatusChange.fire();
      return false;
    }
  }
  stopServer() {
    if (this.httpServer) {
      this.httpServer.stop();
      this.httpServer = null;
      this._onStatusChange.fire();
    }
  }
  async restartServer() {
    const port = getServerPort();
    const host = getServerHost();
    return this.startServer(host, port);
  }
  isRunning() {
    return this.httpServer?.isRunning() === true;
  }
  getError() {
    return this.serverError;
  }
  getServerUrl() {
    if (!this.isRunning()) return void 0;
    const port = getServerPort();
    const host = getServerHost();
    return `http://${host}:${port}${STREAMABLE_HTTP_ENDPOINT_PATH}`;
  }
  getToolCount() {
    return this.toolRegistry.getAllTools().length;
  }
  getToolRegistry() {
    return this.toolRegistry;
  }
  dispose() {
    this.stopServer();
    this.sseSessionManager.closeAllSessions();
    this.streamableSessionManager.closeAllSessions();
    this._onStatusChange.dispose();
  }
};

// src/ui/StatusBarProvider.ts
var vscode28 = __toESM(require("vscode"));
var StatusBarProvider = class {
  item;
  constructor() {
    this.item = vscode28.window.createStatusBarItem(vscode28.StatusBarAlignment.Right, 100);
    this.item.command = "indexMcp.copyServerUrl";
  }
  updateRunning(port) {
    this.item.text = `$(server) MCP :${port}`;
    this.item.tooltip = `Index MCP Server running on port ${port}. Click to copy URL.`;
    this.item.backgroundColor = void 0;
    this.item.show();
  }
  updateStopped() {
    this.item.text = "$(server) MCP Stopped";
    this.item.tooltip = "Index MCP Server is stopped.";
    this.item.backgroundColor = new vscode28.ThemeColor("statusBarItem.warningBackground");
    this.item.show();
  }
  updateError(message) {
    this.item.text = "$(error) MCP Error";
    this.item.tooltip = `Index MCP Server error: ${message}`;
    this.item.backgroundColor = new vscode28.ThemeColor("statusBarItem.errorBackground");
    this.item.show();
  }
  dispose() {
    this.item.dispose();
  }
};

// src/ui/StatusTreeProvider.ts
var vscode29 = __toESM(require("vscode"));
var StatusItem = class extends vscode29.TreeItem {
  constructor(label, description, icon) {
    super(label, vscode29.TreeItemCollapsibleState.None);
    this.description = description;
    if (icon) {
      this.iconPath = new vscode29.ThemeIcon(icon);
    }
  }
};
var StatusTreeProvider = class {
  _onDidChangeTreeData = new vscode29.EventEmitter();
  onDidChangeTreeData = this._onDidChangeTreeData.event;
  status = { running: false };
  update(status) {
    this.status = status;
    this._onDidChangeTreeData.fire(void 0);
  }
  getTreeItem(element) {
    return element;
  }
  getChildren() {
    const items = [];
    if (this.status.error) {
      items.push(new StatusItem("Status", "Error", "error"));
      items.push(new StatusItem("Error", this.status.error, "warning"));
    } else if (this.status.running) {
      items.push(new StatusItem("Status", "Running", "pass"));
      if (this.status.url) {
        items.push(new StatusItem("URL", this.status.url, "link"));
      }
      if (this.status.port) {
        items.push(new StatusItem("Port", String(this.status.port), "plug"));
      }
      if (this.status.toolCount !== void 0) {
        items.push(new StatusItem("Tools", String(this.status.toolCount), "tools"));
      }
    } else {
      items.push(new StatusItem("Status", "Stopped", "circle-slash"));
    }
    return items;
  }
  dispose() {
    this._onDidChangeTreeData.dispose();
  }
};

// src/ui/HistoryTreeProvider.ts
var vscode30 = __toESM(require("vscode"));
var HistoryItem = class extends vscode30.TreeItem {
  constructor(entry) {
    super(entry.toolName, vscode30.TreeItemCollapsibleState.None);
    const statusIcon = entry.status === "success" ? "$(pass)" : entry.status === "error" ? "$(error)" : "$(loading~spin)";
    this.description = `${statusIcon} ${entry.duration !== void 0 ? `${entry.duration}ms` : "running"}`;
    this.tooltip = entry.result ? `${entry.toolName}: ${entry.result.substring(0, 200)}` : entry.toolName;
    this.iconPath = new vscode30.ThemeIcon(
      entry.status === "success" ? "pass" : entry.status === "error" ? "error" : "loading~spin"
    );
  }
};
var HistoryTreeProvider = class {
  constructor(historyService) {
    this.historyService = historyService;
    historyService.onDidChange(() => {
      this._onDidChangeTreeData.fire(void 0);
    });
  }
  _onDidChangeTreeData = new vscode30.EventEmitter();
  onDidChangeTreeData = this._onDidChangeTreeData.event;
  getTreeItem(element) {
    return element;
  }
  getChildren() {
    return this.historyService.getEntries().slice().reverse().map((e) => new HistoryItem(e));
  }
  dispose() {
    this._onDidChangeTreeData.dispose();
  }
};

// src/extension.ts
var serverService;
var statusBar;
var statusTree;
var historyTree;
async function activate(context) {
  console.log("[MCP] Activating Index MCP Server extension");
  const historyService = new CommandHistoryService();
  CommandHistoryService.instance = historyService;
  context.subscriptions.push({ dispose: () => historyService.dispose() });
  serverService = new McpServerService();
  context.subscriptions.push({ dispose: () => serverService?.dispose() });
  statusBar = new StatusBarProvider();
  context.subscriptions.push(statusBar);
  statusTree = new StatusTreeProvider();
  vscode31.window.registerTreeDataProvider("indexMcp.status", statusTree);
  context.subscriptions.push(statusTree);
  historyTree = new HistoryTreeProvider(historyService);
  vscode31.window.registerTreeDataProvider("indexMcp.history", historyTree);
  context.subscriptions.push(historyTree);
  serverService.onStatusChange(() => updateUI());
  context.subscriptions.push(
    vscode31.commands.registerCommand("indexMcp.startServer", async () => {
      await serverService?.startServer(getServerHost(), getServerPort());
    }),
    vscode31.commands.registerCommand("indexMcp.stopServer", () => {
      serverService?.stopServer();
      updateUI();
    }),
    vscode31.commands.registerCommand("indexMcp.restartServer", async () => {
      await serverService?.restartServer();
    }),
    vscode31.commands.registerCommand("indexMcp.copyServerUrl", () => {
      const url = serverService?.getServerUrl();
      if (url) {
        vscode31.env.clipboard.writeText(url);
        vscode31.window.showInformationMessage(`Copied MCP URL: ${url}`);
      } else {
        vscode31.window.showWarningMessage("MCP server is not running.");
      }
    }),
    vscode31.commands.registerCommand("indexMcp.clearHistory", () => {
      historyService.clear();
      vscode31.window.showInformationMessage("Command history cleared.");
    })
  );
  context.subscriptions.push(
    vscode31.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("indexMcp.serverPort") || e.affectsConfiguration("indexMcp.serverHost")) {
        serverService?.restartServer();
      }
    })
  );
  await serverService.initialize();
  updateUI();
  console.log("[MCP] Index MCP Server extension activated");
}
function updateUI() {
  if (!serverService || !statusBar || !statusTree) return;
  const running = serverService.isRunning();
  const error = serverService.getError();
  const port = getServerPort();
  if (error) {
    statusBar.updateError(error);
  } else if (running) {
    statusBar.updateRunning(port);
  } else {
    statusBar.updateStopped();
  }
  statusTree.update({
    running,
    port,
    host: getServerHost(),
    url: serverService.getServerUrl(),
    toolCount: serverService.getToolCount(),
    error
  });
}
function deactivate() {
  console.log("[MCP] Deactivating Index MCP Server extension");
  serverService?.dispose();
  serverService = void 0;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  activate,
  deactivate
});
//# sourceMappingURL=extension.js.map
