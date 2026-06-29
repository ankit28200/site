export const translations = {
  en: {
    navHome: "Home",
    navScanner: "Scanner",
    navPartners: "Partners",
    ctaScanner: "Check My AI Visibility Score",
    ctaTrial: "Start 14-Day Free Trial",
    metaTitle: "SiteGPT | AI Agent Distribution & GEO Optimization SaaS",
    metaDesc: "Optimize your brand citation density across ChatGPT Search, Gemini, Claude, and Perplexity. Run instant GEO audits and capture qualified USD inbound leads."
  },

};

export function useTranslations(_locale?: string | undefined) {
  return translations.en;
}
