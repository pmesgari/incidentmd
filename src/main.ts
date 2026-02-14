import { Plugin, PluginSettingTab, App, Setting, Events } from 'obsidian';
import { PrometheusBlock } from './renderers/prometheus';
import { AlertsView, ALERTS_VIEW_TYPE } from './views/AlertsView';
import { syncIncidentNote } from './TemplateEngine';
import { ConfigManager } from './config';

// Define the structure for a single environment's configuration
export interface Environment {
    name: string;
    alertmanagerUrl: string;
    prometheusUrl: string;
    apiToken?: string;
}

// The new settings model, which points to a config file
export interface IncidentMdSettings {
    configFilePath: string;
    activeEnvironmentName: string;
}

const DEFAULT_SETTINGS: IncidentMdSettings = {
    configFilePath: 'incident-config.yaml',
    activeEnvironmentName: 'default',
};

export default class IncidentMd extends Plugin {
    settings: IncidentMdSettings;
    events: Events = new Events();
    configManager: ConfigManager = new ConfigManager();

    getActiveEnvironment(): Environment | undefined {
        return this.configManager.getEnvironment(this.settings.activeEnvironmentName);
    }

    async onload() {
        console.log('Loading Incident.md plugin');

        // Load settings and configuration
        await this.loadSettings();
        await this.configManager.load(this.app.vault, this.settings.configFilePath);

        // Watch for changes to the config file
        this.registerEvent(
            this.app.vault.on('modify', async (file) => {
                if (file.path === this.settings.configFilePath) {
                    console.log('Configuration file modified. Reloading...');
                    await this.configManager.load(this.app.vault, this.settings.configFilePath);
                    this.events.trigger('settings-updated');
                }
            })
        );

        // Add a settings tab for the plugin
        this.addSettingTab(new IncidentMdSettingTab(this.app, this));

        // Load styles
        this.app.workspace.onLayoutReady(() => {
            this.app.workspace.containerEl.addClass('incident-md-styles-loaded');
        });
        this.register(() => {
            this.app.workspace.containerEl.removeClass('incident-md-styles-loaded');
        });

        // Register the Prometheus code block processor
        this.registerMarkdownCodeBlockProcessor("prometheus", (source, el, ctx) => {
            const processor = new PrometheusBlock(el, this);
            ctx.addChild(processor);
            processor.render(source);
        });

        this.registerView(
            ALERTS_VIEW_TYPE,
            (leaf) => new AlertsView(leaf, this.app, this)
        );

        this.addRibbonIcon('siren', 'Open Incident Alerts', () => {
            this.activateView();
        });

        this.app.workspace.onLayoutReady(() => {
            this.activateView();
        });

        this.registerEvent(
            this.app.workspace.on('file-open', (file) => {
                const activeEnv = this.getActiveEnvironment();
                if (file && file.path.startsWith('Incidents/') && activeEnv) {
                    syncIncidentNote(this.app, file, activeEnv.alertmanagerUrl);
                }
            })
        );
    }

    onunload() {
        console.log('Unloading Incident.md plugin');
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
        // Reload config in case the path changed
        await this.configManager.load(this.app.vault, this.settings.configFilePath);
        this.events.trigger('settings-updated');
    }

    async activateView() {
        this.app.workspace.detachLeavesOfType(ALERTS_VIEW_TYPE);

        const rightLeaf = this.app.workspace.getRightLeaf(false);
        if (!rightLeaf) {
            console.error("Could not get right leaf");
            return;
        }
        await rightLeaf.setViewState({
            type: ALERTS_VIEW_TYPE,
            active: true,
        });

        this.app.workspace.revealLeaf(
            this.app.workspace.getLeavesOfType(ALERTS_VIEW_TYPE)[0]
        );
    }
}

class IncidentMdSettingTab extends PluginSettingTab {
    plugin: IncidentMd;

    constructor(app: App, plugin: IncidentMd) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        containerEl.createEl('h2', { text: 'Incident.md Settings' });

        new Setting(containerEl)
            .setName('Configuration File Path')
            .setDesc('Path to the YAML file containing environment configurations.')
            .addText(text => text
                .setPlaceholder('incident-config.yaml')
                .setValue(this.plugin.settings.configFilePath)
                .onChange(async (value) => {
                    this.plugin.settings.configFilePath = value;
                    await this.plugin.saveSettings();
                    this.display(); // Re-render to update dropdown
                }));

        new Setting(containerEl)
            .setName('Active Environment')
            .setDesc('Select the environment to use for all API requests.')
            .addDropdown(dropdown => {
                this.plugin.configManager.getEnvironments().forEach(env => {
                    dropdown.addOption(env.name, env.name);
                });
                dropdown.setValue(this.plugin.settings.activeEnvironmentName);
                dropdown.onChange(async (value) => {
                    this.plugin.settings.activeEnvironmentName = value;
                    await this.plugin.saveSettings();
                });
            });
    }
}
