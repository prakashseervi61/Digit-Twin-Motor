import { Chart, registerables } from 'chart.js';
import { ProductType, TelemetryPayload, PRODUCT_METRICS } from './types/digitalTwin';

Chart.register(...registerables);

export class TelemetryChart {
  private canvas: HTMLCanvasElement;
  private maxPoints = 30;
  private chart!: Chart;
  private chartData: any;
  private currentProduct: ProductType = 'INDUCTION_MOTOR';

  private readonly CHART_COLORS = ['#38bdf8', '#f97316', '#a855f7', '#ef4444'];
  private readonly CHART_BG = ['rgba(56,189,248,0.1)', 'rgba(249,115,22,0.1)', 'rgba(168,85,247,0.05)', 'rgba(239,68,68,0.05)'];

  constructor(canvasId: string) {
    this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    this.buildChartData('INDUCTION_MOTOR');
    this.initChart();
  }

  public setProduct(productType: ProductType): void {
    if (this.currentProduct === productType) return;
    this.currentProduct = productType;
    this.buildChartData(productType);
    if (this.chart) {
      this.chart.destroy();
      this.initChart();
    }
  }

  private buildChartData(product: ProductType): void {
    const metrics = PRODUCT_METRICS[product].slice(0, 4);
    this.chartData = {
      labels: [],
      datasets: metrics.map((m, i) => ({
        label: m.label,
        data: [],
        borderColor: this.CHART_COLORS[i],
        backgroundColor: this.CHART_BG[i],
        borderWidth: 2,
        tension: 0.4,
        fill: i === 0,
        yAxisID: `y${i}`,
      })),
    };
  }

  private initChart(): void {
    const metrics = PRODUCT_METRICS[this.currentProduct].slice(0, 4);
    const scales: any = {
      x: {
        display: true,
        grid: { color: 'rgba(203, 213, 225, 0.6)' },
        ticks: { color: '#64748b', font: { size: 10 }, maxTicksLimit: 6 },
      },
    };

    metrics.forEach((m, i) => {
      scales[`y${i}`] = {
        type: 'linear',
        display: i === 1,
        position: i === 1 ? 'right' : 'left',
        min: m.min,
        max: m.max,
        grid: { color: i === 1 ? 'rgba(203, 213, 225, 0.6)' : undefined },
        ticks: { color: this.CHART_COLORS[i], font: { size: 10 } },
      };
    });

    this.chart = new Chart(this.canvas, {
      type: 'line',
      data: this.chartData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 0 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: true, labels: { color: '#475569', font: { family: 'Inter', size: 11, weight: 600 } } },
          tooltip: { backgroundColor: '#ffffff', titleColor: '#1e293b', bodyColor: '#475569', borderColor: '#cbd5e1', borderWidth: 1 },
        },
        scales,
      },
    });
  }

  public update(telemetry: TelemetryPayload): void {
    const metrics = PRODUCT_METRICS[this.currentProduct].slice(0, 4);
    const timeLabel = new Date(telemetry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    if (this.chartData.labels.length >= this.maxPoints) {
      this.chartData.labels.shift();
      this.chartData.datasets.forEach((ds: any) => ds.data.shift());
    }

    this.chartData.labels.push(timeLabel);
    metrics.forEach((m, i) => {
      const val = (telemetry as any)[m.key];
      this.chartData.datasets[i].data.push(val !== undefined ? val : 0);
    });

    this.chart.update('none');
  }
}
