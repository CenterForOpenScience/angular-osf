import { TranslatePipe } from '@ngx-translate/core';

import { ChartModule } from 'primeng/chart';

import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, PLATFORM_ID, signal } from '@angular/core';

import { buildCartesianChartData, ChartCssVars, readChartCssVars } from '@osf/shared/helpers/chart.helper';
import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { ChartData, ChartOptions } from 'chart.js';

@Component({
  selector: 'osf-line-chart',
  imports: [ChartModule, TranslatePipe],
  templateUrl: './line-chart.component.html',
  styleUrl: './line-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LineChartComponent {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly cssVars = signal<ChartCssVars | null>(null);

  readonly title = input<string>('');
  readonly labels = input<string[]>([]);
  readonly datasets = input<DatasetInput[]>([]);

  readonly data = computed<ChartData | null>(() => {
    const vars = this.cssVars();
    return vars ? buildCartesianChartData(this.labels(), this.datasets(), vars) : null;
  });

  readonly options = computed<ChartOptions | null>(() => {
    const vars = this.cssVars();
    if (!vars) {
      return null;
    }

    return {
      maintainAspectRatio: false,
      aspectRatio: 0.8,
      plugins: {
        legend: {
          display: false,
          position: 'top',
        },
      },
      scales: {
        x: {
          ticks: {
            color: vars.textColorSecondary,
            maxTicksLimit: 10,
          },
          grid: {
            display: false,
            color: vars.surfaceBorder,
          },
        },
        y: {
          ticks: {
            color: vars.textColorSecondary,
          },
          grid: {
            display: false,
            color: vars.surfaceBorder,
          },
        },
      },
    };
  });

  constructor() {
    if (this.isBrowser) {
      this.cssVars.set(readChartCssVars());
    }
  }
}
