// Shared TS Interfaces for B2B PLG AI & SEO SaaS

export interface ScanInput {
  url: string;
}

export interface MetricCard {
  id: string;
  title: string;
  score: number; // 0-100
  label: 'Poor' | 'Moderate' | 'Excellent';
  description: string;
}

export interface ActionableRecommendation {
  id: string;
  category: 'SEO' | 'LLM-Readability' | 'Performance';
  issue: string;
  fix: string;
  impact: 'High' | 'Medium' | 'Low';
}

export interface ScanReport {
  id: string;
  url: string;
  timestamp: string;
  overallScore: number; // 0-100 visibility score
  metrics: MetricCard[];
  recommendations: ActionableRecommendation[];
  meta: {
    title: string;
    description: string;
    ogImage: string;
    companyScale: 'Startup' | 'Mid-Market' | 'Enterprise';
    techStack: string[];
  };
}

export interface LeadCapture {
  email: string;
  wechat?: string;
  scanReportId: string;
  companyScale: 'Startup' | 'Mid-Market' | 'Enterprise';
  status: 'Pending' | 'Contacted';
}

export interface SubscriptionStatus {
  region: 'Overseas' | 'Domestic';
  tier: 'Free' | 'Growth' | 'Scale';
  active: boolean;
  expiresAt: string;
  subscriptionId?: string;
  customerId?: string;
  status?: 'active' | 'cancelled' | 'expired' | 'on_grace_period' | 'past_due';
  gracePeriodEnd?: string;
  role?: 'free_tier' | 'growth_tier' | 'scale_tier';
}
