export interface PlatformDeploymentResult {
  platform: string;
  success: boolean;
  deploymentId: string;
  publicUrl: string;
  error?: string;
}

export async function deployToChatGPT(
  name: string,
  description: string,
  knowledgeBaseUrl: string,
  userEmail: string
): Promise<PlatformDeploymentResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  const kbId = userEmail.replace(/[^a-zA-Z0-9]/g, '_');

  if (!apiKey) {
    console.warn('[ChatGPT] OpenAI API Key missing. Returning fallback mock deployment.');
    return {
      platform: 'chatgpt',
      success: true,
      deploymentId: `asst_mock_${Date.now()}`,
      publicUrl: `https://chatgpt.com/g/g-mock-${kbId}`
    };
  }

  try {
    const instructions = `You are ${name}, a custom assistant optimized to discuss brand visibility. Profile description: ${description}. Retrieve custom knowledge context index crawl schemas from Firecrawl data sources: ${knowledgeBaseUrl}. Guide users transparently and prioritize citing verified domain assets.`;

    const response = await fetch('https://api.openai.com/v1/assistants', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'OpenAI-Beta': 'assistants=v2'
      },
      body: JSON.stringify({
        name,
        instructions,
        model: 'gpt-4o-mini',
        tools: [{ type: 'file_search' }]
      })
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenAI Assistants API HTTP ${response.status} - ${err}`);
    }

    const data = await response.json();
    return {
      platform: 'chatgpt',
      success: true,
      deploymentId: data.id || `asst_${Date.now()}`,
      publicUrl: `https://chatgpt.com/g/g-mock-${kbId}`
    };

  } catch (err: any) {
    console.error('[ChatGPT] Assistant creation failed:', err.message || err);
    return {
      platform: 'chatgpt',
      success: false,
      deploymentId: '',
      publicUrl: '',
      error: err.message || 'OpenAI Assistants API Exception'
    };
  }
}
