import { prisma } from '@/db/prisma';
import { APP_NAME } from './constants';
import { z } from 'zod';

const token = z
  .string()
  .trim()
  .max(256)
  .regex(/^[a-zA-Z0-9_-]*$/, 'Enter only the verification code.');
export const seoSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().min(1).max(500),
  keywords: z.string().trim().max(1000),
  image: z
    .string()
    .trim()
    .max(2048)
    .refine(
      (value) =>
        !value ||
        /^\/(?![\/\\])/.test(value) ||
        (/^https?:\/\//i.test(value) && URL.canParse(value)),
      'Use an image URL or a path starting with /.',
    ),
  google: token,
  bing: token,
});
export type Settings = z.infer<typeof seoSchema>;

export const defaults: Settings = {
  title: 'Shop Watches, Jewelry & Accessories | ' + APP_NAME,
  description:
    "Discover stylish men's and women's watches, bracelets, necklaces and fashion accessories at " +
    APP_NAME +
    '.',
  keywords:
    "men's watches, women's watches, wristwatches, jewelry, bracelets, necklaces, fashion accessories",
  image: '/images/Explore.webp',
  google: '',
  bing: '',
};

export async function getSeoSettings(): Promise<Settings> {
  return (
    (await prisma.seoSettings.findUnique({ where: { id: 1 } })) ?? defaults
  );
}
