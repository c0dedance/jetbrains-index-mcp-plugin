# JetBrains Index MCP Plugin → VS Code Extension 重构计划

## 一、概述

将当前基于 IntelliJ Platform 的 MCP Server 插件重构为 VS Code 扩展。核心目标是保留 MCP 协议层和工具架构，将底层从 IntelliJ PSI/Index API 迁移到 VS Code Extension API。

### 技术栈变更

| 维度 | 当前 (JetBrains) | 目标 (VS Code) |
|------|------------------|----------------|
| 语言 | Kotlin (JVM 21) | TypeScript |
| 构建系统 | Gradle 9.0 + Kotlin DSL | npm/pnpm + esbuild/webpack |
| IDE 平台 | IntelliJ IDEA 2025.1+ | VS Code 1.90+ |
| HTTP 服务器 | Ktor CIO (嵌入式) | Node.js http 模块 或 Express |
| 协议 | MCP 2025-03-26 (JSON-RPC 2.0) | MCP 2025-03-26 (JSON-RPC 2.0) — 不变 |
| 代码分析 | PSI (Program Structure Interface) | VS Code Language Server Protocol (LSP) + Extension API |
| 索引 | IntelliJ 内置文件索引/Stub 索引 | VS Code workspace.findFiles / SymbolProvider |

---

## 二、架构映射

### 2.1 核心概念映射

| JetBrains 概念 | VS Code 等价物 | 说明 |
|----------------|---------------|------|
| `Project` | `vscode.workspace` | 工作区/项目上下文 |
| `PsiFile` | `vscode.TextDocument` | 文件的结构化表示 |
| `PsiElement` | `vscode.Position` + `vscode.Location` | 代码位置和元素 |
| `PsiNamedElement` | `vscode.SymbolInformation` / `vscode.DocumentSymbol` | 命名代码元素 |
| `DumbService` (索引状态) | 无直接等价 (LSP 始终可用) | VS Code 不区分 dumb/smart 模式 |
| `ReadAction` / `WriteAction` | 无需 (单线程 Extension Host) | VS Code Extension Host 是单线程的 |
| `VirtualFile` | `vscode.Uri` | 文件系统抽象 |
| `Document` | `vscode.TextDocument` | 文档内容 |
| `ApplicationManager` | `vscode.extensions` / Extension Context | 全局应用管理 |
| `PersistentStateComponent` | `vscode.ExtensionContext.globalState` / `workspaceState` | 持久化状态 |
| `MessageBus` / `Topic` | `vscode.EventEmitter` | 事件系统 |
| `plugin.xml` | `package.json` (`contributes`) | 扩展配置 |
| `Service` (App/Project) | 单例模块 / Extension Context | 服务层 |

### 2.2 API 映射表

| JetBrains API | VS Code API | 用途 |
|---------------|-------------|------|
| `ReferencesSearch.search()` | `vscode.commands.executeCommand('vscode.executeReferenceProvider')` | 查找引用 |
| `PsiElement.findElementAt()` | `vscode.commands.executeCommand('vscode.executeDefinitionProvider')` | 查找定义 |
| `AllClassesGetter` / `ClassInheritorsSearch` | `vscode.commands.executeCommand('vscode.executeWorkspaceSymbolProvider')` | 类搜索 |
| `GotoFileModel` / `FilenameIndex` | `vscode.workspace.findFiles()` | 文件搜索 |
| `FindInProjectUtil` / Word Index | `vscode.workspace.findFiles()` + 文本搜索 | 文本搜索 |
| `InspectionManager` / `ProblemsHolder` | `vscode.languages.getDiagnostics()` | 代码诊断 |
| `TypeHierarchyProvider` | `vscode.commands.executeCommand('vscode.prepareTypeHierarchy')` + `supertypes`/`subtypes` | 类型层次 |
| `CallHierarchyProvider` | `vscode.commands.executeCommand('vscode.prepareCallHierarchy')` + `incoming`/`outgoing` | 调用层次 |
| `DefinitionProvider` | `vscode.commands.executeCommand('vscode.executeImplementationProvider')` | 查找实现 |
| `RenameProcessor` | `vscode.commands.executeCommand('vscode.executeDocumentRenameProvider')` 或 `WorkspaceEdit` | 重命名 |
| `CodeStyleManager` | `vscode.commands.executeCommand('editor.action.formatDocument')` | 格式化 |
| `OptimizeImportsProcessor` | `vscode.commands.executeCommand('editor.action.organizeImports')` | 优化导入 |
| `CompilerManager` | `vscode.tasks.executeTask()` | 构建项目 |
| `FileDocumentManager` | `vscode.workspace.fs` | 文件读写 |
| `PsiDocumentManager.commitAllDocuments()` | 无需 (VS Code 自动同步) | PSI 同步 |

