import { MockComponent } from 'ng-mocks';

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PIE_CHART_PALETTE } from '@osf/shared/constants/pie-chart-palette';
import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { provideOSFCore } from '@testing/osf.testing.provider';

import { LoadingSpinnerComponent } from '../loading-spinner/loading-spinner.component';

import { DoughnutChartComponent } from './doughnut-chart.component';

describe('DoughnutChartComponent', () => {
  let component: DoughnutChartComponent;
  let fixture: ComponentFixture<DoughnutChartComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DoughnutChartComponent, MockComponent(LoadingSpinnerComponent)],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(DoughnutChartComponent);
    component = fixture.componentInstance;
  });

  it('should have default values', () => {
    expect(component.isLoading()).toBe(false);
    expect(component.title()).toBe('');
    expect(component.labels()).toEqual([]);
    expect(component.datasets()).toEqual([]);
  });

  it('should compute chart data from inputs', () => {
    const labels = ['Public', 'Private'];
    const datasets: DatasetInput[] = [{ label: 'Projects', data: [10, 5] }];

    fixture.componentRef.setInput('labels', labels);
    fixture.componentRef.setInput('datasets', datasets);
    fixture.detectChanges();

    expect(component.data().labels).toEqual(labels);
    expect(component.data().datasets).toHaveLength(1);
    expect(component.data().datasets[0].backgroundColor).toBe(PIE_CHART_PALETTE);
    expect(component.data().datasets[0].borderWidth).toBe(0);
  });

  it('should use dataset color when provided', () => {
    fixture.componentRef.setInput('datasets', [{ label: 'Projects', data: [10], color: '#ff0000' }]);
    fixture.detectChanges();

    expect(component.data().datasets[0].backgroundColor).toBe('#ff0000');
  });

  it('should hide the chart legend', () => {
    expect(component.options().plugins?.legend?.display).toBe(false);
    expect(component.options().plugins?.legend?.position).toBe('bottom');
    expect(component.options().cutout).toBe('60%');
  });
});
