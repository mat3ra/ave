/* eslint-disable @typescript-eslint/no-floating-promises */
import assert from "node:assert";
import test from "node:test";
import JSONSchemasInterface from "@mat3ra/esse/dist/js/esse/JSONSchemasInterface";
import esseSchemas from "@mat3ra/esse/dist/js/schemas.json";
import type { JSONSchema7 } from "json-schema";

import { createInputCompletionSource } from "../src/utils/inputCompletion/createInputCompletionSource";
import type { CompletionResources } from "../src/utils/inputCompletion/cursorContexts/CursorContext";
import { detectCursorContext } from "../src/utils/inputCompletion/detectCursorContext";
import { getInputSchemaIndex } from "../src/utils/inputCompletion/getInputSchemaIndex";
import { InputSchemaIndex } from "../src/utils/inputCompletion/InputSchemaIndex";
import {
    closestVersion,
    findInputSchemaId,
} from "../src/utils/inputCompletion/inputSchemaSelection";
import type { SchemaNode } from "../src/utils/inputCompletion/types";

const PW_X_SCHEMA_ID = "apse/file/applications/espresso/7.2/pw.x";
JSONSchemasInterface.setSchemas(esseSchemas as unknown as JSONSchema7[]);
const pwxIndex = new InputSchemaIndex(
    JSONSchemasInterface.getSchemaById(PW_X_SCHEMA_ID) as SchemaNode,
);

/**
 * `|` marks the cursor; returns the completion labels offered there.
 */
function labelsAt(markedText: string, resources: CompletionResources = { schemaIndex: pwxIndex }) {
    const position = markedText.indexOf("|");
    const text = markedText.replace("|", "");
    const context = detectCursorContext(text, position, resources.schemaIndex);
    return context ? context.completions(resources).map((item) => item.label) : null;
}

function contextName(markedText: string): string | null {
    const position = markedText.indexOf("|");
    return (
        detectCursorContext(markedText.replace("|", ""), position, pwxIndex)?.constructor.name ??
        null
    );
}

test("InputSchemaIndex: reads namelists and cards of the pw.x schema", () => {
    assert.deepStrictEqual(pwxIndex.namelistNames.slice(0, 3), ["CONTROL", "SYSTEM", "ELECTRONS"]);
    assert.ok(pwxIndex.cardNames.includes("K_POINTS"));
    assert.ok(pwxIndex.cardOptions("k_points").includes("automatic"));
});

test("InputSchemaIndex: keywords of each namelist, optional namelists included", () => {
    assert.ok(pwxIndex.keyword("SYSTEM", "celldm"));
    assert.ok(pwxIndex.keyword("SYSTEM", "A"));
    assert.strictEqual(pwxIndex.keyword("system", "Starting_Magnetization")?.type, "array");
    assert.ok(pwxIndex.keyword("ions", "ion_dynamics")?.enumValues.includes("verlet"));
    assert.ok(pwxIndex.keyword("CELL", "cell_dynamics"));
});

test("detectCursorContext: keywords inside a namelist, case-insensitive header", () => {
    const labels = labelsAt("&system\n    ecut|");
    assert.ok(labels?.includes("ecutwfc") && labels.includes("ibrav"));
    assert.strictEqual(contextName("&CONTROL\n  a = 1, b|"), "NamelistKeywordContext");
});

test("detectCursorContext: values of a keyword, quoted strings and logicals", () => {
    assert.ok(labelsAt("&SYSTEM\n    occupations = |")?.includes("'smearing'"));
    assert.ok(labelsAt("&SYSTEM\n    occupations = 'sm|")?.includes("'smearing'"));
    assert.deepStrictEqual(labelsAt("&CONTROL\n    tstress = |"), [".true.", ".false."]);
    assert.strictEqual(
        contextName("&SYSTEM\n  starting_magnetization(1) = |"),
        "NamelistValueContext",
    );
});

test("detectCursorContext: nothing inside comments or after a closed value", () => {
    assert.strictEqual(contextName("&SYSTEM\n    ibrav = 2 ! lattice |"), null);
    assert.strictEqual(contextName("&CONTROL\n    calculation = 'scf' |"), null);
});

