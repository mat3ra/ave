import type { CompletionItem } from "../types";
import type { CompletionResources, CursorContext } from "./CursorContext";

/**
 * The cursor follows a card name on its header line: `K_POINTS |`. Suggests the card's options.
 */
export class CardOptionContext implements CursorContext {
    readonly needsTypedText = false;

    constructor(
        private readonly cardName: string,
        readonly from: number,
    ) {}

    completions({ schemaIndex }: CompletionResources): CompletionItem[] {
        return (schemaIndex?.cardOptions(this.cardName) ?? []).map((option) => ({
            label: String(option),
            type: "enum",
            detail: `${this.cardName.toUpperCase()} option`,
        }));
    }
}
