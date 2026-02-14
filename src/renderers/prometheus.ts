import { debounce, MarkdownRenderChild } from 'obsidian';
import { Chart, registerables } from 'chart.js';
import 'chartjs-adapter-date-fns';
import { prometheusQueryRange } from '../api';
import * as yaml from 'js-yaml';
import IncidentMd from '../main';
import { format } from 'date-fns';

// Define the configuration options for a Prometheus block
interface PromConfig {
    query: string;
    start?: string;
    end?: string;
    step?: string;
    legend?: string;
}

// Define the structure of the plugin settings
interface IncidentMdSettings {
    prometheusUrl: string;
}

export class PrometheusBlock extends MarkdownRenderChild {
    private readonly plugin: IncidentMd;
    private config: PromConfig;
    private chart: Chart | null = null;

    constructor(containerEl: HTMLElement, plugin: IncidentMd) {
        super(containerEl);
        this.plugin = plugin;
        Chart.register(...registerables);
    }

    // Debounced function to fetch and render data
    private debouncedRender = debounce(this.fetchAndRender, 1000, true);

    async render(source: string) {
        this.containerEl.innerHTML = ''; // Clear previous content
        
        try {
            // Parse the YAML configuration from the code block
            this.config = yaml.load(source) as PromConfig;
            if (!this.config.query) {
                this.showError('"query" is a required field.');
                return;
            }
            // Trigger the debounced render function
            this.debouncedRender();
        } catch (e) {
            this.showError('Invalid YAML configuration.');
            console.error(e);
        }
    }

    async fetchAndRender() {
        this.showLoading();
        try {
            const now = new Date();
            
            // A simple way to handle relative times. A more robust solution might be needed.
            const start = this.resolveTime(this.config.start || '-1h', now).toISOString();
            const end = this.resolveTime(this.config.end || 'now', now).toISOString();
            const step = this.config.step || '15s';

            const activeEnv = this.plugin.getActiveEnvironment();
            if (!activeEnv) {
                this.showError('No active environment configured.');
                return;
            }

            const result = await prometheusQueryRange(activeEnv.prometheusUrl, this.config.query, start, end, step, activeEnv.apiToken);

            this.renderChart(result);
        } catch (error) {
            this.showError('Failed to fetch data from Prometheus. Check settings and network.');
            console.error(error);
        }
    }

    private renderChart(data: any) {
        this.containerEl.empty();

        if (data?.data?.resultType !== 'matrix') {
            this.showError('Unsupported result type. Only matrix is supported.');
            return;
        }

        const datasets = data.data.result.map((series: any, index: number) => {
            const legend = this.config.legend || JSON.stringify(series.metric);
            const label = legend.replace(/{{(.*?)}}/g, (match, p1) => series.metric[p1.trim()] || match);

            return {
                label: label,
                data: series.values.map(([time, value]: [number, string]) => ({
                    x: time * 1000, // Convert to milliseconds
                    y: parseFloat(value)
                })),
                borderColor: this.getColor(index),
                fill: false,
                tension: 0.1
            };
        });

        const canvas = this.containerEl.createEl('canvas');
        this.chart = new Chart(canvas, {
            type: 'line',
            data: { datasets },
            options: {
                scales: {
                    x: {
                        type: 'time',
                        time: {
                            tooltipFormat: 'yyyy-MM-dd HH:mm:ss'
                        },
                        ticks: {
                            autoSkip: true,
                            maxTicksLimit: 20
                        }
                    }
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            usePointStyle: true,
                            pointStyle: 'line',
                        }
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                    }
                }
            }
        });
    }

    private getColor(index: number): string {
        const colors = [
            '#3366cc', '#dc3912', '#ff9900', '#109618', '#990099', 
            '#0099c6', '#dd4477', '#66aa00', '#b82e2e', '#316395'
        ];
        return colors[index % colors.length];
    }
    
    private resolveTime(timeStr: string, baseTime: Date): Date {
        if (timeStr === 'now') {
            return baseTime;
        }
        // Basic parsing for formats like "-1h", "-5m".
        const match = timeStr.match(/^-(\d+)([hmsd])$/);
        if (match) {
            const value = parseInt(match[1], 10);
            const unit = match[2];
            const newTime = new Date(baseTime);
            if (unit === 'h') newTime.setHours(newTime.getHours() - value);
            else if (unit === 'm') newTime.setMinutes(newTime.getMinutes() - value);
            else if (unit === 's') newTime.setSeconds(newTime.getSeconds() - value);
            else if (unit === 'd') newTime.setDate(newTime.getDate() - value);
            return newTime;
        }
        // Fallback for ISO strings or other formats Date can parse
        return new Date(timeStr);
    }

    private showError(message: string) {
        this.containerEl.empty();
        this.containerEl.createEl('div', { text: `⚠️ ${message}`, cls: 'incident-md-error' });
    }


    private showLoading() {
        this.containerEl.empty();
        this.containerEl.setText('Loading graph...');
    }

    onunload() {
        this.debouncedRender.cancel();
        if (this.chart) {
            this.chart.destroy();
        }
    }
}
