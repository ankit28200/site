import { checkUserApiLimits, logApiUsage } from './api-usage';

export interface AgentConfig {
  name: string;
  description: string;
  knowledgeBaseUrl: string;
  platforms: ('chatgpt' | 'perplexity' | 'gemini' | 'doubao' | 'wenxin')[];
  customCname?: string;
}

export interface PlatformResult {
  platform: string;
  status: 'active' | 'locked' | 'failed';
  deploymentId?: string;
  publicUrl?: string;
  error?: string;
}

export interface DistributionResult {
  success: boolean;
  error?: string;
  activeCount?: number;
  distributions?: PlatformResult[];
}

export async function distributeAgent(
  config: AgentConfig,
  userRole: string = 'free_tier',
  userEmail: string = ''
): Promise<DistributionResult> {
  // 1. Quota limit checks using checkUserApiLimits
  const limitCheck = await checkUserApiLimits(userEmail, 'deployment');
  if (!limitCheck.allowed) {
    return {
      success: false,
      error: limitCheck.error || 'Account tier deployment limits exceeded.'
    };
  }

  // 2. Plan constraints gates validations
  if (userRole === 'growth_tier') {
    const hasDomestic = config.platforms.some(p => p === 'doubao' || p === 'wenxin');
    if (hasDomestic) {
      return {
        success: false,
        error: 'Domestic AI channels (Doubao, Wenxin) require a Scale Agency subscription tier.'
      };
    }

    if (config.platforms.length > 3) {
      return {
        success: false,
        error: 'Growth Partner subscription plan is capped at a maximum of 3 active distribution channels.'
      };
    }

    if (distributeAgent.configCnameCheck(config.customCname)) {
      return {
        success: false,
        error: 'Custom CNAME domain mapping (scanner.yourdomain.com) is a Scale Agency exclusive feature.'
      };
    }
  }

  // Dynamic imports isolate runtime modules
  const { deployToChatGPT } = await import('./platforms/chatgpt');
  const { deployToPerplexity } = await import('./platforms/perplexity');
  const { deployToGemini } = await import('./platforms/gemini');
  const { deployToDoubao } = await import('./platforms/doubao');
  const { deployToWenxin } = await import('./platforms/wenxin');

  const distributions: PlatformResult[] = [];

  for (const platform of config.platforms) {
    try {
      let depResult;

      if (platform === 'chatgpt') {
        depResult = await deployToChatGPT(config.name, config.description, config.knowledgeBaseUrl, userEmail);
      } else if (platform === 'perplexity') {
        const domain = config.knowledgeBaseUrl.replace(/https?:\/\//i, '').replace('www.', '').toLowerCase();
        depResult = await deployToPerplexity(config.name, domain);
      } else if (platform === 'gemini') {
        depResult = await deployToGemini(config.name, config.knowledgeBaseUrl);
      } else if (platform === 'doubao') {
        if (userRole !== 'scale_tier') {
          distributions.push({ platform, status: 'locked', error: 'Scale tier required' });
          continue;
        }
        depResult = await deployToDoubao(config.name);
      } else if (platform === 'wenxin') {
        if (userRole !== 'scale_tier') {
          distributions.push({ platform, status: 'locked', error: 'Scale tier required' });
          continue;
        }
        depResult = await deployToWenxin(config.name);
      }

      if (depResult) {
        if (depResult.success) {
          distributions.push({
            platform,
            status: 'active',
            deploymentId: depResult.deploymentId,
            publicUrl: depResult.publicUrl
          });
          await logApiUsage(userEmail, platform, 1, 0, 'success');
        } else {
          distributions.push({
            platform,
            status: 'failed',
            error: depResult.error
          });
          await logApiUsage(userEmail, platform, 1, 0, 'failed', depResult.error);
        }
      }
    } catch (err: any) {
      distributions.push({
        platform,
        status: 'failed',
        error: err.message || 'Platform engine failure'
      });
      await logApiUsage(userEmail, platform, 1, 0, 'failed', err.message || 'Exception');
    }
  }

  return {
    success: true,
    activeCount: distributions.filter(d => d.status === 'active').length,
    distributions
  };
}

// Inline CNAME mapping validations
distributeAgent.configCnameCheck = function(cname?: string): boolean {
  if (!cname) return false;
  const clean = cname.trim().toLowerCase();
  return clean.length > 0 && clean !== 'default.sitegpt.ai';
};
