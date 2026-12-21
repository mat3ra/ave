import type { KeywordDescription } from "../types";

/**
 * A JSON value written as a Fortran namelist literal: strings quoted, logicals as `.true.`.
 */
export function formatFortranValue(value: unknown): string {
    if (typeof value === "string") return `'${value}'`;
    if (typeof value === "boolean") return value ? ".true." : ".false.";
    return String(value);
}

/** Short type label shown next to a keyword, e.g. `string`, `number[]`, `= 'scf'`. */
export function describeKeywordType(keyword: KeywordDescription): string {
    const type = keyword.type === "array" ? `${keyword.itemType ?? "value"}[]` : keyword.type;
    if (keyword.defaultValue === undefined || keyword.type === "array") return type;
    return `${type} = ${formatFortranValue(keyword.defaultValue)}`;
}
