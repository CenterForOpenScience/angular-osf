import { TranslatePipe } from '@ngx-translate/core';

import { ChartModule } from 'primeng/chart';

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { PIE_CHART_PALETTE } from '@osf/shared/constants/pie-chart-palette';
import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { ChartData, ChartOptions } from 'chart.js';

@Component({
  selector: 'osf-pie-chart',
  imports: [ChartModule, TranslatePipe],
  templateUrl: './pie-chart.component.html',
  styleUrl: './pie-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PieChartComponent {
  readonly title = input<string>('');
  readonly labels = input<string[]>([]);
  readonly datasets = input<DatasetInput[]>([]);

  readonly options = computed<ChartOptions>(() => ({
    maintainAspectRatio: true,
    responsive: true,
    plugins: {
      legend: {
        display: true,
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
