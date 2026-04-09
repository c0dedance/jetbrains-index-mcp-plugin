import * as vscode from 'vscode';
import { AbstractMcpTool } from '../AbstractMcpTool';
import { ToolCallResult } from '../../server/models/McpModels';
import { SchemaBuilder } from '../schema/SchemaBuilder';
import { BuildResult } from '../models/ToolModels';
import * as ToolNames from '../../constants/ToolNames';

export class BuildProjectTool extends AbstractMcpTool {
    readonly name = ToolNames.BUILD_PROJECT;
    readonly description =
        'Build the project using the VS Code task system. ' +
        'Executes the default build task or a named task.';

    readonly inputSchema = SchemaBuilder.tool()
        .projectPath()
        .stringProperty('taskName', 'Name of the build task to run. Omit to use the default build task.')
        .build();

    async doExecute(_folder: vscode.WorkspaceFolder, args: Record<string, unknown>): Promise<ToolCallResult> {
        const taskName = this.getString(args, 'taskName');

        const tasks = await vscode.tasks.fetchTasks();
        let task: vscode.Task | undefined;

        if (taskName) {
            task = tasks.find(t => t.name === taskName);
            if (!task) {
                return this.createErrorResult(`Build task not found: ${taskName}. Available: ${tasks.map(t => t.name).join(', ')}`);
            }
        } else {
            task = tasks.find(t => t.group?.id === 'build');
            if (!task) {
                return this.createErrorResult('No default build task found. Configure one or specify taskName.');
            }
        }

        return new Promise<ToolCallResult>((resolve) => {
            const disposable = vscode.tasks.onDidEndTaskProcess(e => {
                if (e.execution.task === task) {
                    disposable.dispose();
                    const result: BuildResult = {
                        success: e.exitCode === 0,
                        message: e.exitCode === 0
                            ? `Build task "${task!.name}" completed successfully.`
                            : `Build task "${task!.name}" failed with exit code ${e.exitCode}.`,
                    };
                    resolve(this.createJsonResult(result));
                }
            });
            vscode.tasks.executeTask(task!);
        });
    }
}
