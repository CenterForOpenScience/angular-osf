import { MockModule } from 'ng-mocks';

import { ChartModule } from 'primeng/chart';

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PIE_CHART_PALETTE } from '@osf/shared/constants/pie-chart-palette';
import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { provideOSFCore } from '@testing/osf.testing.provider';

import { PieChartComponent } from './pie-chart.component';

describe('PieChartComponent', () => {
  let component: PieChartComponent;
  let fixture: ComponentFixture<PieChartComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PieChartComponent, MockModule(ChartModule)],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(PieChartComponent);
    component = fixture.componentInstance;
  });

  it('should have default values', () => {
    expect(component.title()).toBe('');
    expect(component.labels()).toEqual([]);
    expect(component.datasets()).toEqual([]);
  });

  it('should compute chart data from inputs', () => {
    const labels = ['Label1', 'Label2'];
    const datasets: DatasetInput[] = [{ label: 'Dataset 1', data: [10, 20] }];

    fixture.componentRef.setInput('labels', labels);
    fixture.componentRef.setInput('datasets', datasets);
    fixture.detectChanges();

    expect(component.data().labels).toEqual(labels);
    expect(component.data().datasets).toHaveLength(1);
    expect(component.data().datasets[0].backgroundColor).toBe(PIE_CHART_PALETTE);
    expect(component.data().datasets[0].borderWidth).toBe(0);
  });

  it('should use dataset color when provided', () => {
    fixture.componentRef.setInput('datasets', [{ label: 'Dataset 1', data: [10], color: '#ff0000' }]);
    fixture.detectChanges();

    expect(component.data().datasets[0].backgroundColor).toBe('#ff0000');
  });

  it('should show legend at the bottom', () => {
    expect(component.options().plugins?.legend?.display).toBe(true);
    expect(component.options().plugins?.legend?.position).toBe('bottom');
    expect(component.options().maintainAspectRatio).toBe(true);
    expect(component.options().responsive).toBe(true);
  });
});
