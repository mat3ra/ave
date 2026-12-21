/**
 * Which ESSE schema describes an input file, by application, executable and file name.
 * Each entry is one program's input format; another program (ph.x, VASP's INCAR) is another entry.
 */
interface InputFormat {
    /** `$id` of the schema of the whole file; `{version}` is the application version. */
    schemaIdTemplate: string;
    /** Input files of the executable that are in this format. */
    fileNamePattern: RegExp;
}

const VERSION_PLACEHOLDER = "{version}";

const INPUT_FORMATS: Record<string, Record<string, InputFormat>> = {
    espresso: {
        "pw.x": {
            schemaIdTemplate: "apse/file/applications/espresso/{version}/pw.x",
            fileNamePattern: /\.in$/,
        },
    },
};

/**
 * The `$id` of the schema for an input file, or undefined if none applies. Uses the schema of
 * the requested version, or else of the closest older version that has one: QE 7.5 is described
 * by the 7.2 schema until a 7.5 schema exists. Never a newer version, whose keywords an older
 * release would reject.
 */
export function findInputSchemaId(
    applicationName: string,
    applicationVersion: string,
    executableName: string,
    fileName: string,
    availableSchemaIds: Iterable<string>,
): string | undefined {
    const format = INPUT_FORMATS[applicationName]?.[executableName];
    if (!format || !format.fileNamePattern.test(fileName)) return undefined;
    const schemaVersions = availableVersions(format.schemaIdTemplate, availableSchemaIds);
    const version = closestVersion(applicationVersion, schemaVersions);
    return version === undefined
        ? undefined
        : format.schemaIdTemplate.replace(VERSION_PLACEHOLDER, version);
}

function availableVersions(schemaIdTemplate: string, schemaIds: Iterable<string>): string[] {
    const [prefix, suffix] = schemaIdTemplate.split(VERSION_PLACEHOLDER);
    return [...schemaIds]
        .filter((id) => id.startsWith(prefix) && id.endsWith(suffix))
        .map((id) => id.slice(prefix.length, id.length - suffix.length))
        .filter((version) => parseVersion(version) !== undefined);
}

/** The requested version if available, else the newest older one, else the oldest newer one. */
export function closestVersion(requested: string, available: string[]): string | undefined {
    const requestedParts = parseVersion(requested);
    if (!requestedParts) return undefined;
    const sorted = newestFirst(available);
    const isNewer = (version: string) =>
        compareVersions(parseVersion(version) ?? [], requestedParts) > 0;
    return sorted.find((version) => !isNewer(version)) ?? sorted.filter(isNewer).pop();
}

function newestFirst(versions: string[]): string[] {
    return [...versions].sort((first, second) =>
        compareVersions(parseVersion(second) ?? [], parseVersion(first) ?? []),
    );
}

/** `7.4.1` → `[7, 4, 1]`; undefined for anything that is not dot-separated numbers. */
function parseVersion(version: string): number[] | undefined {
    if (!/^\d+(\.\d+)*$/.test(version)) return undefined;
    return version.split(".").map(Number);
}

/** Numeric comparison, so that 7.10 is newer than 7.9; missing parts count as 0. */
function compareVersions(first: number[], second: number[]): number {
    const length = Math.max(first.length, second.length);
    for (let index = 0; index < length; index += 1) {
        const difference = (first[index] ?? 0) - (second[index] ?? 0);
        if (difference !== 0) return difference;
    }
    return 0;
}