---

## 三、目录结构设计

```
vscode-index-mcp/
├── .vscode/
│   ├── launch.json              # 调试配置
│   └── tasks.json               # 构建任务
├── src/
│   ├── extension.ts             # 扩展入口 (activate/deactivate)
│   ├── server/
│   │   ├── McpServerService.ts  # 服务器生命周期管理
│   │   ├── JsonRpcHandler.ts    # JSON-RPC 2.0 路由
│   │   ├── ProjectResolver.ts   # 工作区解析
│   │   ├── PaginationService.ts # 分页服务
│   │   ├── models/
│   │   │   ├── JsonRpcModels.ts # JSON-RPC 模型
│   │   │   └── McpModels.ts     # MCP 协议模型
│   │   └── transport/
│   │       ├── HttpServer.ts    # Node.js HTTP 服务器
│   │       ├── SseSessionManager.ts
│   │       └── StreamableHttpSessionManager.ts
│   ├── tools/
│   │   ├── McpTool.ts           # 工具接口
│   │   ├── AbstractMcpTool.ts   # 工具基类
│   │   ├── ToolRegistry.ts      # 工具注册表
│   │   ├── schema/
│   │   │   └── SchemaBuilder.ts # Schema 构建器
│   │   ├── models/
│   │   │   ├── ToolModels.ts
│   │   │   └── StructureModels.ts
│   │   ├── navigation/
│   │   │   ├── FindUsagesTool.ts       # ide_find_references
│   │   │   ├── FindDefinitionTool.ts   # ide_find_definition
│   │   │   ├── FindClassTool.ts        # ide_find_class → workspace symbol
│   │   │   ├── FindFileTool.ts         # ide_find_file → workspace.findFiles
│   │   │   ├── SearchTextTool.ts       # ide_search_text
│   │   │   ├── ReadFileTool.ts         # ide_read_file
│   │   │   ├── TypeHierarchyTool.ts    # ide_type_hierarchy
│   │   │   ├── CallHierarchyTool.ts    # ide_call_hierarchy
│   │   │   ├── FindImplementationsTool.ts # ide_find_implementations
│   │   │   ├── FindSymbolTool.ts       # ide_find_symbol
│   │   │   ├── FindSuperMethodsTool.ts # ide_find_super_methods (如可行)
│   │   │   └── FileStructureTool.ts    # ide_file_structure → DocumentSymbol
│   │   ├── editor/
│   │   │   ├── GetActiveFileTool.ts    # ide_get_active_file
│   │   │   └── OpenFileTool.ts         # ide_open_file
│   │   ├── intelligence/
│   │   │   └── GetDiagnosticsTool.ts   # ide_diagnostics
│   │   ├── project/
│   │   │   ├── GetIndexStatusTool.ts   # ide_index_status (简化)
│   │   │   ├── SyncFilesTool.ts        # ide_sync_files (可能无需)
│   │   │   └── BuildProjectTool.ts     # ide_build_project → tasks
│   │   └── refactoring/
│   │       ├── RenameSymbolTool.ts     # ide_refactor_rename
│   │       ├── MoveFileTool.ts         # ide_move_file
│   │       ├── ReformatCodeTool.ts     # ide_reformat_code
│   │       └── OptimizeImportsTool.ts  # ide_optimize_imports
│   ├── settings/
│   │   └── McpSettings.ts       # 设置管理 (contributes.configuration)
│   ├── history/
│   │   ├── CommandModels.ts
│   │   └── CommandHistoryService.ts
│   ├── constants/
│   │   ├── ToolNames.ts
│   │   ├── JsonRpcMethods.ts
│   │   ├── ParamNames.ts
│   │   ├── ErrorMessages.ts
│   │   └── McpConstants.ts
│   ├── util/
│   │   ├── ProjectUtils.ts
│   │   └── TreeFormatter.ts
│   └── ui/
│       └── McpToolWindowProvider.ts  # WebView 或 TreeView
├── test/
│   ├── suite/
│   │   ├── extension.test.ts
│   │   ├── tools.test.ts
│   │   ├── jsonRpcHandler.test.ts
│   │   └── pagination.test.ts
│   └── testData/
├── package.json                 # 扩展清单
├── tsconfig.json
├── esbuild.config.js            # 或 webpack.config.js
├── .vscodeignore
├── CHANGELOG.md
└── README.md
```

