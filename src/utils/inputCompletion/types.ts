/**
 * The part of a JSON schema the input-file completion reads. ESSE schemas are JSON Schema
 * draft-07 objects; this keeps the completion code independent of the full typings.
 */
export interface SchemaNode {
    type?: string | string[];
    properties?: Record<string, SchemaNode>;
    oneOf?: SchemaNode[];
    enum?: unknown[];
    default?: unknown;
    description?: string;
    items?: SchemaNode | SchemaNode[];
}

/**
 * One keyword of a Fortran namelist, as the schema describes it.
 */
export interface KeywordDescription {
    name: string;
    /** JSON type of the value (`string`, `number`, `integer`, `boolean`), or `array`. */
    type: string;
    /** For arrays, the JSON type of one element. */
    itemType?: string;
    enumValues: unknown[];
    defaultValue?: unknown;
    description?: string;
}

/**
 * A suggestion, shaped like CodeMirror's `Completion` so that it is passed on as is, while the
 * code that builds it does not depend on CodeMirror.
 */
export interface CompletionItem {
    label: string;
    /** Text inserted instead of `label`, e.g. a quoted Fortran string. */
    apply?: string;
    /** Short text shown next to the label: a type, a default. */
    detail?: string;
    /** Documentation shown beside the list. */
    info?: string;
    /** Icon category: `keyword`, `property`, `enum`, `variable`, `namespace`, `class`. */
    type?: string;
    boost?: number;
}
