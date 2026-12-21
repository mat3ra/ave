import type { InputSchemaIndex } from "../InputSchemaIndex";
import type { CompletionItem } from "../types";

/**
 * What completions can draw on: the schema of the file being edited, if there is one, and the
 * context the template is rendered with (for paths inside `{{ }}` and `{% %}`).
 */
export interface CompletionResources {
    schemaIndex?: InputSchemaIndex;
    renderingContext?: Record<string, unknown>;
}

/**
 * Where the cursor is in an input template, and therefore which suggestions apply there.
 */
export interface CursorContext {
    /** Document offset where the text being completed starts; suggestions replace from here. */
    readonly from: number;
    /** Whether to stay quiet until something is typed, unless completion is asked for explicitly. */
    readonly needsTypedText: boolean;
    completions(resources: CompletionResources): CompletionItem[];
}
