import { App, ItemView, WorkspaceLeaf } from 'obsidian';
import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import AlertSidebar from './view';
import IncidentMd from '../main';

export const ALERTS_VIEW_TYPE = 'incident-md-alerts-view';

export class AlertsView extends ItemView {
    private root: Root;
    readonly app: App;
    private readonly plugin: IncidentMd;

    constructor(leaf: WorkspaceLeaf, app: App, plugin: IncidentMd) {
        super(leaf);
        this.app = app;
        this.plugin = plugin;
    }

    getViewType(): string {
        return ALERTS_VIEW_TYPE;
    }

    getDisplayText(): string {
        return 'Incident Alerts';
    }

    getIcon(): string {
        return 'siren'; // Using a built-in Obsidian icon
    }

    async onOpen() {
        this.root = createRoot(this.containerEl.children[1]);
        this.root.render(
            React.createElement(
                React.StrictMode,
                null,
                React.createElement(AlertSidebar, { app: this.app, plugin: this.plugin })
            )
        );
    }

    async onClose() {
        this.root.unmount();
    }
}
