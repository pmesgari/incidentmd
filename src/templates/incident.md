---
status: firing
severity: {{alert.labels.severity}}
service: {{alert.labels.service}}
---

# Incident: {{alert.labels.alertname}}

**Summary**: {{alert.annotations.summary}}

**Description**: {{alert.annotations.description}}

## Investigation

### Prometheus Graph

```prometheus
query: rate(http_request_duration_seconds_sum{job="{{alert.labels.service}}"}[5m])
legend: "{{instance}}"
```

### Logs


