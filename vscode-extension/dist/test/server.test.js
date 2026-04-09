"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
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

// test/suite/server.test.ts
var assert = __toESM(require("assert"));
var http2 = __toESM(require("http"));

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

// src/server/transport/HttpServer.ts
var http = __toESM(require("http"));

// src/constants/McpConstants.ts
var MCP_PROTOCOL_VERSION = "2025-03-26";
var LEGACY_MCP_PROTOCOL_VERSION = "2024-11-05";
var STREAMABLE_HTTP_MCP_PROTOCOL_VERSION = MCP_PROTOCOL_VERSION;
var MCP_ENDPOINT_PATH = "/index-mcp";
var SSE_ENDPOINT_PATH = "/index-mcp/sse";
var STREAMABLE_HTTP_ENDPOINT_PATH = "/index-mcp/streamable-http";
var SESSION_ID_PARAM = "sessionId";
var MCP_SESSION_ID_HEADER = "Mcp-Session-Id";

// src/server/models/JsonRpcModels.ts
function createJsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

// src/server/transport/HttpServer.ts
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
    return new Promise((resolve, reject) => {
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
        resolve();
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
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
    req.on("error", reject);
  });
}

// test/suite/server.test.ts
describe("SseSessionManager", () => {
  it("creates and removes sessions", () => {
    const mgr = new SseSessionManager();
    const fakeRes = { writableEnded: false, write: () => true, end: () => {
    } };
    const id = mgr.createSession(fakeRes);
    assert.ok(id);
    assert.ok(mgr.getSession(id));
    mgr.removeSession(id);
    assert.strictEqual(mgr.getSession(id), void 0);
  });
  it("closeAllSessions clears all", () => {
    const mgr = new SseSessionManager();
    const fakeRes = { writableEnded: false, write: () => true, end: () => {
    } };
    const id1 = mgr.createSession(fakeRes);
    const id2 = mgr.createSession(fakeRes);
    mgr.closeAllSessions();
    assert.strictEqual(mgr.getSession(id1), void 0);
    assert.strictEqual(mgr.getSession(id2), void 0);
  });
});
describe("StreamableHttpSessionManager", () => {
  it("creates and removes sessions", () => {
    const mgr = new StreamableHttpSessionManager();
    const id = mgr.createSession();
    assert.ok(id);
    assert.ok(mgr.getSession(id));
    mgr.removeSession(id);
    assert.strictEqual(mgr.getSession(id), void 0);
  });
});
describe("HttpMcpServer", () => {
  let server;
  const PORT = 39170;
  beforeEach(async () => {
    const sseMgr = new SseSessionManager();
    const streamMgr = new StreamableHttpSessionManager();
    server = new HttpMcpServer(sseMgr, streamMgr, async (body, _proto) => {
      const req = JSON.parse(body);
      if (req.method === "initialize") {
        return JSON.stringify({
          jsonrpc: "2.0",
          id: req.id,
          result: {
            protocolVersion: "2025-03-26",
            serverInfo: { name: "test", version: "1.0.0" },
            capabilities: { tools: { listChanged: false } }
          }
        });
      }
      if (req.method === "ping") {
        return JSON.stringify({ jsonrpc: "2.0", id: req.id, result: {} });
      }
      return null;
    });
    await server.start("127.0.0.1", PORT);
  });
  afterEach(() => {
    server.stop();
  });
  function post(path, body, headers) {
    return new Promise((resolve, reject) => {
      const req = http2.request({ hostname: "127.0.0.1", port: PORT, path, method: "POST", headers: { "Content-Type": "application/json", ...headers } }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString(), headers: res.headers }));
      });
      req.on("error", reject);
      req.end(body);
    });
  }
  it("responds to initialize on streamable-http", async () => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    const res = await post("/index-mcp/streamable-http", body);
    assert.strictEqual(res.status, 200);
    const parsed = JSON.parse(res.body);
    assert.ok(parsed.result);
    assert.strictEqual(parsed.result.protocolVersion, "2025-03-26");
    assert.ok(res.headers["mcp-session-id"]);
  });
  it("responds to ping with session", async () => {
    const initBody = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    const initRes = await post("/index-mcp/streamable-http", initBody);
    const sessionId = initRes.headers["mcp-session-id"];
    assert.ok(sessionId);
    const pingBody = JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping" });
    const pingRes = await post("/index-mcp/streamable-http", pingBody, { "Mcp-Session-Id": sessionId });
    assert.strictEqual(pingRes.status, 200);
    const parsed = JSON.parse(pingRes.body);
    assert.deepStrictEqual(parsed.result, {});
  });
  it("rejects streamable-http without session", async () => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" });
    const res = await post("/index-mcp/streamable-http", body);
    assert.strictEqual(res.status, 400);
  });
  it("handles stateless legacy POST", async () => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    const res = await post("/index-mcp", body);
    assert.strictEqual(res.status, 200);
    const parsed = JSON.parse(res.body);
    assert.ok(parsed.result);
  });
  it("returns 404 for unknown paths", async () => {
    const res = await post("/unknown", "{}");
    assert.strictEqual(res.status, 404);
  });
});
