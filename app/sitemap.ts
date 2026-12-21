import type { MetadataRoute } from "next";
import { getCategories, getProductSitemapEntries } from "@/app/actions/products";

const BASE_URL = "https://apexmodularconstruction.com";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [productsResult, categoriesResult] = await Promise.all([
    getProductSitemapEntries(),
    getCategories(),
  ]);

  if (productsResult.error || !productsResult.data) {
    throw new Error(`Unable to generate product sitemap: ${productsResult.error ?? "no product data"}`);
  }
  if (categoriesResult.error || !categoriesResult.data) {
    throw new Error(`Unable to generate category sitemap: ${categoriesResult.error ?? "no category data"}`);
  }

  const categoriesById = new Map(categoriesResult.data.map((category) => [category.id, category]));
  const categoryLastModified = new Map<string, Date>();

  for (const product of productsResult.data) {
    const lastModified = new Date(product.updated_at || product.created_at);
    let category = categoriesById.get(product.category_id);

    while (category) {
      const existing = categoryLastModified.get(category.id);
      if (!existing || lastModified > existing) {
        categoryLastModified.set(category.id, lastModified);
      }
      category = category.parent_id ? categoriesById.get(category.parent_id) : undefined;
    }
  }

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/`,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/services`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/services/construction-solutions`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/services/csa-certification`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/contact`,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/privacy`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/about`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/blog`,
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/video-centre`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/hire-installers`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  const categoryPages: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/products?category=all-materials`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...Array.from(categoryLastModified, ([categoryId, lastModified]) => {
      const category = categoriesById.get(categoryId);
      return category && !["pre-fabricated", "prefabricated"].includes(category.slug)
        ? {
            url: `${BASE_URL}/products?category=${encodeURIComponent(category.slug)}`,
            lastModified,
            changeFrequency: "weekly" as const,
            priority: 0.7,
          }
        : null;
    }).filter((entry): entry is NonNullable<typeof entry> => entry !== null),
  ];

  const productPages: MetadataRoute.Sitemap = productsResult.data.map((product) => ({
    url: `${BASE_URL}/products/${encodeURIComponent(product.slug)}`,
    lastModified: new Date(product.updated_at || product.created_at),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticPages, ...categoryPages, { url: `${BASE_URL}/products`, priority: 0.9 }, ...productPages];
}
