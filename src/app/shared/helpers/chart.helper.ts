import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { ChartData } from 'chart.js';

export interface ChartCssVars {
  textColorSecondary: string;
  surfaceBorder: string;
  defaultBackgroundColor: string;
  defaultBorderColor: string;
}

export function readChartCssVars(): ChartCssVars {
  const documentStyle = getComputedStyle(document.documentElement);

  return {
    textColorSecondary: documentStyle.getPropertyValue('--dark-blue-1'),
    surfaceBorder: documentStyle.getPropertyValue('--grey-2'),
    defaultBackgroundColor: documentStyle.getPropertyValue('--pr-blue-1'),
    defaultBorderColor: documentStyle.getPropertyValue('--pr-blue-1'),
  };
}

export function buildCartesianChartData(labels: string[], datasets: DatasetInput[], vars: ChartCssVars): ChartData {
  return {
    labels,
    datasets: datasets.map((dataset) => ({
      label: dataset.label,
      data: dataset.data,
      backgroundColor: dataset.color || vars.defaultBackgroundColor,
      borderColor: dataset.color || vars.defaultBorderColor,
    })),
  };
}

export function resolveDatasetColor(datasets: DatasetInput[], vars: ChartCssVars | null): string {
  return datasets[0]?.color || vars?.defaultBackgroundColor || '';
}
