import { BlockHeaderContext } from "./cursorContexts/BlockHeaderContext";
import { CardOptionContext } from "./cursorContexts/CardOptionContext";
import type { CursorContext } from "./cursorContexts/CursorContext";
import { NamelistKeywordContext } from "./cursorContexts/NamelistKeywordContext";
import { NamelistValueContext } from "./cursorContexts/NamelistValueContext";
import { TemplatePathContext } from "./cursorContexts/TemplatePathContext";
import type { InputSchemaIndex } from "./InputSchemaIndex";

const TEMPLATE_OPENERS = ["{{", "{%"];
const TEMPLATE_CLOSERS = ["}}", "%}"];
const RAW_START_PATTERN = /\{%-?\s*raw\s*-?%\}/g;
const RAW_END_PATTERN = /\{%-?\s*endraw\s*-?%\}/g;
const NAMELIST_START_PATTERN = /^\s*&(\w+)/;
const NAMELIST_END_PATTERN = /^\s*\/\s*$/;
const LINE_START_WORD_PATTERN = /^\s*(\w+)/;
const BLOCK_HEADER_PATTERN = /^\s*(&?)(\w*)$/;
const CARD_OPTION_PATTERN = /^\s*(\w+)\s+[({]?\s*(\w*)$/;
const TEMPLATE_PATH_PATTERN = /[\w.]*$/;
const KEYWORD_PATTERN = /^\s*(\w*)$/;
const VALUE_PATTERN = /^\s*('?[\w.+-]*)$/;
const INDEX_SUFFIX_PATTERN = /\(.*$/;

interface OpenBlocks {
    namelistName?: string;
    cardName?: string;
}

/**
 * Works out where the cursor is in an input template, from the text before it. Fortran namelists
 * are scanned line by line: `&NAME` opens a namelist, a lone `/` closes it, a known card name at
 * the start of a line outside namelists opens a card. Jinja is checked first, so that
 * `restart_mode = '{{ input.| }}'` completes template paths, not values. Without a schema only
 * template paths are completed.
 */
export function detectCursorContext(
    documentText: string,
    position: number,
    schemaIndex?: InputSchemaIndex,
): CursorContext | null {
    const textBeforeCursor = documentText.slice(0, position);
    const lineStart = textBeforeCursor.lastIndexOf("\n") + 1;
    const lineText = textBeforeCursor.slice(lineStart);
    if (isInsideTemplateTag(lineText) && !isInsideRawBlock(textBeforeCursor)) {
        return templatePathContext(lineText, position);
    }
    if (!schemaIndex) return null;
    const blocks = findOpenBlocks(textBeforeCursor.slice(0, lineStart), schemaIndex);
    const headerMatch = lineText.match(BLOCK_HEADER_PATTERN);
    if (headerMatch && (headerMatch[1] || !blocks.namelistName)) {
        return blockHeaderContext(headerMatch, blocks, position);
    }
    if (blocks.namelistName) return namelistContext(blocks.namelistName, lineText, position);
    return cardOptionContext(lineText, position, schemaIndex);
}

function isInsideTemplateTag(lineText: string): boolean {
    const lastOpener = Math.max(...TEMPLATE_OPENERS.map((opener) => lineText.lastIndexOf(opener)));
    const lastCloser = Math.max(...TEMPLATE_CLOSERS.map((closer) => lineText.lastIndexOf(closer)));
    return lastOpener >= 0 && lastOpener > lastCloser;
}

/** Inside `{% raw %} ... {% endraw %}`, `{{ }}` is literal text, not a template expression. */
function isInsideRawBlock(textBeforeCursor: string): boolean {
    const lastStart = lastMatchIndex(textBeforeCursor, RAW_START_PATTERN);
    return lastStart > lastMatchIndex(textBeforeCursor, RAW_END_PATTERN);
}

function lastMatchIndex(text: string, pattern: RegExp): number {
    return [...text.matchAll(pattern)].reduce((last, match) => match.index ?? last, -1);
}

function templatePathContext(lineText: string, position: number): CursorContext {
    const pathText = lineText.match(TEMPLATE_PATH_PATTERN)?.[0] ?? "";
    const parts = pathText.split(".");
    const partial = parts.pop() ?? "";
    return new TemplatePathContext(parts, position - partial.length);
}

function findOpenBlocks(textBeforeLine: string, schemaIndex: InputSchemaIndex): OpenBlocks {
    return textBeforeLine.split("\n").reduce<OpenBlocks>((blocks, line) => {
        const namelistStart = line.match(NAMELIST_START_PATTERN);
        if (namelistStart) return { namelistName: namelistStart[1] };
        if (NAMELIST_END_PATTERN.test(line)) return {};
        const word = line.match(LINE_START_WORD_PATTERN)?.[1];
        if (!blocks.namelistName && word && schemaIndex.hasCard(word)) return { cardName: word };
        return blocks;
    }, {});
}

/**
 * A word alone at the start of a line outside namelists, or anything after `&`. Inside a card the
 * lines hold data (`Si 28.0855 si.upf`), so a header is suggested there only for capitals.
 */
function blockHeaderContext(
    headerMatch: RegExpMatchArray,
    blocks: OpenBlocks,
    position: number,
): CursorContext | null {
    const [, ampersand, partial] = headerMatch;
    if (!ampersand && blocks.cardName && partial !== partial.toUpperCase()) return null;
    return new BlockHeaderContext(position - partial.length - ampersand.length, Boolean(ampersand));
}

/**
 * Inside a namelist: the assignment being typed is the text after the last comma outside quotes
 * (`a = 1, b = |`). Before its `=` a keyword is typed, after it a value. Comments (`!`) are left
 * alone.
 */
function namelistContext(
    namelistName: string,
    lineText: string,
    position: number,
): CursorContext | null {
    const assignment = currentAssignment(lineText);
    if (assignment === null) return null;
    const equalsIndex = assignment.indexOf("=");
    if (equalsIndex < 0) {
        const keyword = assignment.match(KEYWORD_PATTERN)?.[1];
        return keyword === undefined
            ? null
            : new NamelistKeywordContext(namelistName, position - keyword.length);
    }
    const value = assignment.slice(equalsIndex + 1).match(VALUE_PATTERN)?.[1];
    if (value === undefined) return null;
    const keywordName = assignment.slice(0, equalsIndex).trim().replace(INDEX_SUFFIX_PATTERN, "");
    return new NamelistValueContext(namelistName, keywordName, position - value.length);
}

/** The text of the assignment at the cursor, or null inside a comment or a closed string. */
function currentAssignment(lineText: string): string | null {
    let isInQuotes = false;
    let assignmentStart = 0;
    for (let index = 0; index < lineText.length; index += 1) {
        const character = lineText[index];
        if (character === "'" || character === '"') isInQuotes = !isInQuotes;
        if (!isInQuotes && character === "!") return null;
        if (!isInQuotes && character === ",") assignmentStart = index + 1;
    }
    return lineText.slice(assignmentStart);
}

function cardOptionContext(
    lineText: string,
    position: number,
    schemaIndex: InputSchemaIndex,
): CursorContext | null {
    const match = lineText.match(CARD_OPTION_PATTERN);
    if (!match || !schemaIndex.hasCard(match[1])) return null;
    return new CardOptionContext(match[1], position - match[2].length);
}
