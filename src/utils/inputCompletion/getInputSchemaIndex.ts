import JSONSchemasInterface from "@mat3ra/esse/dist/js/esse/JSONSchemasInterface";

import { InputSchemaIndex } from "./InputSchemaIndex";
import { findInputSchemaId } from "./inputSchemaSelection";
import type { SchemaNode } from "./types";

const indexesBySchemaId = new Map<string, InputSchemaIndex>();

/**
 * The schema index for an input file of a unit, from the schemas registered with ESSE's
 * `JSONSchemasInterface` (web-app registers them through webapp-core; the bundle already holds
 * them). Indexes are built once per schema and kept.
 */
export function getInputSchemaIndex(
    applicationName: string,
    applicationVersion: string,
    executableName: string,
    fileName: string,
): InputSchemaIndex | undefined {
    const schemaId = findInputSchemaId(
        applicationName,
        applicationVersion,
        executableName,
        fileName,
        JSONSchemasInterface.schemasCache.keys(),
    );
    if (!schemaId) return undefined;
    if (!indexesBySchemaId.has(schemaId)) {
        const schema = JSONSchemasInterface.getSchemaById(schemaId);
        if (!schema) return undefined;
        indexesBySchemaId.set(schemaId, new InputSchemaIndex(schema as SchemaNode));
    }
    return indexesBySchemaId.get(schemaId);
}