---

## 四、模块级重构详情

### 4.1 传输层 (`server/transport/`)

**当前实现**: 嵌入式 Ktor CIO HTTP 服务器，支持 Streamable HTTP 和 Legacy SSE 两种 MCP 传输。

**VS Code 实现**:
- 使用 Node.js 原生 `http` 模块创建 HTTP 服务器 (避免额外依赖)
- 保持相同的端点路径结构:
  - `POST /index-mcp/streamable-http` → Streamable HTTP 传输
  - `GET /index-mcp/sse` → Legacy SSE 传输
  - `POST /index-mcp` → Legacy 无状态 HTTP
- CORS 处理逻辑完全复用
- SSE 会话管理逻辑直接移植

**变更程度**: 中等 — HTTP 框架从 Ktor 改为 Node.js http，但协议逻辑不变。

```typescript
// 示例: HttpServer.ts
import * as http from 'http';

export class HttpMcpServer {
    private server: http.Server | null = null;

    start(port: number, host: string): Promise<void> {
        return new Promise((resolve, reject) => {
            this.server = http.createServer((req, res) => {
                this.handleRequest(req, res);
            });
            this.server.listen(port, host, () => resolve());
            this.server.on('error', reject);
        });
    }
}
```

### 4.2 JSON-RPC 处理层 (`server/JsonRpcHandler.ts`)

**当前实现**: 解析 JSON-RPC 2.0 请求，路由到 `initialize`, `tools/list`, `tools/call`, `ping`。

**VS Code 实现**: 几乎完全相同。核心路由逻辑不依赖 IntelliJ 平台。

**变更程度**: 低 — 只需将 Kotlin 翻译为 TypeScript，移除 `ProjectResolver` 的 IntelliJ 依赖。

**需移除**: `CommandHistoryService` 与 IntelliJ `messageBus` 的集成。改为使用 VS Code `EventEmitter`。

### 4.3 工具基础设施 (`tools/`)

#### McpTool 接口

```typescript
// McpTool.ts
export interface McpTool {
    readonly name: string;
    readonly description: string;
    readonly inputSchema: Record<string, unknown>;
    execute(workspaceFolder: vscode.WorkspaceFolder, arguments: Record<string, unknown>): Promise<ToolCallResult>;
}
```

**关键变更**:
- `Project` → `vscode.WorkspaceFolder`
- `JsonObject` → `Record<string, unknown>`
- 移除 PSI 同步逻辑 (VS Code 不需要)
- 移除 `DumbService` 检查 (VS Code 无 dumb 模式)
- 移除 `ReadAction` / `WriteAction` 包装 (VS Code Extension Host 单线程)

#### AbstractMcpTool 基类

**需要保留**:
- `createSuccessResult()`, `createErrorResult()`, `createJsonResult()` — 结果构建
- `resolveFile()` — 文件解析 (改用 `vscode.Uri`)
- 分页辅助方法

**需要移除**:
- `ensurePsiUpToDate()` — VS Code 自动同步
- `readAction()` / `writeAction()` — 无需
- `requireSmartMode()` — 无需
- `findPsiElement()` — 改为使用 `vscode.Position`
- `commitDocuments()` — 无需
- `edtAction()` — 无需 (无 EDT 概念)

#### SchemaBuilder

