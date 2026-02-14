# Incident.md

Incident.md is a local-first incident response platform built as an Obsidian plugin. It integrates directly with your observability stack, bringing alerts and metrics into your notes to streamline incident management and post-mortems. The core value is keeping your incident response workflow, context, and documentation all in one place: your Obsidian vault.

![alt text](image.png)

## Key Features & Use Cases

- **View Active Alerts**: See a live list of active alerts from Alertmanager directly in the Obsidian sidebar.
- **One-Click Incident Creation**: Create a new incident note from an alert with a single click. The note is automatically populated with key alert details.
- **Live Prometheus Graphs**: Embed and render live-updating Prometheus graphs within your markdown notes using `promql` code blocks.
- **Alert Management**: Silence alerts directly from the Obsidian UI for a specified duration.
- **Multi-Environment Support**: Easily switch between different environments (e.g., staging, production) using a central YAML configuration file.

## Getting Started

### Installation & Setup

1.  **Clone the Repository**: Place this plugin's folder inside your vault's `.obsidian/plugins/` directory.
2.  **Install Dependencies**: Open a terminal in the plugin's directory and run `npm install`.
3.  **Build the Plugin**: Run `npm run build` to compile the TypeScript and React code into `main.js`.
4.  **Enable the Plugin**: In Obsidian, go to `Settings` > `Community plugins`, find "Incident.md" in the list of installed plugins, and toggle it on.

### Testing with the Local Dev Stack

The `dev-stack` directory contains a complete, Docker-based development environment that includes Prometheus and Alertmanager. This is the easiest way to test the plugin's functionality.

1.  **Navigate to the `dev-stack` directory** and start the services:
    ```bash
    cd .obsidian/plugins/incidentmd/dev-stack
    docker compose up -d
    ```
    This will start Prometheus on `http://localhost:9090` and Alertmanager on `http://localhost:9093`. The stack is pre-configured with an alert (`AlwaysFiringTestAlert`) that is always active, so you should see it in the plugin's sidebar immediately.

2.  **Create a Test Alert (Optional)**:
    You can send a new, custom alert to the local Alertmanager using the following `curl` command. This is useful for testing how the plugin handles different types of alerts.

    ```bash
    curl -X POST http://localhost:9093/api/v1/alerts \
    -H "Content-Type: application/json" \
    -d '[
      {
        "labels": {
          "alertname": "HighMemoryUsage",
          "service": "node",
          "severity": "warning"
        },
        "annotations": {
          "summary": "Host is running low on memory",
          "description": "The host machine has less than 10% of its memory available."
        }
      }
    ]'
    ```

3.  **Stop the services**:
    When you are finished, you can stop the stack by running:
    ```bash
    docker compose down
    ```

### Configuration

Create a file named `incident-config.yaml` in the root directory of your Obsidian vault. This file stores the connection details for your monitoring environments.

**Example `incident-config.yaml`:**

```yaml
active_environment: development

environments:
  development:
    alertmanagerUrl: http://localhost:9093
    prometheusUrl: http://localhost:9090
    # apiToken: "your-optional-bearer-token"

  staging:
    alertmanagerUrl: http://staging.alertmanager.example.com
    prometheusUrl: http://staging.prometheus.example.com
```

## Architecture

The plugin is composed of several key components that work together:

- **`main.ts`**: The main entry point for the plugin. It initializes the Alert Sidebar view, registers the `promql` code block processor, and loads the initial settings.
- **`src/views/view.tsx`**: A React component that renders the Alert Sidebar. It is responsible for fetching and displaying alerts from Alertmanager and handling user interactions like creating incidents or silencing alerts.
- **`src/api.ts`**: A module that handles all communication with external APIs (Prometheus and Alertmanager). It contains functions for fetching alerts, querying metrics, and posting silence requests.
- **`src/TemplateEngine.ts`**: Manages the creation and updating of incident markdown files. It uses a templating system to populate new notes with alert metadata in the frontmatter.
- **`src/config.ts`**: Responsible for loading, parsing, and managing the `incident-config.yaml` file. It provides the rest of the plugin with the configuration for the currently active environment.
