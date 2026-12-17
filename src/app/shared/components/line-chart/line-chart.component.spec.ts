import { MockModule } from 'ng-mocks';

import { ChartModule } from 'primeng/chart';

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { provideOSFCore } from '@testing/osf.testing.provider';

import { LineChartComponent } from './line-chart.component';

describe('LineChartComponent', () => {
  let component: LineChartComponent;
  let fixture: ComponentFixture<LineChartComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [LineChartComponent, MockModule(ChartModule)],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(LineChartComponent);
    component = fixture.componentInstance;
  });

  it('should have default values', () => {
    expect(component.title()).toBe('');
    expect(component.labels()).toEqual([]);
    expect(component.datasets()).toEqual([]);
  });

  it('should compute chart data and options from inputs', () => {
    const labels = ['Mon', 'Tue'];
    const datasets: DatasetInput[] = [{ label: 'Visits', data: [1, 2] }];

    fixture.componentRef.setInput('labels', labels);
    fixture.componentRef.setInput('datasets', datasets);
    fixture.detectChanges();

    expect(component.data()?.labels).toEqual(labels);
    expect(component.data()?.datasets).toHaveLength(1);
    expect(component.options()?.aspectRatio).toBe(0.8);
    expect(component.options()?.plugins?.legend).toEqual(expect.objectContaining({ display: false }));
    expect(component.options()?.scales?.['x']?.ticks).toEqual(expect.objectContaining({ maxTicksLimit: 10 }));
    expect(component.options()?.scales?.['x']?.grid).toEqual(expect.objectContaining({ display: false }));
  });

  it('should use dataset color when provided', () => {
    fixture.componentRef.setInput('datasets', [{ label: 'Visits', data: [1], color: '#ff0000' }]);
    fixture.detectChanges();

    expect(component.data()?.datasets[0].backgroundColor).toBe('#ff0000');
    expect(component.data()?.datasets[0].borderColor).toBe('#ff0000');
  });
});
