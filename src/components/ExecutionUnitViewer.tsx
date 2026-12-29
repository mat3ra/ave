import {
    getProgrammingLanguageFromFileExtension,
    getUUID,
    refreshCodeMirror,
} from "@mat3ra/code/dist/js/utils";
import TabsMenu from "@mat3ra/cove/dist/mui/components/tabs/TabsMenu";
import type { TabItem } from "@mat3ra/cove/dist/mui/components/tabs/types";
import CodeMirror from "@mat3ra/cove/dist/other/codemirror";
import type { PropertyHolderSchema } from "@mat3ra/esse/dist/js/types";
import { ExecutionUnit } from "@mat3ra/wode";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import setClass from "classnames";
import React, { useState } from "react";

import { executionUnitHasConvergenceMonitor } from "../utils/executionUnitMonitors";
import { type UnitEndpoint, buildEndpointTabItems } from "../utils/unitEndpoints";
import { UnitOutput } from "./UnitOutput";

type ExecutionUnitInstance = InstanceType<typeof ExecutionUnit>;

type ExecutionUnitInputRow = ExecutionUnitInstance["input"][number];

type JobPropertyForMonitors = Pick<PropertyHolderSchema, "source" | "data" | "repetition">;

// `jobId` is optional: callers pass properties already scoped to one job, so requiring it here
// left Charts empty for every unit. Still compared when given.
export function getMonitorsFromProperties(
    unit: any,
    jobProperties: readonly JobPropertyForMonitors[] | null | undefined,
    jobId: string | undefined,
): { name: string }[] {
    if (!jobProperties || !Array.isArray(jobProperties)) {
        return [];
    }
    const properties = jobProperties.filter((p) => {
        return (
            (!jobId || p.source.info.jobId === jobId) &&
            p.source.info.unitId === unit.flowchartId &&
            p.repetition === unit.repetition &&
            unit.monitorNames.includes(p.data.name)
        );
    });
    return properties.map((p) => p.data);
}

export type ExecutionUnitViewerProps = {
    unit: any;
    onOutputUpdateRequest: (flowchartId: string, skip: number, limit: number) => void;
    jobProperties: readonly JobPropertyForMonitors[];
    /** Current job ID; used for monitor filtering. */
    jobId?: string;
    /** Endpoints this unit serves while it runs; shown as one outbound tab each. */
    unitEndpoints?: readonly UnitEndpoint[];
    /** Stdout of this unit, already joined; shown in the Output tab. */
    output?: string;
    /** Injected component for rendering convergence charts. */
    ConvergencesListComponent?: React.ComponentType<{
        monitors: { name: string }[];
        idPrefix: string;
        idGenerator: () => string;
    }>;
};

function inputFileDisplayName(file: ExecutionUnitInputRow): string {
    return file.template.name;
}

function renderExecutionFile(
    tabId: string | number,
    file: ExecutionUnitInputRow,
    isActive: boolean,
) {
    const displayName = inputFileDisplayName(file);
    const language = getProgrammingLanguageFromFileExtension(displayName);
    const options = {
        lineNumbers: true,
        mode: language,
        autofocus: false,
        viewportMargin: Infinity,
        minHeight: 70,
    };

    return (
        <Box
            key={String(tabId)}
            id={String(tabId)}
            className={setClass(isActive ? "active" : "hidden")}
        >
            <CodeMirror content={file.rendered} language={language} options={options} readOnly />
        </Box>
    );
}

export function ExecutionUnitViewer(props: ExecutionUnitViewerProps) {
    const {
        unit,
        onOutputUpdateRequest,
        jobProperties,
        jobId,
        unitEndpoints,
        output = "",
        ConvergencesListComponent,
    } = props;
    const [activeTabId, setActiveTabId] = useState("output");
    const [activeFileTabIndex, setActiveFileTabIndex] = useState(0);

    const isTabActive = (tab: string) => tab === activeTabId;
    const getActiveClassByTab = (tab: string) => (isTabActive(tab) ? "active" : "");

    const monitors = getMonitorsFromProperties(unit, jobProperties, jobId);

    const fileTabs: TabItem[] = [];
    unit.input.forEach((file: ExecutionUnitInputRow, index: number) => {
        const tabId = `preview-${index}`;
        fileTabs.push({
            id: "input",
            className: "",
            itemName: inputFileDisplayName(file),
            onClick: () => {
                setActiveFileTabIndex(index);
                refreshCodeMirror(tabId);
            },
        });
    });

    const hasConvergenceMonitor = executionUnitHasConvergenceMonitor(unit);

    const tabs: TabItem[] = [
        {
            id: "input",
            className: "",
            itemName: "Input",
            onClick: () => {
                setActiveTabId("input");
                refreshCodeMirror(`${unit.flowchartId}-input`);
            },
        },
        {
            id: "output",
            className: "",
            itemName: "Output",
            onClick: () => {
                setActiveTabId("output");
            },
        },
    ];

    tabs.push(...buildEndpointTabItems(unitEndpoints));

    if (hasConvergenceMonitor) {
        tabs.push({
            id: "charts",
            className: "",
            itemName: "Charts",
            onClick: () => {
                setActiveTabId("charts");
                window.dispatchEvent(new Event("resize"));
            },
        });
    }

    const activeTabIndex = tabs.findIndex((item) => item.id === activeTabId);

    return (
        <Stack
            className="ExecutionUnitViewer fc-alt"
            sx={{
                overflow: "hidden",
            }}
        >
            <TabsMenu tabs={tabs} activeTabIndex={activeTabIndex} variant="fullWidth" />
            <Stack
                className={getActiveClassByTab("input")}
                id={`${unit.flowchartId}-input`}
                sx={{
                    overflow: "hidden",
                    display: isTabActive("input") ? undefined : "none",
                }}
            >
                <TabsMenu tabs={fileTabs} activeTabIndex={activeFileTabIndex} />
                <Box
                    sx={{
                        overflow: "auto",
                        flex: 1,
                    }}
                >
                    {unit.input.map((file: ExecutionUnitInputRow, index: number) => {
                        const isActive = index === activeFileTabIndex;
                        return renderExecutionFile(index, file, isActive);
                    })}
                </Box>
            </Stack>

            {isTabActive("output") ? (
                <Stack
                    className={getActiveClassByTab("output")}
                    id={`${unit.flowchartId}-output`}
                    sx={{
                        overflow: "hidden",
                    }}
                >
                    <TabsMenu
                        tabs={[
                            {
                                className: "",
                                itemName: "Stdout",
                                href: `#${unit.flowchartId}-output-stdout`,
                            },
                        ]}
                        variant="fullWidth"
                        activeTabIndex={0}
                        centered
                    />

                    <UnitOutput
                        id={`${unit.flowchartId}-output-stdout`}
                        unit={unit}
                        output={output}
                        onOutputUpdateRequest={onOutputUpdateRequest}
                    />
                </Stack>
            ) : null}

            {hasConvergenceMonitor && ConvergencesListComponent && isTabActive("charts") ? (
                <Stack
                    className={getActiveClassByTab("charts")}
                    id={`${unit.flowchartId}-charts`}
                    sx={{
                        overflow: "hidden",
                    }}
                >
                    <ConvergencesListComponent
                        monitors={monitors}
                        idPrefix={unit.flowchartId}
                        idGenerator={getUUID}
                    />
                </Stack>
            ) : null}
        </Stack>
    );
}