**变更程度**: 低 — 直接翻译为 TypeScript，JSON Schema 结构不变。

### 4.4 导航工具 (`tools/navigation/`)

#### ide_find_references → FindUsagesTool

```typescript
// 当前: ReferencesSearch.search(element)
// VS Code:
const locations = await vscode.commands.executeCommand<vscode.Location[]>(
    'vscode.executeReferenceProvider',
    document.uri,
    position
);
```

**注意**: VS Code 的 Reference Provider 依赖已安装的语言扩展 (如 TypeScript 内置支持, Python 需要 Pylance 等)。不再需要语言特定的 handler。

#### ide_find_definition → FindDefinitionTool

```typescript
const locations = await vscode.commands.executeCommand<vscode.Location[]>(
    'vscode.executeDefinitionProvider',
    document.uri,
    position
);
```

#### ide_find_class → FindClassTool

```typescript
// 当前: AllClassesGetter + ClassInheritorsSearch
// VS Code:
const symbols = await vscode.commands.executeCommand<vscode.SymbolInformation[]>(
    'vscode.executeWorkspaceSymbolProvider',
    query
);
// 然后过滤 kind === SymbolKind.Class
```

**注意**: 不再区分 "class" 搜索 — VS Code 的 workspace symbol 搜索是统一的。可以通过 `SymbolKind` 过滤。

#### ide_find_file → FindFileTool

```typescript
const files = await vscode.workspace.findFiles(globPattern, excludePattern, maxResults);
```

#### ide_search_text → SearchTextTool

VS Code 没有直接的 "word index" 文本搜索 API。方案:

1. **方案 A**: 使用 `vscode.workspace.findFiles()` + `vscode.workspace.fs.readFile()` 手动搜索
2. **方案 B**: 使用 ripgrep (VS Code 内置):
   ```typescript
   import * as cp from 'child_process';
   // 调用 VS Code 内置的 ripgrep 二进制
   const rgPath = /* VS Code 内置 ripgrep 路径 */;
   ```
3. **方案 C (推荐)**: 使用 `vscode.commands.executeCommand('workbench.action.findInFiles', ...)` (但这是 UI 命令，不适合 headless)

**推荐**: 使用 VS Code 内置的 ripgrep 或直接使用 Node.js 的文件搜索。

#### ide_read_file → ReadFileTool

```typescript
const document = await vscode.workspace.openTextDocument(uri);
const content = document.getText();
```

#### ide_type_hierarchy → TypeHierarchyTool

```typescript
const items = await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>(
    'vscode.prepareTypeHierarchy',
    document.uri,
    position
);
const supertypes = await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>(
    'vscode.provideTypeHierarchySupertypes',
    items[0]
);
const subtypes = await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>(
    'vscode.provideTypeHierarchySubtypes',
    items[0]
);
```

**注意**: TypeHierarchy API 在 VS Code 1.68+ 可用，但需要语言扩展提供支持。

#### ide_call_hierarchy → CallHierarchyTool

```typescript
const items = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>(
    'vscode.prepareCallHierarchy',
    document.uri,
    position
);
const callers = await vscode.commands.executeCommand<vscode.CallHierarchyIncomingCall[]>(
    'vscode.provideIncomingCalls',
    items[0]
);
```

#### ide_find_implementations → FindImplementationsTool

```typescript
const locations = await vscode.commands.executeCommand<vscode.Location[]>(
    'vscode.executeImplementationProvider',
    document.uri,
    position
);
```

#### ide_find_symbol → FindSymbolTool

```typescript
const symbols = await vscode.commands.executeCommand<vscode.SymbolInformation[]>(
    'vscode.executeWorkspaceSymbolProvider',
    query
);
```

#### ide_find_super_methods → FindSuperMethodsTool

**VS Code 没有直接的 "super methods" API**。可能的实现:

1. 使用 TypeHierarchy API 获取父类型，然后在父类型中搜索同名方法
2. 对于 TypeScript/Java 等有类型信息的语言，这可能需要语言扩展特定的命令

**风险**: 这个工具可能无法在 VS Code 中完全复现。建议标记为"尽力而为"或条件性注册。

#### ide_file_structure → FileStructureTool

