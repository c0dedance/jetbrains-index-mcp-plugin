import * as vscode from 'vscode';
import { getMaxHistorySize } from '../settings/McpSettings';

export type CommandStatus = 'running' | 'success' | 'error';

export interface CommandEntry {
    id: string;
    toolName: string;
    parameters: Record<string, unknown>;
    status: CommandStatus;
    startedAt: number;
    duration?: number;
    result?: string;
}

export class CommandHistoryService {
    static instance: CommandHistoryService | undefined;

    private entries: CommandEntry[] = [];
    private counter = 0;

    private readonly _onDidChange = new vscode.EventEmitter<void>();
    readonly onDidChange = this._onDidChange.event;

    recordCommand(toolName: string, params: Record<string, unknown>): string {
        const id = `cmd-${++this.counter}`;
        this.entries.push({
            id,
            toolName,
            parameters: params,
            status: 'running',
            startedAt: Date.now(),
        });
        this.trim();
        this._onDidChange.fire();
        return id;
    }

    updateStatus(toolName: string, status: CommandStatus, result?: string, duration?: number): void {
        for (let i = this.entries.length - 1; i >= 0; i--) {
            const e = this.entries[i];
            if (e.toolName === toolName && e.status === 'running') {
                e.status = status;
                e.result = result;
                e.duration = duration;
                break;
            }
        }
        this._onDidChange.fire();
    }

    getEntries(): readonly CommandEntry[] {
        return this.entries;
    }

    clear(): void {
        this.entries = [];
        this._onDidChange.fire();
    }

    private trim(): void {
        const max = getMaxHistorySize();
        if (this.entries.length > max) {
            this.entries = this.entries.slice(this.entries.length - max);
        }
    }

    dispose(): void {
        this._onDidChange.dispose();
        CommandHistoryService.instance = undefined;
    }
}
