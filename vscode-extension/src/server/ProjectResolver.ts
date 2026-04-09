import * as vscode from 'vscode';
import * as path from 'path';

export interface ProjectResolution {
    workspaceFolder: vscode.WorkspaceFolder;
}

export interface ProjectResolutionError {
    message: string;
    availableProjects: string[];
}

export type ProjectResolutionResult =
    | { ok: true; value: ProjectResolution }
    | { ok: false; error: ProjectResolutionError };

export function resolveProject(projectPath?: string): ProjectResolutionResult {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) {
        return {
            ok: false,
            error: { message: 'No workspace folder is open in VS Code.', availableProjects: [] },
        };
    }

    if (!projectPath) {
        return { ok: true, value: { workspaceFolder: folders[0] } };
    }

    const normalized = normalizePath(projectPath);

    // Exact match
    for (const f of folders) {
        if (normalizePath(f.uri.fsPath) === normalized) {
            return { ok: true, value: { workspaceFolder: f } };
        }
    }

    // Subdirectory match
    for (const f of folders) {
        if (normalized.startsWith(normalizePath(f.uri.fsPath) + path.sep)) {
            return { ok: true, value: { workspaceFolder: f } };
        }
    }

    // Name match
    for (const f of folders) {
        if (f.name === projectPath) {
            return { ok: true, value: { workspaceFolder: f } };
        }
    }

    return {
        ok: false,
        error: {
            message: `Project not found: ${projectPath}`,
            availableProjects: folders.map(f => f.uri.fsPath),
        },
    };
}

export function normalizePath(p: string): string {
    return path.resolve(p);
}