```typescript
const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
    'vscode.executeDocumentSymbolProvider',
    document.uri
);
```

`DocumentSymbol` 天然支持层次结构 (有 `children` 属性)，非常适合实现文件结构视图。

### 4.5 编辑器工具 (`tools/editor/`)

#### ide_get_active_file → GetActiveFileTool

```typescript
const editor = vscode.window.activeTextEditor;
if (editor) {
    const filePath = editor.document.uri.fsPath;
    // ...
}
```

#### ide_open_file → OpenFileTool

```typescript
const document = await vscode.workspace.openTextDocument(uri);
const editor = await vscode.window.showTextDocument(document, {
    selection: new vscode.Range(line, column, line, column)
});
```

### 4.6 代码智能工具 (`tools/intelligence/`)

#### ide_diagnostics → GetDiagnosticsTool

```typescript
// 获取文件级诊断
const diagnostics = vscode.languages.getDiagnostics(document.uri);

// 获取所有诊断
const allDiagnostics = vscode.languages.getDiagnostics();
```

**变更**:
- 移除 "build errors" 子功能 (VS Code 的诊断已包含编译错误)
- 移除 "test results" 子功能 (VS Code 没有直接 API 获取测试结果)
- 简化为纯诊断报告

### 4.7 项目工具 (`tools/project/`)

#### ide_index_status → GetIndexStatusTool

VS Code 没有 "dumb mode" 概念。简化为:
- 返回工作区是否已加载
- 返回已安装的语言扩展列表

#### ide_sync_files → SyncFilesTool

VS Code 自动同步文件系统变更。此工具可以:
- 简化为一个 no-op 或
- 调用 `vscode.workspace.fs` 刷新操作

#### ide_build_project → BuildProjectTool

```typescript
// 使用 VS Code 任务系统
const tasks = await vscode.tasks.fetchTasks();
const buildTask = tasks.find(t => t.group?.id === 'build');
if (buildTask) {
    const execution = await vscode.tasks.executeTask(buildTask);
}
```

### 4.8 重构工具 (`tools/refactoring/`)

#### ide_refactor_rename → RenameSymbolTool

```typescript
// 方案 A: 使用 Rename Provider
const edit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>(
    'vscode.executeDocumentRenameProvider',
    document.uri,
    position,
    newName
);
await vscode.workspace.applyEdit(edit);

// 方案 B: 直接触发重命名命令
await vscode.commands.executeCommand('editor.action.rename');
```

**注意**: 方案 A 是 headless 的，适合 MCP 工具。

#### ide_move_file → MoveFileTool

```typescript
const oldUri = vscode.Uri.file(oldPath);
const newUri = vscode.Uri.file(newPath);
const edit = new vscode.WorkspaceEdit();
edit.renameFile(oldUri, newUri);
await vscode.workspace.applyEdit(edit);
```

**注意**: `WorkspaceEdit.renameFile` 会触发语言扩展更新引用 (如果语言扩展支持)。

#### ide_reformat_code → ReformatCodeTool

```typescript
const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>(
    'vscode.executeFormatDocumentProvider',
    document.uri,
    { tabSize: 4, insertSpaces: true }
);
```

#### ide_optimize_imports → OptimizeImportsTool

```typescript
await vscode.commands.executeCommand('editor.action.organizeImports');
```

**注意**: 需要确保文件在编辑器中打开才能执行此命令。

### 4.9 将被移除的工具/功能

| 工具/功能 | 原因 |
|-----------|------|
| `ide_refactor_safe_delete` | Java-only，VS Code 无直接等价 |
| `ide_convert_java_to_kotlin` | JetBrains-specific |
| 语言 Handler 系统 (`handlers/`) | VS Code 统一使用 LSP，无需按语言分别处理 |
| `PluginDetector` / `PluginDetectors` | 改为检测已安装的 VS Code 扩展 |
| `LanguageHandlerRegistry` | 不需要 — VS Code API 是语言无关的 |

### 4.10 设置 (`settings/`)

**当前**: `PersistentStateComponent` + `McpSettingsConfigurable` (Swing UI)

**VS Code**:

