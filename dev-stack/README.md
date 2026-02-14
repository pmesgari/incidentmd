# Local Development Stack for Incident.md

This directory contains a Docker Compose setup to run a local development environment consisting of Prometheus, Alertmanager, Elasticsearch, and Kibana.

## Prerequisites

- Docker and Docker Compose must be installed on your system.

## Services

- **Prometheus**: `http://localhost:9090`
- **Alertmanager**: `http://localhost:9093`
- **Elasticsearch**: `http://localhost:9200`
- **Kibana**: `http://localhost:5601`
- **Node Exporter**: `http://localhost:9100/metrics`

## How to Use

1.  **Start the Stack**:
    Navigate to this directory (`dev-stack`) in your terminal and run:
    ```bash
    docker-compose up -d
    ```
    This will start all services in the background.

2.  **Check Services**:
    - Open Prometheus at `http://localhost:9090`. Go to the "Alerts" page to see the sample alerts firing.
    - Open Alertmanager at `http://localhost:9093` to see the alerts received from Prometheus.
    - Open Kibana at `http://localhost:5601` to interact with Elasticsearch.

3.  **Plugin Configuration**:
    Ensure the settings in your Obsidian `Incident.md` plugin match the local service URLs:
    - Alertmanager URL: `http://localhost:9093`
    - Prometheus URL: `http://localhost:9090`
    - Elasticsearch URL: `http://localhost:9200`

4.  **Stop the Stack**:
    To stop all services, run the following command from this directory:
    ```bash
    docker-compose down
    ```

## Sample Data

- **Prometheus** is configured with two sample alert rules in `prometheus/rules.yml`:
  - `HighCpuLoad`: This alert will fire if the CPU load on the Docker host is high.
  - `AlwaysFiringTestAlert`: This alert is configured to always be in a firing state for easy testing of the alert pipeline.

- **Elasticsearch** starts with no data. You can use the Kibana Dev Tools (`http://localhost:5601/app/dev_tools`) to index sample log data.
