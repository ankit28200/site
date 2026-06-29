import { defineCollection, z } from 'astro:content';

const toolsCollection = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    h1: z.string(),
    category: z.string(),
    softwareApplication: z.object({
      name: z.string(),
      applicationCategory: z.string(),
      operatingSystem: z.string().default('All'),
      price: z.string().default('0.00'),
      priceCurrency: z.string().default('USD')
    }).optional()
  })
});

export const collections = {
  tools: toolsCollection
};