```json
// package.json → contributes.configuration
{
    "configuration": {
        "title": "Index MCP Server",
        "properties": {
            "indexMcp.serverPort": {
                "type": "number",
                "default": 29170,
                "description": "MCP server port"
            },
            "indexMcp.serverHost": {
                "type": "string",
                "default": "127.0.0.1",
                "description": "MCP server host"
            },
            "indexMcp.disabledTools": {
                "type": "array",
                "items": { "type": "string" },
                "default": ["ide_build_project", "ide_file_structure", ...],
                "description": "Disabled tool names"
            },
            "indexMcp.syncExternalChanges": {
                "type": "boolean",
                "default": false,
                "description": "Sync external file changes before operations"
            },
            "indexMcp.maxHistorySize": {
                "type": "number",
                "default": 100,
                "description": "Maximum command history size"
            }
        }
    }
}
```

### 4.11 UI (`ui/`)

**当前**: IntelliJ Tool Window (Swing) — 显示服务器状态、命令历史。

**VS Code 方案**:

1. **TreeView**: 在 Activity Bar 添加一个视图容器，显示:
   - 服务器状态 (运行/停止/错误)
   - 服务器 URL
   - 已注册工具列表
   - 命令历史

2. **StatusBar Item**: 底部状态栏显示 MCP 服务器状态 (绿/红灯图标 + 端口号)

3. **WebView**: 如需复杂 UI (表格、详细历史)

推荐使用 TreeView + StatusBar 组合，轻量且符合 VS Code 设计语言。

---

## 五、关键差异与挑战

### 5.1 language+symbol 参数模式

**当前**: 工具支持 `language`+`symbol` (如 `"Java"` + `"com.example.MyClass#method(String)"`) 作为 `file`+`line`+`column` 的替代方案。由 `SymbolReferenceHandler` 解析。

**VS Code 影响**: 此功能依赖语言特定的符号解析能力。VS Code 没有统一的 FQN 解析 API。

**方案**:
- 初始版本只支持 `file`+`line`+`column` 模式
- 后续可为特定语言 (TypeScript, Python) 实现基于 workspace symbol search 的 FQN 匹配

### 5.2 多项目 / Workspace 支持

**当前**: `ProjectResolver` 支持多模块项目，通过 basePath 和 module content roots 解析。

**VS Code**: `vscode.workspace.workspaceFolders` 天然支持多根工作区。映射更加直接:
- `project_path` 参数 → 匹配 `workspaceFolders` 中的路径
- 默认使用第一个 workspace folder

### 5.3 Headless 操作

**当前**: 许多操作 (rename, safe delete) 经过 headless 处理以避免弹出 UI 对话框。

**VS Code**: VS Code 的 `executeCommand` API 天然是 headless 的。`vscode.executeDocumentRenameProvider` 直接返回 `WorkspaceEdit`，不会弹出 UI。

### 5.4 性能考虑

| 操作 | JetBrains 性能 | VS Code 预期性能 |
|------|---------------|-----------------|
| 查找引用 | 快 (内存索引) | 依赖 LSP 后端，可能较慢 |
| 文本搜索 | 快 (word index) | 需要 ripgrep，大项目可能较慢 |
| 类型层次 | 快 (PSI) | 依赖 LSP，可能较慢 |
| 重命名 | 快 (PSI 原子操作) | 依赖 LSP，一般可接受 |

---

## 六、实施阶段

### Phase 1: 骨架与传输层
- 创建 VS Code 扩展项目骨架 (`package.json`, `tsconfig.json`, 构建配置)
- 实现 HTTP 服务器 (Node.js http) + SSE 支持
- 实现 JSON-RPC 2.0 handler
- 实现 Streamable HTTP + Legacy SSE 传输
- 实现基本设置 (端口配置)
- StatusBar 状态指示

**涉及组件**: `extension.ts`, `server/`, `settings/`, `constants/`

### Phase 2: 核心工具 (导航)
- `ide_find_references`
- `ide_find_definition`
- `ide_find_class` (workspace symbol)
- `ide_find_file`
- `ide_search_text` (ripgrep)
- `ide_read_file`
- `ide_diagnostics`
- 工具基础设施 (`McpTool`, `AbstractMcpTool`, `ToolRegistry`, `SchemaBuilder`)
- 分页服务

