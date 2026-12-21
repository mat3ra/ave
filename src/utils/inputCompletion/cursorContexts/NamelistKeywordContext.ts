import type { CompletionItem } from "../types";
import type { CompletionResources, CursorContext } from "./CursorContext";
import { describeKeywordType } from "./valueFormatting";

/**
 * The cursor is where a keyword of a namelist is typed: `&SYSTEM` ... `ecut|`.
 */
export class NamelistKeywordContext implements CursorContext {
    readonly needsTypedText = true;

    constructor(
        private readonly namelistName: string,
        readonly from: number,
    ) {}

    completions({ schemaIndex }: CompletionResources): CompletionItem[] {
        return (schemaIndex?.keywords(this.namelistName) ?? []).map((keyword) => ({
            label: keyword.name,
            type: "property",
            detail: describeKeywordType(keyword),
            info: keyword.description,
        }));
    }
}
