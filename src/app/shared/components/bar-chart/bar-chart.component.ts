import { TranslatePipe } from '@ngx-translate/core';

import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primeng/accordion';
import { ChartModule } from 'primeng/chart';

import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, PLATFORM_ID, signal } from '@angular/core';

import {
  buildCartesianChartData,
  ChartCssVars,
  readChartCssVars,
  resolveDatasetColor,
} from '@osf/shared/helpers/chart.helper';
import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { LoadingSpinnerComponent } from '../loading-spinner/loading-spinner.component';

import { ChartData, ChartOptions } from 'chart.js';

@Component({
  selector: 'osf-bar-chart',
  imports: [
    ChartModule,
    TranslatePipe,
    LoadingSpinnerComponent,
    AccordionContent,
    AccordionHeader,
    AccordionPanel,
    Accordion,
  ],
  templateUrl: './bar-chart.component.html',
  styleUrl: './bar-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarChartComponent {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly cssVars = signal<ChartCssVars | null>(null);

  readonly isLoading = input<boolean>(false);
  readonly title = input<string>('');
  readonly labels = input<string[]>([]);
  readonly datasets = input<DatasetInput[]>([]);
  readonly showTicks = input<boolean>(true);
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal');
  readonly showExpandedSection = input<boolean>(false);

  readonly barColor = computed(() => resolveDatasetColor(this.datasets(), this.cssVars()));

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
      indexAxis: this.orientation() === 'horizontal' ? 'y' : 'x',
      maintainAspectRatio: false,
      aspectRatio: 0.9,
      responsive: true,
      plugins: {
        legend: {
          display: false,
          position: 'top',
        },
      },
      scales: {
        x: {
          ticks: {
            display: this.showTicks(),
            color: vars.textColorSecondary,
          },
          grid: {
            display: false,
            color: vars.surfaceBorder,
          },
        },
        y: {
          ticks: {
            display: this.showTicks(),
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
