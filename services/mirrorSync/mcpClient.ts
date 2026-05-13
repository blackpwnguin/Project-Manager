interface McpToolResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export class McpHttpClient {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey?: string
  ) {}

  async callTool<T = unknown>(tool: string, input: Record<string, unknown>): Promise<McpToolResponse<T>> {
    try {
      const response = await fetch(`${this.baseUrl}/tools/${encodeURIComponent(tool)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
        },
        body: JSON.stringify({ input }),
      });

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }

      const payload = (await response.json()) as T;
      return { success: true, data: payload };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown MCP transport error',
      };
    }
  }

  async searchDbMisconfigurations(dbType: string): Promise<Array<{ title: string; guidance: string; sourceUrl?: string }>> {
    const query = `Common misconfigurations for ${dbType} database`; 

    const result = await this.callTool<Array<{ title: string; summary: string; url?: string }>>(
      'nist.vulnerability.search',
      { query, maxResults: 5 }
    );

    if (!result.success || !result.data || result.data.length === 0) {
      return [
        {
          title: `${dbType} hardening baseline`,
          guidance: 'Enforce encryption at rest, disable public network access, rotate credentials, and enable audit logging.',
          sourceUrl: 'https://csrc.nist.gov/',
        },
      ];
    }

    return result.data.map((item) => ({
      title: item.title,
      guidance: item.summary,
      sourceUrl: item.url,
    }));
  }

  async searchMarketSignals(topic: string): Promise<Array<{ title: string; snippet: string; url?: string }>> {
    const result = await this.callTool<Array<{ title: string; snippet: string; url?: string }>>(
      'github.search',
      { query: `${topic} pricing open source alternatives 2026`, maxResults: 5 }
    );

    if (!result.success || !result.data || result.data.length === 0) {
      return [
        {
          title: `${topic} benchmark signal`,
          snippet: 'No live MCP result available. Use fallback analyst baseline and re-run with a connected MCP server.',
        },
      ];
    }

    return result.data;
  }
}
