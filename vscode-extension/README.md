# VS Code Index MCP Server

A VS Code extension that exposes an MCP (Model Context Protocol) server, enabling coding agents to leverage VS Code's language intelligence, navigation, and refactoring capabilities.

## Features

- **MCP Protocol**: Full MCP 2025-03-26 support with Streamable HTTP and Legacy SSE transports
- **21 Built-in Tools**: Navigation, refactoring, diagnostics, and editor interaction
- **Language Agnostic**: Works with any language that has a VS Code language extension installed
- **Zero Runtime Dependencies**: Uses only Node.js built-in modules

## Tools

### Navigation
| Tool | Description |
|------|-------------|
| `ide_find_references` | Find all usages of a symbol across the project |
| `ide_find_definition` | Find symbol definition location |
| `ide_find_class` | Search for classes/interfaces by name |
| `ide_find_file` | Search for files by name or glob pattern |
| `ide_search_text` | Text search using ripgrep |
| `ide_read_file` | Read file content by path |
| `ide_type_hierarchy` | Get type hierarchy (supertypes/subtypes) |
| `ide_call_hierarchy` | Get call hierarchy (callers/callees) |
| `ide_find_implementations` | Find implementations of interface/method |
| `ide_find_symbol` | Search for symbols by name |
| `ide_file_structure` | Get hierarchical file structure (Outline view) |

### Intelligence
| Tool | Description |
|------|-------------|
| `ide_diagnostics` | Get code diagnostics (errors, warnings, hints) |

### Refactoring
| Tool | Description |
|------|-------------|
| `ide_refactor_rename` | Rename symbol across the project |
| `ide_move_file` | Move file with reference updates |
| `ide_reformat_code` | Format code using configured formatter |
| `ide_optimize_imports` | Organize imports |

### Editor
| Tool | Description |
|------|-------------|
| `ide_get_active_file` | Get currently active file(s) |
| `ide_open_file` | Open a file in the editor |

### Project
| Tool | Description |
|------|-------------|
| `ide_index_status` | Check workspace status |
| `ide_sync_files` | Refresh file system cache |
| `ide_build_project` | Run build task |

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `indexMcp.serverPort` | `29170` | MCP server port |
| `indexMcp.serverHost` | `127.0.0.1` | MCP server host |
| `indexMcp.disabledTools` | (see below) | List of disabled tool names |
| `indexMcp.maxHistorySize` | `100` | Max command history entries |

### Client Configuration

```json
{
  "mcpServers": {
    "vscode-index": {
      "url": "http://127.0.0.1:29170/index-mcp/streamable-http"
    }
  }
}
```

## Development

```bash
cd vscode-extension
npm install
npm run compile
# Press F5 in VS Code to launch Extension Development Host
```

## Architecture

```
src/
├── extension.ts              # Extension entry point
├── server/                   # MCP server infrastructure
│   ├── McpServerService.ts   # Server lifecycle management
│   ├── JsonRpcHandler.ts     # JSON-RPC 2.0 routing
│   ├── ProjectResolver.ts    # Workspace resolution
│   ├── PaginationService.ts  # Cursor-based pagination
│   ├── models/               # Protocol models
│   └── transport/            # HTTP + SSE transport
├── tools/                    # MCP tool implementations
│   ├── McpTool.ts            # Tool interface
│   ├── AbstractMcpTool.ts    # Base class with helpers
│   ├── ToolRegistry.ts       # Tool registration
│   ├── schema/               # Schema builder
│   ├── navigation/           # Navigation tools
│   ├── editor/               # Editor tools
│   ├── intelligence/         # Diagnostics tools
│   ├── project/              # Project tools
│   └── refactoring/          # Refactoring tools
├── settings/                 # VS Code settings
├── history/                  # Command history
└── ui/                       # StatusBar + TreeView
```
