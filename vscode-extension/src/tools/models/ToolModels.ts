export interface ReferenceResult {
    references: ReferenceEntry[];
    totalCount: number;
    nextCursor?: string;
    stale?: boolean;
}

export interface ReferenceEntry {
    file: string;
    line: number;
    column: number;
    endLine?: number;
    endColumn?: number;
    context?: string;
}

export interface DefinitionResult {
    definitions: DefinitionEntry[];
}

export interface DefinitionEntry {
    file: string;
    line: number;
    column: number;
    endLine?: number;
    endColumn?: number;
    name?: string;
    kind?: string;
    context?: string;
}

export interface ClassResult {
    classes: ClassEntry[];
    totalCount: number;
    nextCursor?: string;
    stale?: boolean;
}

export interface ClassEntry {
    name: string;
    qualifiedName?: string;
    file: string;
    line: number;
    column: number;
    kind: string;
    containerName?: string;
}

export interface FileResult {
    files: FileEntry[];
    totalCount: number;
    nextCursor?: string;
    stale?: boolean;
}

export interface FileEntry {
    name: string;
    path: string;
}

export interface SearchTextResult {
    matches: SearchTextMatch[];
    totalCount: number;
    nextCursor?: string;
    stale?: boolean;
}

export interface SearchTextMatch {
    file: string;
    line: number;
    column: number;
    context: string;
}

export interface TypeHierarchyResult {
    element: TypeElement;
    supertypes: TypeElement[];
    subtypes: TypeElement[];
}

export interface TypeElement {
    name: string;
    qualifiedName?: string;
    file?: string;
    line?: number;
    kind: string;
}

export interface CallHierarchyResult {
    element: CallElement;
    calls: CallElement[];
}

export interface CallElement {
    name: string;
    detail?: string;
    file: string;
    line: number;
    column: number;
}

export interface ImplementationResult {
    implementations: ImplementationEntry[];
    totalCount: number;
    nextCursor?: string;
    stale?: boolean;
}

export interface ImplementationEntry {
    name: string;
    file: string;
    line: number;
    column: number;
    kind: string;
}

export interface SymbolResult {
    symbols: SymbolEntry[];
    totalCount: number;
    nextCursor?: string;
    stale?: boolean;
}

export interface SymbolEntry {
    name: string;
    qualifiedName?: string;
    kind: string;
    file: string;
    line: number;
    column: number;
    containerName?: string;
}

export interface DiagnosticsResult {
    file?: string;
    diagnostics: DiagnosticEntry[];
    totalCount: number;
}

export interface DiagnosticEntry {
    file: string;
    line: number;
    column: number;
    endLine?: number;
    endColumn?: number;
    severity: string;
    message: string;
    source?: string;
    code?: string | number;
}

export interface ReadFileResult {
    file: string;
    content: string;
    lineCount: number;
    language?: string;
}

export interface RenameResult {
    renamed: boolean;
    affectedFiles: string[];
    message: string;
}

export interface MoveFileResult {
    moved: boolean;
    oldPath: string;
    newPath: string;
    message: string;
}

export interface FormatResult {
    formatted: boolean;
    file: string;
    message: string;
}

export interface IndexStatusResult {
    ready: boolean;
    workspaceFolders: string[];
    message: string;
}

export interface BuildResult {
    success: boolean;
    message: string;
}

export interface ActiveFileResult {
    files: ActiveFileEntry[];
}

export interface ActiveFileEntry {
    file: string;
    language?: string;
    line?: number;
    column?: number;
}
