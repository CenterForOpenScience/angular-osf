import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { buildCartesianChartData, ChartCssVars, readChartCssVars, resolveDatasetColor } from './chart.helper';

describe('chart.helper', () => {
  const vars: ChartCssVars = {
    textColorSecondary: '#111111',
    surfaceBorder: '#222222',
    defaultBackgroundColor: '#333333',
    defaultBorderColor: '#444444',
  };

  it('should read chart css variables from the document', () => {
    const getPropertyValue = vi.fn((prop: string) => {
      const colors: Record<string, string> = {
        '--dark-blue-1': '#1a365d',
        '--grey-2': '#e2e8f0',
        '--pr-blue-1': '#3182ce',
      };
      return colors[prop] || '';
    });

    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue,
    } as unknown as CSSStyleDeclaration);

    expect(readChartCssVars()).toEqual({
      textColorSecondary: '#1a365d',
      surfaceBorder: '#e2e8f0',
      defaultBackgroundColor: '#3182ce',
      defaultBorderColor: '#3182ce',
    });
  });

  it('should build cartesian chart data with default colors', () => {
    const labels = ['A', 'B'];
    const datasets: DatasetInput[] = [{ label: 'Visits', data: [1, 2] }];

    expect(buildCartesianChartData(labels, datasets, vars)).toEqual({
      labels,
      datasets: [
        {
          label: 'Visits',
          data: [1, 2],
          backgroundColor: '#333333',
          borderColor: '#444444',
        },
      ],
    });
  });

  it('should build cartesian chart data with dataset colors', () => {
    const datasets: DatasetInput[] = [{ label: 'Visits', data: [1], color: '#ff0000' }];

    expect(buildCartesianChartData(['A'], datasets, vars).datasets[0]).toEqual(
      expect.objectContaining({
        backgroundColor: '#ff0000',
        borderColor: '#ff0000',
      })
    );
  });

  it('should resolve dataset color from the first dataset', () => {
    expect(resolveDatasetColor([{ label: 'Visits', data: [1], color: '#00ff00' }], vars)).toBe('#00ff00');
  });

  it('should fall back to default background color when dataset color is missing', () => {
    expect(resolveDatasetColor([{ label: 'Visits', data: [1] }], vars)).toBe('#333333');
  });

  it('should return empty string when dataset color and css vars are missing', () => {
    expect(resolveDatasetColor([], null)).toBe('');
  });
});
