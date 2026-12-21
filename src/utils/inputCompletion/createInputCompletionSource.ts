import type { CompletionResources } from "./cursorContexts/CursorContext";
import { detectCursorContext } from "./detectCursorContext";
import type { CompletionItem } from "./types";

/**
 * The parts of CodeMirror's `CompletionContext` that are read. Typed structurally, so this
 * package does not depend on `@codemirror/autocomplete` itself; cove's editor provides it.
 */
export interface EditorCompletionRequest {
    state: { doc: { toString(): string } };
    pos: number;
    explicit: boolean;
}

export interface EditorCompletionResult {
    from: number;
    options: CompletionItem[];
    validFor?: RegExp;
}

/** While the typed text still matches, CodeMirror filters the open list instead of asking again. */
const VALID_FOR_PATTERN = /^[&'\w.+-]*$/;

/**
 * A CodeMirror completion source for input templates. It reads its schema and rendering context
 * through `getResources` on every request, so the editor can keep one source for its lifetime
 * while the unit, its application or the context change (cove's editor does not pick up a new
 * source after it is mounted).
 */
export function createInputCompletionSource(getResources: () => CompletionResources) {
    return (request: EditorCompletionRequest): EditorCompletionResult => {
        const resources = getResources();
        const documentText = request.state.doc.toString();
        const cursorContext = detectCursorContext(documentText, request.pos, resources.schemaIndex);
        const hasTypedText = cursorContext !== null && request.pos > cursorContext.from;
        if (
            !cursorContext ||
            (cursorContext.needsTypedText && !hasTypedText && !request.explicit)
        ) {
            return { from: request.pos, options: [] };
        }
        return {
            from: cursorContext.from,
            options: cursorContext.completions(resources),
            validFor: VALID_FOR_PATTERN,
        };
    };
}
