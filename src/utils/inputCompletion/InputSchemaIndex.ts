import type { KeywordDescription, SchemaNode } from "./types";

/**
 * Lookup of an input file's namelists, their keywords and its cards, built once from the
 * resolved ESSE schema of the whole file (e.g. `apse/file/applications/espresso/7.2/pw.x`).
 *
 * Names are matched case-insensitively, as Fortran does. Every keyword of a namelist is one of its
 * `properties` (the layout generated from QE's helpdoc since SOF-8171).
 */
export class InputSchemaIndex {
    private readonly namelists = new Map<string, Map<string, KeywordDescription>>();

    private readonly cards = new Map<string, unknown[]>();

    constructor(fileSchema: SchemaNode) {
        Object.entries(fileSchema.properties ?? {}).forEach(([blockName, blockSchema]) => {
            const objectSchema = findObjectSchema(blockSchema);
            if (!objectSchema) return;
            if (isCardSchema(objectSchema)) {
                this.cards.set(blockName.toUpperCase(), cardOptions(objectSchema));
            } else {
                this.namelists.set(blockName.toUpperCase(), collectKeywords(objectSchema));
            }
        });
    }

    get namelistNames(): string[] {
        return [...this.namelists.keys()];
    }

    get cardNames(): string[] {
        return [...this.cards.keys()];
    }

    hasNamelist(namelistName: string): boolean {
        return this.namelists.has(namelistName.toUpperCase());
    }

    hasCard(cardName: string): boolean {
        return this.cards.has(cardName.toUpperCase());
    }

    keywords(namelistName: string): KeywordDescription[] {
        return [...(this.namelists.get(namelistName.toUpperCase())?.values() ?? [])];
    }

    keyword(namelistName: string, keywordName: string): KeywordDescription | undefined {
        return this.namelists.get(namelistName.toUpperCase())?.get(keywordName.toLowerCase());
    }

    cardOptions(cardName: string): unknown[] {
        return this.cards.get(cardName.toUpperCase()) ?? [];
    }
}

/**
 * The object schema of a block: the block itself, or, for an optional block written as
 * `oneOf: [schema, {type: "null"}]`, the branch that has properties.
 */
function findObjectSchema(schema: SchemaNode): SchemaNode | undefined {
    if (schema.properties) return schema;
    return schema.oneOf?.find((branch) => branch.properties);
}

/** Cards hold their lines in `values`; namelists hold keywords. */
function isCardSchema(schema: SchemaNode): boolean {
    return Boolean(schema.properties?.values || schema.properties?.card_option);
}

function cardOptions(schema: SchemaNode): unknown[] {
    return schema.properties?.card_option?.enum ?? [];
}

function collectKeywords(schema: SchemaNode): Map<string, KeywordDescription> {
    return new Map(
        Object.entries(schema.properties ?? {}).map(([name, propertySchema]) => [
            name.toLowerCase(),
            describeKeyword(name, propertySchema),
        ]),
    );
}

function describeKeyword(name: string, schema: SchemaNode): KeywordDescription {
    const itemSchema = Array.isArray(schema.items) ? undefined : schema.items;
    const type = firstType(schema.type) ?? (schema.items ? "array" : "string");
    return {
        name,
        type,
        itemType: type === "array" ? firstType(itemSchema?.type) : undefined,
        enumValues: schema.enum ?? itemSchema?.enum ?? [],
        defaultValue: schema.default ?? itemSchema?.default,
        description: schema.description,
    };
}

function firstType(type: string | string[] | undefined): string | undefined {
    return Array.isArray(type) ? type[0] : type;
}
