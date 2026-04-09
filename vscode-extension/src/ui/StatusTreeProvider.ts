import * as vscode from 'vscode';

interface ServerStatus {
    running: boolean;
    port?: number;
    host?: string;
    url?: string;
    toolCount?: number;
    error?: string;
}

class StatusItem extends vscode.TreeItem {
    constructor(label: string, description?: string, icon?: string) {
        super(label, vscode.TreeItemCollapsibleState.None);
        this.description = description;
        if (icon) {
            this.iconPath = new vscode.ThemeIcon(icon);
        }
    }
}

export class StatusTreeProvider implements vscode.TreeDataProvider<StatusItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<StatusItem | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    private status: ServerStatus = { running: false };

    update(status: ServerStatus): void {
        this.status = status;
        this._onDidChangeTreeData.fire(undefined);
    }

    getTreeItem(element: StatusItem): StatusItem {
        return element;
    }

    getChildren(): StatusItem[] {
        const items: StatusItem[] = [];

        if (this.status.error) {
            items.push(new StatusItem('Status', 'Error', 'error'));
            items.push(new StatusItem('Error', this.status.error, 'warning'));
        } else if (this.status.running) {
            items.push(new StatusItem('Status', 'Running', 'pass'));
            if (this.status.url) {
                items.push(new StatusItem('URL', this.status.url, 'link'));
            }
            if (this.status.port) {
                items.push(new StatusItem('Port', String(this.status.port), 'plug'));
            }
            if (this.status.toolCount !== undefined) {
                items.push(new StatusItem('Tools', String(this.status.toolCount), 'tools'));
            }
        } else {
            items.push(new StatusItem('Status', 'Stopped', 'circle-slash'));
        }

        return items;
    }

    dispose(): void {
        this._onDidChangeTreeData.dispose();
    }
}
