import { MockComponent } from 'ng-mocks';

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DatasetInput } from '@osf/shared/models/charts/dataset-input.model';

import { provideOSFCore } from '@testing/osf.testing.provider';

import { LoadingSpinnerComponent } from '../loading-spinner/loading-spinner.component';

import { BarChartComponent } from './bar-chart.component';

describe('BarChartComponent', () => {
  let component: BarChartComponent;
  let fixture: ComponentFixture<BarChartComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [BarChartComponent, MockComponent(LoadingSpinnerComponent)],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(BarChartComponent);
    component = fixture.componentInstance;
  });

  it('should have default values', () => {
    expect(component.isLoading()).toBe(false);
    expect(component.title()).toBe('');
    expect(component.labels()).toEqual([]);
    expect(component.datasets()).toEqual([]);
    expect(component.showTicks()).toBe(true);
    expect(component.orientation()).toBe('horizontal');
    expect(component.showExpandedSection()).toBe(false);
  });

  it('should compute chart data and options from inputs', () => {
    const labels = ['A', 'B'];
    const datasets: DatasetInput[] = [{ label: 'Visits', data: [1, 2] }];

    fixture.componentRef.setInput('labels', labels);
    fixture.componentRef.setInput('datasets', datasets);
    fixture.detectChanges();

    expect(component.data()?.labels).toEqual(labels);
    expect(component.data()?.datasets).toHaveLength(1);
    expect(component.options()?.indexAxis).toBe('y');
    expect(component.options()?.plugins?.legend).toEqual(expect.objectContaining({ display: false }));
    expect(component.options()?.scales?.['x']?.ticks).toEqual(expect.objectContaining({ display: true }));
  });

  it('should use dataset color for chart data and barColor', () => {
    fixture.componentRef.setInput('datasets', [{ label: 'Visits', data: [1], color: '#ff0000' }]);
    fixture.detectChanges();

    expect(component.data()?.datasets[0].backgroundColor).toBe('#ff0000');
    expect(component.data()?.datasets[0].borderColor).toBe('#ff0000');
    expect(component.barColor()).toBe('#ff0000');
  });

  it('should apply vertical orientation and hide ticks', () => {
    fixture.componentRef.setInput('orientation', 'vertical');
    fixture.componentRef.setInput('showTicks', false);
    fixture.detectChanges();

    expect(component.options()?.indexAxis).toBe('x');
    expect(component.options()?.scales?.['x']?.ticks).toEqual(expect.objectContaining({ display: false }));
    expect(component.options()?.scales?.['y']?.ticks).toEqual(expect.objectContaining({ display: false }));
  });
});
