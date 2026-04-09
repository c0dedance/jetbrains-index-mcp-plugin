import * as vscode from 'vscode';
import { CommandHistoryService, CommandEntry } from '../history/CommandHistoryService';

class HistoryItem extends vscode.TreeItem {
    constructor(entry: CommandEntry) {
        super(entry.toolName, vscode.TreeItemCollapsibleState.None);

        const statusIcon = entry.status === 'success' ? '$(pass)' : entry.status === 'error' ? '$(error)' : '$(loading~spin)';
        this.description = `${statusIcon} ${entry.duration !== undefined ? `${entry.duration}ms` : 'running'}`;
        this.tooltip = entry.result ? `${entry.toolName}: ${entry.result.substring(0, 200)}` : entry.toolName;

        this.iconPath = new vscode.ThemeIcon(
            entry.status === 'success' ? 'pass' : entry.status === 'error' ? 'error' : 'loading~spin',
        );
    }
}

export class HistoryTreeProvider implements vscode.TreeDataProvider<HistoryItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<HistoryItem | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    constructor(private readonly historyService: CommandHistoryService) {
        historyService.onDidChange(() => {
            this._onDidChangeTreeData.fire(undefined);
        });
    }

    getTreeItem(element: HistoryItem): HistoryItem {
        return element;
    }

    getChildren(): HistoryItem[] {
        return this.historyService.getEntries()
            .slice()
            .reverse()
            .map(e => new HistoryItem(e));
    }

    dispose(): void {
        this._onDidChangeTreeData.dispose();
    }
}
