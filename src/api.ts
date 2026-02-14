import { requestUrl, RequestUrlParam } from 'obsidian';

/**
 * A wrapper around Obsidian's `requestUrl` to handle API calls.
 * It simplifies making authenticated requests and parsing JSON responses.
 * 
 * @param url The URL to request.
 * @param settings The plugin settings containing API credentials.
 * @param requestParams Additional parameters for the request.
 * @returns The JSON response from the API.
 * @throws An error if the request fails or the response is not valid JSON.
 */
export async function apiRequest(requestParams: RequestUrlParam, apiToken?: string): Promise<any> {
    if (apiToken) {
        requestParams.headers = {
            ...requestParams.headers,
            'Authorization': `Bearer ${apiToken}`,
        };
    }
    try {
        const response = await requestUrl(requestParams);
        if (response.status >= 400) {
            throw new Error(`API request failed with status ${response.status}: ${response.text}`);
        }
        return response.json;
    } catch (error) {
        console.error('API Request Error:', error);
        // Re-throw the error to be handled by the caller
        throw error;
    }
}

/**
 * Fetches active alerts from Alertmanager.
 * 
 * @param baseUrl The base URL of the Alertmanager instance.
 * @returns A promise that resolves to the list of active alerts.
 */
export async function fetchAllAlerts(baseUrl: string, apiToken?: string): Promise<any[]> {
    return fetchAlerts(baseUrl, undefined, apiToken);
}

/**
 * Fetches alerts from Alertmanager, with an optional filter.
 *
 * @param baseUrl The base URL of the Alertmanager instance.
 * @param filter An array of label matchers, e.g., ['alertname="MyAlert"', 'service="MyService"']
 * @returns A promise that resolves to the list of matching alerts.
 */
export async function fetchAlerts(baseUrl: string, filter?: string[], apiToken?: string): Promise<any[]> {
    const url = new URL(`${baseUrl}/api/v2/alerts`);
    if (filter && filter.length > 0) {
        // Alertmanager expects multiple 'filter' query params
        filter.forEach(f => url.searchParams.append('filter', f));
    }

    const urlString = url.toString();
    console.log(`Fetching alerts from ${urlString}`);
    return apiRequest({ url: urlString }, apiToken);
}

/**
 * Performs a range query against the Prometheus API.
 * 
 * @param baseUrl The base URL of the Prometheus instance.
 * @param query The PromQL query string.
 * @param start The start time for the query range.
 * @param end The end time for the query range.
 * @param step The query resolution step width.
 * @returns A promise that resolves to the Prometheus query result.
 */
export async function prometheusQueryRange(
    baseUrl: string,
    query: string,
    start: string,
    end: string,
    step: string,
    apiToken?: string
): Promise<any> {
    const url = new URL(`${baseUrl}/api/v1/query_range`);
    url.searchParams.append('query', query);
    url.searchParams.append('start', start);
    url.searchParams.append('end', end);
    url.searchParams.append('step', step);
    
    const urlString = url.toString();
    console.log(`Querying Prometheus: ${urlString}`);
    return apiRequest({ url: urlString }, apiToken);
}

// Helper function to parse duration strings like "1h", "2d", "30m"
function parseDuration(durationStr: string): number { // returns milliseconds
    const match = durationStr.match(/^(\d+)([hmd])$/);
    if (!match) return 0; // Invalid format

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
        case 'm':
            return value * 60 * 1000;
        case 'h':
            return value * 60 * 60 * 1000;
        case 'd':
            return value * 24 * 60 * 60 * 1000;
        default:
            return 0;
    }
}

// Interface for the silence payload sent to Alertmanager
interface SilencePayload {
    matchers: {
        name: string;
        value: string;
        isRegex: boolean;
    }[];
    startsAt: string;
    endsAt: string;
    createdBy: string;
    comment: string;
}

/**
 * Creates a new silence in Alertmanager.
 */
export async function silenceAlert(
    alertmanagerUrl: string,
    alertLabels: { [key: string]: string | undefined },
    duration: string, 
    comment: string,
    apiToken?: string
): Promise<any> {
    const now = new Date();
    const durationMs = parseDuration(duration);
    const endsAt = new Date(now.getTime() + durationMs);

    const matchers = Object.entries(alertLabels)
        .filter(([, value]: [string, string | undefined]) => value !== undefined)
        .map(([name, value]: [string, string | undefined]) => ({
            name,
            value: value as string,
            isRegex: false,
        }));

    const payload: SilencePayload = {
        matchers,
        startsAt: now.toISOString(),
        endsAt: endsAt.toISOString(),
        createdBy: 'incident-md-plugin',
        comment,
    };

    return apiRequest({
        url: `${alertmanagerUrl}/api/v2/silences`,
        method: 'POST',
        contentType: 'application/json',
        body: JSON.stringify(payload),
    }, apiToken);
}

// TODO: Add a function for Elasticsearch queries as described in DESIGN.md