**涉及组件**: `tools/` (核心), `tools/navigation/`, `tools/intelligence/`

### Phase 3: 高级工具 (层次/重构)
- `ide_type_hierarchy`
- `ide_call_hierarchy`
- `ide_find_implementations`
- `ide_find_symbol`
- `ide_file_structure`
- `ide_refactor_rename`
- `ide_move_file`
- `ide_reformat_code`
- `ide_optimize_imports`

**涉及组件**: `tools/navigation/` (高级), `tools/refactoring/`

### Phase 4: 辅助功能
- `ide_get_active_file`
- `ide_open_file`
- `ide_index_status`
- `ide_sync_files`
- `ide_build_project`
- 命令历史
- TreeView UI
- 完整测试套件

**涉及组件**: `tools/editor/`, `tools/project/`, `history/`, `ui/`, `test/`

### Phase 5: 打磨与发布
- 端到端测试
- 性能优化
- 文档更新
- VS Code Marketplace 发布准备
- CI/CD 配置

---

## 七、依赖项

### npm 运行时依赖

| 包名 | 用途 | 替代方案 |
|------|------|---------|
| (无外部 HTTP 框架) | Node.js 内置 `http` 模块 | Express (如需更复杂路由) |

### npm 开发依赖

| 包名 | 用途 |
|------|------|
| `@types/vscode` | VS Code API 类型 |
| `@types/node` | Node.js 类型 |
| `typescript` | TypeScript 编译器 |
| `esbuild` | 打包工具 |
| `@vscode/test-electron` | 集成测试 |
| `mocha` + `@types/mocha` | 测试框架 |
| `@vscode/vsce` | 扩展打包/发布 |

### 目标: 零运行时依赖

VS Code 扩展应尽量减少运行时依赖。所有 HTTP/SSE/JSON-RPC 功能可使用 Node.js 内置模块实现。

---

## 八、不在范围内的功能

以下功能在 VS Code 版本中 **不实现**:

1. **Java-to-Kotlin 转换** (`ide_convert_java_to_kotlin`) — JetBrains 专有
2. **Safe Delete** (`ide_refactor_safe_delete`) — 需要深度语义分析，VS Code 无直接 API
3. **语言特定 Handler 系统** — VS Code 通过 LSP 统一处理，无需按语言分发
4. **Reflection-based 语言适配** — VS Code API 是静态类型的
5. **IDE 产品识别** (`IdeProductInfo`) — VS Code 只有一个产品
6. **构建监听器** (`BuildListenerUtils`, `BuildDiagnosticsCacheService`) — VS Code 的构建诊断通过 `languages.getDiagnostics()` 获取
7. **Client Config Generator** — VS Code 扩展有自己的配置方式
8. **Skill 安装** (`SkillInstaller`) — JetBrains 生态特有

---

## 九、测试策略

### 单元测试
- JSON-RPC 序列化/反序列化
- Schema 验证
- 工具注册表
- 分页逻辑
- 常量/模型

### 集成测试
- 使用 `@vscode/test-electron` 运行 VS Code 实例内测试
- 工具执行 (需要打开的工作区)
- HTTP 服务器启动/停止
- SSE 会话管理

### 端到端测试
- MCP 客户端连接
- 完整 JSON-RPC 交互流程
- 工具调用和结果验证

---

## 十、风险评估

| 风险 | 概率 | 影响 | 缓解 |
|------|------|------|------|
| VS Code API 不支持某些操作 (如 super methods) | 中 | 低 | 条件注册，文档说明 |
| 语言扩展未安装导致工具返回空结果 | 高 | 中 | 工具结果中提示安装必要扩展 |
| 文本搜索性能不如 IntelliJ 索引 | 中 | 中 | 使用 ripgrep，添加缓存 |
| 重命名/移动文件后引用未更新 | 低 | 高 | 依赖语言扩展质量，添加警告 |
| VS Code Extension Host 单线程导致长操作阻塞 | 中 | 中 | 使用 `async/await`，worker threads |

---

*此计划文档将随实施进展更新。*
