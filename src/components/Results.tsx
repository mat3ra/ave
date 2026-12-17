/* eslint-disable jsx-a11y/label-has-associated-control */
import Checkbox from "@mat3ra/cove/dist/mui/components/checkbox/Checkbox";
import Grid from "@mui/material/Grid";
import React from "react";

const CheckboxComponent = Checkbox as any;

export type ResultsAllowedItem = { name: string };

export interface ResultsProps {
    allowed?: ResultsAllowedItem[];
    selected?: string[];
    onChange: (item: ResultsAllowedItem, enabled: boolean) => void;
    className?: string;
    data_tid?: string;
    children?: React.ReactNode;
}

export function Results({
    className = "",
    data_tid,
    children,
    allowed = [],
    selected = [],
    onChange,
}: ResultsProps) {
    return (
        <Grid container spacing={1} className={className} data-tid={data_tid}>
            {children && (
                <Grid container spacing={2} size={12}>
                    {children}
                </Grid>
            )}
            <Grid container columnSpacing={1} size={12}>
                {allowed.map((result) => {
                    return (
                        <Grid
                            key={result.name}
                            id={result.name}
                            size={{
                                xs: 12,
                                sm: 6,
                                md: 4,
                                lg: 3,
                            }}
                        >
                            <CheckboxComponent
                                label={result.name}
                                checked={selected.includes(result.name)}
                                onChange={(checked: boolean) => {
                                    onChange(result, checked);
                                }}
                            />
                        </Grid>
                    );
                })}
            </Grid>
        </Grid>
    );
}
