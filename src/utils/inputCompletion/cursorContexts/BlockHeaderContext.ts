import type { CompletionItem } from "../types";
import type { CompletionResources, CursorContext } from "./CursorContext";

/**
 * The cursor is at the start of a line outside any namelist, where a namelist (`&SYSTEM`) or a
 * card (`ATOMIC_POSITIONS`) can begin. After `&` only namelists apply.
 */
export class BlockHeaderContext implements CursorContext {
    readonly needsTypedText = true;

    constructor(
        readonly from: number,
        private readonly onlyNamelists: boolean,
    ) {}

    completions({ schemaIndex }: CompletionResources): CompletionItem[] {
        if (!schemaIndex) return [];
        const namelists = schemaIndex.namelistNames.map((name) => ({
            label: `&${name}`,
            type: "namespace",
            detail: "namelist",
        }));
        if (this.onlyNamelists) return namelists;
        const cards = schemaIndex.cardNames.map((name) => ({
            label: name,
            type: "class",
            detail: "card",
        }));
        return [...namelists, ...cards];
    }
}