test("detectCursorContext: namelist and card headers outside namelists", () => {
    assert.strictEqual(contextName("&CONTROL\n/\n&EL|"), "BlockHeaderContext");
    assert.deepStrictEqual(labelsAt("&|")?.slice(0, 2), ["&CONTROL", "&SYSTEM"]);
    assert.ok(labelsAt("&CONTROL\n/\nK_|")?.includes("K_POINTS"));
    assert.strictEqual(contextName("&CONTROL\n    &SY|"), "BlockHeaderContext");
});

test("detectCursorContext: card options on the header line, card data left alone", () => {
    assert.ok(labelsAt("/\nK_POINTS a|")?.includes("automatic"));
    assert.ok(labelsAt("/\nATOMIC_POSITIONS {|")?.includes("crystal"));
    assert.strictEqual(contextName("/\nATOMIC_SPECIES\nSi 28.0855 si.u|"), null);
    assert.strictEqual(contextName("/\nATOMIC_SPECIES\nS|"), "BlockHeaderContext");
    assert.strictEqual(contextName("/\nATOMIC_SPECIES\nsi|"), null);
});

test("detectCursorContext: template paths come before namelist values", () => {
    const renderingContext = { input: { RESTART_MODE: "from_scratch", IBRAV: 0 }, kgrid: {} };
    const resources = { schemaIndex: pwxIndex, renderingContext };
    assert.deepStrictEqual(labelsAt("&CONTROL\n  restart_mode = '{{ input.|", resources), [
        "RESTART_MODE",
        "IBRAV",
    ]);
    assert.deepStrictEqual(labelsAt("{% for d in |", resources), ["input", "kgrid"]);
    assert.deepStrictEqual(labelsAt("{{ missing.|", resources), []);
    assert.strictEqual(contextName("&CONTROL\n outdir = {% raw %}'{{ JOB|"), null);
});

test("detectCursorContext: without a schema only template paths are completed", () => {
    const renderingContext = { JOB_WORK_DIR: "/tmp" };
    assert.deepStrictEqual(labelsAt("cd {{ |", { renderingContext }), ["JOB_WORK_DIR"]);
    assert.strictEqual(labelsAt("&SYSTEM\n ecut|", { renderingContext }), null);
});

test("createInputCompletionSource: waits for typed text unless asked", () => {
    const source = createInputCompletionSource(() => ({ schemaIndex: pwxIndex }));
    const request = (text: string, explicit = false) => ({
        state: { doc: { toString: () => text } },
        pos: text.length,
        explicit,
    });
    assert.strictEqual(source(request("&SYSTEM\n    ")).options.length, 0);
    assert.ok(source(request("&SYSTEM\n    ", true)).options.length > 100);
    const result = source(request("&SYSTEM\n    occupations = "));
    assert.strictEqual(result.from, "&SYSTEM\n    occupations = ".length);
    assert.ok(result.options.some((option) => option.label === "'smearing'"));
});

test("findInputSchemaId: closest older schema version, else the oldest newer one", () => {
    const ids = [PW_X_SCHEMA_ID, "apse/file/applications/espresso/7.2/pw.x/system"];
    assert.strictEqual(
        findInputSchemaId("espresso", "7.5", "pw.x", "pw_scf.in", ids),
        PW_X_SCHEMA_ID,
    );
    assert.strictEqual(
        findInputSchemaId("espresso", "6.3", "pw.x", "pw_scf.in", ids),
        PW_X_SCHEMA_ID,
    );
    assert.strictEqual(findInputSchemaId("espresso", "7.5", "pw.x", "run.sh", ids), undefined);
    assert.strictEqual(findInputSchemaId("espresso", "7.5", "ph.x", "ph.in", ids), undefined);
    assert.strictEqual(closestVersion("7.10", ["7.2", "7.9", "7.11"]), "7.9");
    assert.strictEqual(closestVersion("6.3", ["7.9", "7.2"]), "7.2");
    assert.strictEqual(closestVersion("latest", ["7.2"]), undefined);
});

test("getInputSchemaIndex: finds and caches the index through JSONSchemasInterface", () => {
    const index = getInputSchemaIndex("espresso", "7.5", "pw.x", "pw_scf.in");
    assert.ok(index?.hasNamelist("SYSTEM"));
    assert.strictEqual(getInputSchemaIndex("espresso", "7.5", "pw.x", "pw_scf.in"), index);
});
