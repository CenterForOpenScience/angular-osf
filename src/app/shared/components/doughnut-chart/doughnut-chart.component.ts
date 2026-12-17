import { TranslatePipe } from '@ngx-translate/core';

import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primeng/accordion';
import { ChartModule } from 'primeng/chart';

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { PIE_CHART_PALETTE } from '@osf/shared/constants/pie-chart-palette';
import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { LoadingSpinnerComponent } from '../loading-spinner/loading-spinner.component';

import { ChartData, ChartOptions } from 'chart.js';

@Component({
  selector: 'osf-doughnut-chart',
  imports: [
    ChartModule,
    TranslatePipe,
    LoadingSpinnerComponent,
    Accordion,
    AccordionHeader,
    AccordionPanel,
    AccordionContent,
  ],
  templateUrl: './doughnut-chart.component.html',
  styleUrl: './doughnut-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoughnutChartComponent {
  readonly isLoading = input<boolean>(false);
  readonly title = input<string>('');
  readonly labels = input<string[]>([]);
  readonly datasets = input<DatasetInput[]>([]);

  readonly PIE_CHART_PALETTE = PIE_CHART_PALETTE;

  readonly options = computed<ChartOptions<'doughnut'>>(() => ({
    cutout: '60%',
    maintainAspectRatio: true,
    responsive: true,
    plugins: {
      legend: {
        display: false,
        position: 'bottom',
      },
    },
  }));

  readonly data = computed<ChartData>(() => ({
    labels: this.labels(),
    datasets: this.datasets().map((dataset) => ({
      label: dataset.label,
      data: dataset.data,
      backgroundColor: dataset.color || PIE_CHART_PALETTE,
      borderWidth: 0,
    })),
  }));
}
