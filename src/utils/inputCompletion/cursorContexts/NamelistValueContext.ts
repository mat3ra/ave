import type { CompletionItem, KeywordDescription } from "../types";
import type { CompletionResources, CursorContext } from "./CursorContext";
import { formatFortranValue } from "./valueFormatting";

const LOGICAL_VALUES = [true, false];

/**
 * The cursor is in the value of a keyword: `occupations = |`. Suggests the keyword's allowed
 * values, or `.true.`/`.false.` for a logical, with the default first.
 */
export class NamelistValueContext implements CursorContext {
    readonly needsTypedText = false;

    constructor(
        private readonly namelistName: string,
        private readonly keywordName: string,
        readonly from: number,
    ) {}

    completions({ schemaIndex }: CompletionResources): CompletionItem[] {
        const keyword = schemaIndex?.keyword(this.namelistName, this.keywordName);
        if (!keyword) return [];
        return allowedValues(keyword).map((value) => ({
            label: formatFortranValue(value),
            type: "enum",
            detail: value === keyword.defaultValue ? "default" : undefined,
            info: keyword.description,
            boost: value === keyword.defaultValue ? 1 : 0,
        }));
    }
}

function allowedValues(keyword: KeywordDescription): unknown[] {
    if (keyword.enumValues.length) return keyword.enumValues;
    return keyword.type === "boolean" ? LOGICAL_VALUES : [];
}
