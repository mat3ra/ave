import { getProgrammingLanguageFromFileExtension } from "@mat3ra/code/dist/js/utils";
import TabsMenu from "@mat3ra/cove/dist/mui/components/tabs/TabsMenu";
import type { TabItem } from "@mat3ra/cove/dist/mui/components/tabs/types";
import CodeMirror from "@mat3ra/cove/dist/other/codemirror";
import type { ExecutionUnitInputItemSchema } from "@mat3ra/esse/dist/js/types";
import Stack from "@mui/material/Stack";
import React from "react";

/** `input[]` row for an execution unit; optional `name` is set by `setInputItemNameByIndex` for tab labels. */
export type ExecutionUnitInput = ExecutionUnitInputItemSchema & {
    name?: string;
};

type ExecutionUnitInputFilePanelProps = {
    index: number;
    input: ExecutionUnitInput;
    isActive: boolean;
    activeInnerTabIndex: number;
    onInnerTabChange: (tabIndex: number) => void;
    onTemplateTabClick: (tabId: string) => void;
    onPreviewTabClick: (tabId: string, inputIndex: number) => void;
    onContentUpdate: (content: string) => void;
    onRenderedUpdate: (content: string) => void;
    renderedContent: string;
    lineWrapping: boolean;
    adjustable?: boolean;
    isStandalone?: boolean;
};

const codeMirrorDefaults: Record<string, unknown> = {
    lineNumbers: true,
    autofocus: false,
    minHeight: 70,
};

export function ExecutionUnitInputFilePanel({
    index,
    input,
    isActive,
    activeInnerTabIndex,
    onInnerTabChange,
    onTemplateTabClick,
    onPreviewTabClick,
    onContentUpdate,
    onRenderedUpdate,
    renderedContent,
    lineWrapping,
    adjustable,
    isStandalone,
}: ExecutionUnitInputFilePanelProps) {
    const contentTabIdString = `template-${index}`;
    const previewTabIdString = `preview-${index}`;

    const fileTabs: TabItem[] = [
        {
            className: "",
            itemName: "template",
            iconCls: "",
            onClick: () => {
                onInnerTabChange(0);
                onTemplateTabClick(contentTabIdString);
            },
            dataName: contentTabIdString,
        },
        {
            className: "",
            itemName: "preview",
            iconCls: input.isManuallyChanged ? "actions.edit" : "",
            onClick: () => {
                onInnerTabChange(1);
                onPreviewTabClick(previewTabIdString, index);
            },
            dataName: previewTabIdString,
        },
    ];

    return (
        <Stack
            spacing={2}
            id={String(index)}
            className={`ExecutionFile ${isActive ? "active" : ""}`}
            sx={{
                display: isActive ? undefined : "none",
            }}
        >
            <TabsMenu tabs={fileTabs} activeTabIndex={activeInnerTabIndex} sx={{ fontSize: 12 }} />
            <Stack
                spacing={2}
                id={contentTabIdString}
                key={contentTabIdString}
                className={`ContentTabPane ${activeInnerTabIndex === 0 ? "active" : ""}`}
                sx={{
                    display: activeInnerTabIndex === 0 ? undefined : "none",
                }}
            >
                <CodeMirror
                    content={input.template.content}
                    updateContent={onContentUpdate}
                    language={getProgrammingLanguageFromFileExtension(
                        input.template.name,
                        "jinja2",
                    )}
                    options={
                        {
                            ...codeMirrorDefaults,
                            autoSave: true,
                            lineWrapping,
                        } as any
                    }
                />
            </Stack>
            <Stack
                spacing={2}
                key={previewTabIdString}
                id={previewTabIdString}
                className={`PreviewTabPane ${activeInnerTabIndex === 1 ? "active" : ""}`}
                sx={{
                    display: activeInnerTabIndex === 1 ? undefined : "none",
                }}
            >
                <CodeMirror
                    content={renderedContent}
                    updateContent={onRenderedUpdate}
                    language={getProgrammingLanguageFromFileExtension(
                        input.template.name,
                        "jinja2",
                    )}
                    options={
                        {
                            ...codeMirrorDefaults,
                            readOnly: !adjustable || isStandalone,
                            lineWrapping,
                        } as any
                    }
                />
            </Stack>
        </Stack>
    );
}
