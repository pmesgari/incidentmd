import { App, TFile } from 'obsidian';
import { fetchAlerts } from './api';
import * as yaml from 'js-yaml';

// A simplified version of the Alert interface for templating
export interface TemplatingAlert {
    labels: { [key: string]: string | undefined };
    annotations?: { [key: string]: string };
}

// Function to safely format a string for use in a filename
function sanitizeFilename(name: string): string {
    return name.replace(/[\\/\:"*?<>|]/g, '-');
}

/**
 * Creates a new incident note from a template.
 *
 * @param app The Obsidian App instance.
 * @param alert The alert object to use for populating the template.
 * @returns A promise that resolves to the newly created TFile.
 */
export async function createIncidentNote(app: App, alert: TemplatingAlert): Promise<TFile> {
    const templatePath = 'templates/incident.md';
    let templateContent = '';
    try {
        templateContent = await app.vault.adapter.read(templatePath);
    } catch (e) {
        console.error(`Failed to read template file at ${templatePath}. Please ensure it exists.`);
        // Create a default fallback content
        templateContent = '---\nstatus: firing\nseverity: {{alert.labels.severity}}\nservice: {{alert.labels.service}}\n---\n\n# Incident: {{alert.labels.alertname}}\n\n**Summary**: {{alert.annotations.summary}}\n\n**Description**: {{alert.annotations.description}}\n';
    }

    // A generic placeholder substitution engine
    const newContent = templateContent.replace(/{{(.*?)}}/g, (match, key) => {
        const parts = key.trim().split('.'); // e.g., 'alert.labels.severity'
        if (parts[0] !== 'alert') return match; // Only process 'alert' placeholders

        let current: any = alert;
        for (let i = 1; i < parts.length; i++) {
            current = current[parts[i]];
            if (current === undefined) return ''; // Return empty string for invalid paths
        }
        return String(current);
    });

    const sanitizedAlertName = sanitizeFilename(alert.labels.alertname || 'UntitledIncident');
    const newNotePath = `Incidents/INC-${sanitizedAlertName}.md`;

    // Ensure the 'Incidents' directory exists
    if (!await app.vault.adapter.exists('Incidents')) {
        await app.vault.createFolder('Incidents');
    }

    // Check if the file already exists
    const existingFile = app.vault.getAbstractFileByPath(newNotePath);
    if (existingFile instanceof TFile) {
        console.log(`File ${newNotePath} already exists. Opening it.`);
        await app.workspace.getLeaf().openFile(existingFile);
        return existingFile;
    }

    // Create the file and open it
    const newFile = await app.vault.create(newNotePath, newContent);
    await app.workspace.getLeaf().openFile(newFile);
    return newFile;
}

/**
 * Finds an incident note by alert labels and updates its status in the frontmatter.
 *
 * @param app The Obsidian App instance.
 * @param alert The alert that was silenced.
 * @param newStatus The new status to set (e.g., 'silenced').
 */
export async function updateIncidentNoteStatus(app: App, alert: TemplatingAlert, newStatus: string): Promise<void> {
    const sanitizedAlertName = sanitizeFilename(alert.labels.alertname || 'UntitledIncident');
    const notePath = `Incidents/INC-${sanitizedAlertName}.md`;

    const file = app.vault.getAbstractFileByPath(notePath);
    if (!(file instanceof TFile)) {
        console.log(`Incident note not found at ${notePath}. No status to update.`);
        return;
    }

    await app.vault.process(file, (content) => {
        // A simple regex to replace the status in the frontmatter.
        const frontmatterRegex = /(---\s*[\s\S]*?\s*---)/;
        const statusRegex = /status:\s*.*/;

        const match = content.match(frontmatterRegex);
        if (match && match[1]) {
            const frontmatter = match[1];
            if (statusRegex.test(frontmatter)) {
                const updatedFrontmatter = frontmatter.replace(statusRegex, `status: ${newStatus}`);
                return content.replace(frontmatter, updatedFrontmatter);
            }
        }
        // If no status field, we don't add it. We only update existing ones.
        return content;
    });

    console.log(`Updated status to '${newStatus}' in ${notePath}`);
}

/**
 * Syncs the status of an incident note with the latest from Alertmanager.
 *
 * @param app The Obsidian App instance.
 * @param file The incident note file to sync.
 * @param alertmanagerUrl The URL of the Alertmanager instance.
 */
export async function syncIncidentNote(app: App, file: TFile, alertmanagerUrl: string): Promise<void> {
    const fileContent = await app.vault.read(file);
    const frontmatterRegex = /---\s*([\s\S]*?)\s*---/;
    const match = fileContent.match(frontmatterRegex);

    if (!match || !match[1]) return; // Not a valid incident note

    try {
        const frontmatter = yaml.load(match[1]) as { [key: string]: any };
        const alertname = frontmatter.alertname || file.basename.replace(/^INC-/, '');
        const currentStatus = frontmatter.status;

        if (!alertname) return;

        // Fetch the alert from Alertmanager
        const alerts = await fetchAlerts(alertmanagerUrl, [`alertname="${alertname}"`]);
        const liveAlert = alerts.length > 0 ? alerts[0] : null;

        const newStatus = liveAlert ? liveAlert.status.state : 'resolved';

        if (currentStatus !== newStatus) {
            console.log(`Syncing status for ${file.basename}: ${currentStatus} -> ${newStatus}`);
            await updateIncidentNoteStatus(app, { labels: { alertname } }, newStatus);
        }

    } catch (e) {
        console.error(`Failed to sync incident note ${file.path}:`, e);
    }
}
