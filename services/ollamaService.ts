export interface OllamaModel {
  name: string;
  size: number;
  modified_at: string;
}

export const checkConnection = async (baseUrl: string): Promise<boolean> => {
    try {
        const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
        return res.ok;
    } catch (e) {
        return false;
    }
}

export const getModels = async (baseUrl: string): Promise<OllamaModel[]> => {
    try {
        const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
        if (!res.ok) return [];
        const data = await res.json();
        return data.models || [];
    } catch (e) {
        return [];
    }
}

export const chatWithOllama = async (
    baseUrl: string, 
    model: string, 
    messages: {role: string, content: string}[], 
    onChunk: (text: string) => void
) => {
    try {
        const response = await fetch(`${baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: model,
                messages: messages,
                stream: true
            })
        });
        
        if (!response.body) throw new Error('No connection to local AI node');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n').filter(Boolean);
            for (const line of lines) {
                try {
                    const json = JSON.parse(line);
                    if (json.message?.content) {
                        onChunk(json.message.content);
                    }
                    if (json.done) return;
                } catch (e) { }
            }
        }
    } catch (error: any) {
        onChunk(`[Local AI Error: ${error.message || 'Failed to fetch local node'}. Check OLLAMA_ORIGINS and mixed content settings.]`);
    }
}

export const pullModel = async (baseUrl: string, model: string, onProgress: (status: string, progress?: number) => void) => {
    try {
        const response = await fetch(`${baseUrl}/api/pull`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: model })
        });
        
        if (!response.body) throw new Error('Download failed');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        
        while(true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n').filter(Boolean);
            for (const line of lines) {
                 try {
                     const json = JSON.parse(line);
                     let p = undefined;
                     if (json.total && json.completed) {
                         p = Math.round((json.completed / json.total) * 100);
                     }
                     onProgress(json.status, p);
                 } catch (e) { }
            }
        }
    } catch (e) {
        onProgress('Error: Node unreachable.');
    }
}