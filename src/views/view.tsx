import React, { useEffect, useState } from 'react';
import { App } from 'obsidian';
import { fetchAllAlerts, silenceAlert } from '../api';
import { createIncidentNote, updateIncidentNoteStatus } from '../TemplateEngine';
import SilenceModal from './SilenceModal';
import IncidentMd from '../main';

const getPriorityClass = (severity?: string): string => {
    switch (severity?.toLowerCase()) {
        case 'critical':
            return 'p1';
        case 'warning':
            return 'p2';
        case 'info':
            return 'p3';
        default:
            return 'p4';
    }
};

// Define the structure of an alert based on Alertmanager's API
interface Alert {
    labels: {
        alertname: string;
        service?: string;
        severity?: string;
        [key: string]: string | undefined;
    };
    annotations: {
        summary: string;
        description: string;
    };
    status: {
        state: 'active' | 'suppressed' | 'unprocessed';
    };
    activeAt: string;
}

interface AlertSidebarProps {
    app: App;
    plugin: IncidentMd;
}

const AlertSidebar: React.FC<AlertSidebarProps> = ({ app, plugin }) => {
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);
    const [settingsVersion, setSettingsVersion] = useState(0);

    useEffect(() => {
        const loadAlerts = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const activeEnv = plugin.getActiveEnvironment();
                if (!activeEnv || !activeEnv.alertmanagerUrl) {
                    setError("Alertmanager URL is not configured for the active environment.");
                    setAlerts([]);
                    return; // Exit early
                }

                const data = await fetchAllAlerts(activeEnv.alertmanagerUrl, activeEnv.apiToken);
                setAlerts(data.filter((alert: Alert) => alert.status.state === 'active'));
            } catch (err) {
                setError('Failed to fetch alerts. Check settings and network.');
                setAlerts([]); // Clear alerts on error
                console.error(err);
            } finally {
                // This block is guaranteed to run, fixing the bug.
                setIsLoading(false);
            }
        };

        loadAlerts();

        const onSettingsUpdated = () => setSettingsVersion(v => v + 1);
        plugin.events.on('settings-updated', onSettingsUpdated);

        const intervalId = setInterval(loadAlerts, 30000);

        return () => {
            clearInterval(intervalId);
            plugin.events.off('settings-updated', onSettingsUpdated);
        };
    }, [plugin, settingsVersion]);

    const handleAlertClick = (alert: Alert) => {
        console.log('Creating incident note for:', alert.labels.alertname);
        createIncidentNote(app, alert).catch(console.error);
    };

    const handleSilenceClick = (alert: Alert) => {
        setSelectedAlert(alert);
        setIsModalOpen(true);
    };

    const handleSilenceSubmit = async (duration: string, comment: string) => {
        if (!selectedAlert) return;

        const activeEnv = plugin.getActiveEnvironment();
        if (!activeEnv) {
            setError('No active environment configured.');
            return;
        }

        try {
            await silenceAlert(activeEnv.alertmanagerUrl, selectedAlert.labels, duration, comment, activeEnv.apiToken);
            setIsModalOpen(false);
            setSelectedAlert(null);
            setAlerts(currentAlerts => currentAlerts.filter(a => a !== selectedAlert));
            await updateIncidentNoteStatus(app, selectedAlert, 'suppressed');
        } catch (err) {
            console.error('Failed to silence alert:', err);
            setError('Failed to silence alert. Check console for details.');
        }
    };

    return (
        <div className="incident-md-sidebar">
            {isModalOpen && (
                <SilenceModal 
                    onClose={() => setIsModalOpen(false)} 
                    onSubmit={handleSilenceSubmit} 
                />
            )}
            <h4>Active Alerts</h4>
            {isLoading && <p>Loading alerts...</p>}
            {error && <div className="incident-md-error">{error}</div>}
            {!isLoading && !error && alerts.length === 0 && <p>No active alerts.</p>}
            <div className="incident-md-alert-list">
                {alerts.map((alert, index) => (
                    <div key={index} className="incident-md-alert-item" onClick={() => handleAlertClick(alert)}>
                        <div className="incident-md-alert-main">
                            <span className={`incident-md-priority-icon ${getPriorityClass(alert.labels.severity)}`}>
                                {getPriorityClass(alert.labels.severity).toUpperCase()}
                            </span>
                            <div className="incident-md-alert-name">{alert.labels.alertname}</div>
                        </div>
                        <div className="incident-md-alert-actions">
                            <button 
                                className="incident-md-silence-button"
                                onClick={(e) => { 
                                    e.stopPropagation(); // Prevent triggering the note creation
                                    handleSilenceClick(alert);
                                }}
                            >
                                Silence
                            </button>
                            <div className="incident-md-alert-severity">{alert.labels.severity?.toUpperCase()}</div>
                        </div>
                        <div><small>Service: {alert.labels.service || 'N/A'}</small></div>
                        <div>{alert.annotations.summary}</div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default AlertSidebar;
