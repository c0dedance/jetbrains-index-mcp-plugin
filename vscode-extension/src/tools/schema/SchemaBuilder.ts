type JsonSchema = Record<string, unknown>;

export class SchemaBuilder {
    private properties: Record<string, JsonSchema> = {};
    private requiredFields: string[] = [];

    static tool(): SchemaBuilder {
        return new SchemaBuilder();
    }

    projectPath(): this {
        this.properties['project_path'] = {
            type: 'string',
            description: 'Absolute path to the project/workspace root. Optional if only one workspace folder is open.',
        };
        return this;
    }

    file(description?: string): this {
        this.properties['file'] = {
            type: 'string',
            description: description ?? 'File path relative to the project root.',
        };
        return this;
    }

    lineAndColumn(): this {
        this.properties['line'] = {
            type: 'integer',
            description: '1-based line number.',
        };
        this.properties['column'] = {
            type: 'integer',
            description: '1-based column number.',
        };
        return this;
    }

    stringProperty(name: string, description: string): this {
        this.properties[name] = { type: 'string', description };
        return this;
    }

    intProperty(name: string, description: string): this {
        this.properties[name] = { type: 'integer', description };
        return this;
    }

    boolProperty(name: string, description: string): this {
        this.properties[name] = { type: 'boolean', description };
        return this;
    }

    enumProperty(name: string, description: string, values: string[]): this {
        this.properties[name] = { type: 'string', description, enum: values };
        return this;
    }

    property(name: string, schema: JsonSchema): this {
        this.properties[name] = schema;
        return this;
    }

    required(...names: string[]): this {
        this.requiredFields.push(...names);
        return this;
    }

    pageSize(description?: string): this {
        this.properties['pageSize'] = {
            type: 'integer',
            description: description ?? 'Number of results per page.',
        };
        return this;
    }

    cursor(): this {
        this.properties['cursor'] = {
            type: 'string',
            description: 'Opaque cursor token from a previous response to fetch the next page.',
        };
        return this;
    }

    build(): Record<string, unknown> {
        const schema: Record<string, unknown> = {
            type: 'object',
            properties: this.properties,
        };
        if (this.requiredFields.length > 0) {
            schema['required'] = this.requiredFields;
        }
        return schema;
    }
}
