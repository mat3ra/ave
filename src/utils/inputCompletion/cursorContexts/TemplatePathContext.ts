import type { CompletionItem } from "../types";
import type { CompletionResources, CursorContext } from "./CursorContext";

const PREVIEW_LENGTH = 200;

/**
 * The cursor is inside a Jinja expression or statement (`{{ input.| }}`, `{% for x in in| %}`).
 * Suggests the keys found at the typed path of the rendering context.
 */
export class TemplatePathContext implements CursorContext {
    readonly needsTypedText = false;

    constructor(
        private readonly path: string[],
        readonly from: number,
    ) {}

    completions({ renderingContext }: CompletionResources): CompletionItem[] {
        const target = this.path.reduce<unknown>(
            (value, key) => (isPlainObject(value) ? value[key] : undefined),
            renderingContext,
        );
        if (!isPlainObject(target)) return [];
        return Object.entries(target).map(([key, value]) => ({
            label: key,
            type: "variable",
            detail: describeValueKind(value),
            info: previewValue(value),
        }));
    }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function describeValueKind(value: unknown): string {
    if (Array.isArray(value)) return `array(${value.length})`;
    return value === null ? "null" : typeof value;
}

function previewValue(value: unknown): string | undefined {
    try {
        const text = JSON.stringify(value);
        if (text === undefined) return undefined;
        return text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}…` : text;
    } catch {
        return undefined;
    }
}
