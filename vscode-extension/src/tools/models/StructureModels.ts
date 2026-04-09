export interface StructureNode {
    name: string;
    kind: string;
    detail?: string;
    file?: string;
    line?: number;
    column?: number;
    children?: StructureNode[];
}

export interface FileStructureResult {
    file: string;
    structure: StructureNode[];
}
