import { Metadata } from "next";
import { ProductCatalog } from "./ProductCatalog";
import { getProducts, getCategories } from "@/app/actions/products";
import type { ProductWithRelations, CategoryData } from "@/types";
import { getPlainSeoText, SITE_ORIGIN, truncateSeoText } from "@/lib/seo/products";

export const dynamic = 'force-dynamic';
export const revalidate = 60;

type ProductsSearchParams = {
  category?: string | string[];
};

function getCategoryParam(searchParams: ProductsSearchParams) {
  const category = searchParams.category;
  return Array.isArray(category) ? category[0] : category;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ProductsSearchParams>;
}): Promise<Metadata> {
  const categorySlug = getCategoryParam(await searchParams);
  const { data: categories } = await getCategories();
  const category = categories?.find((item) => item.slug === categorySlug);
  const isPrefabAlias = categorySlug === "pre-fabricated" || categorySlug === "prefabricated";

  let title = "Prefabricated Modular Buildings";
  let description = "Browse prefabricated modular buildings and homes. Compare layouts, floor areas, specifications, pricing, and quote options.";
  let image: string | undefined;
  let shouldIndex = true;

  if (categorySlug === "all-materials") {
    title = "Construction Materials";
    description = "Browse construction materials for building projects, including structural systems, doors, windows, and finishes.";
  } else if (categorySlug && ["pre-fabricated", "prefabricated"].includes(categorySlug)) {
    title = "Prefabricated Modular Buildings";
  } else if (category) {
    title = `${category.name} Products`;
    description = truncateSeoText(
      getPlainSeoText(category.description ?? "") ||
        `Browse ${category.name.toLowerCase()} products and compare specifications, pricing, and order options.`
    );
    image = category.image_url ?? undefined;
  } else if (categorySlug) {
    shouldIndex = false;
  }

  const canonicalUrl =
    isPrefabAlias || (categorySlug && !category)
      ? `${SITE_ORIGIN}/products`
      : categorySlug
        ? `${SITE_ORIGIN}/products?category=${encodeURIComponent(categorySlug)}`
        : `${SITE_ORIGIN}/products`;
  const socialTitle = `${title} | Apex Modular Construction`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    robots: shouldIndex ? undefined : { index: false, follow: true },
    openGraph: {
      type: "website",
      title: socialTitle,
      description,
      url: canonicalUrl,
      ...(image ? { images: [image] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

// Transform database product to application type
function transformProduct(dbProduct: NonNullable<Awaited<ReturnType<typeof getProducts>>["data"]>[number]): ProductWithRelations {
  return {
    id: dbProduct.id,
    name: dbProduct.name,
    slug: dbProduct.slug,
    description: dbProduct.description,
    price: dbProduct.price,
    priceType: (dbProduct as any).price_type || 'unit',
    compareAtPrice: dbProduct.compare_at_price,
    stockQuantity: dbProduct.stock_quantity,
    categoryId: dbProduct.category_id,
    sellerId: dbProduct.seller_id,
    status: dbProduct.status,
    configurator_type: (dbProduct as any).configurator_type || 'none',
    specifications: dbProduct.specifications as Record<string, string>,
    createdAt: dbProduct.created_at,
    updatedAt: dbProduct.updated_at,
    images: dbProduct.product_images.map((img) => ({
      id: img.id,
      productId: img.product_id,
      url: img.url,
      altText: img.alt_text,
      position: img.position,
      variantCode: (img as any).variant_code ?? null,
      variantPrice: (img as any).variant_price ?? null,
      isMaster: (img as any).is_master ?? false,
    })),
    category: dbProduct.categories ? {
      id: dbProduct.categories.id,
      name: dbProduct.categories.name,
      slug: dbProduct.categories.slug,
      description: dbProduct.categories.description,
      imageUrl: dbProduct.categories.image_url,
      parent_id: dbProduct.categories.parent_id,
    } : { id: "", name: "Uncategorized", slug: "uncategorized", description: null, imageUrl: null, parent_id: null },
    seller: dbProduct.sellers ? {
      id: dbProduct.sellers.id,
      businessName: dbProduct.sellers.business_name,
      businessEmail: dbProduct.sellers.business_email,
      logoUrl: dbProduct.sellers.logo_url,
      status: dbProduct.sellers.status,
    } : { id: "", businessName: "Unknown Seller", businessEmail: "", logoUrl: null, status: "active" as const },
    requireOrderRequest: (dbProduct as any).require_order_request ?? false,
    showStock: (dbProduct as any).show_stock ?? true,
    youtubeUrl: (dbProduct as any).youtube_url ?? null,
    hasCustomization: (dbProduct as any).has_customization ?? false,
    documents: [],
  };
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<ProductsSearchParams>;
}) {
  const params = await searchParams;
  const categoryParam = getCategoryParam(params) || null;

  // Try to fetch from Supabase
  const [productsResult, categoriesResult] = await Promise.all([
    getProducts({ limit: 100 }),
    getCategories(),
  ]);

  // Transform database results
  const dbProducts = productsResult.data?.map(transformProduct) ?? [];
  const products: ProductWithRelations[] = dbProducts;

  const dbCategories = categoriesResult.data?.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    imageUrl: cat.image_url,
    parent_id: cat.parent_id,
  })) ?? [];
  const categories: CategoryData[] = dbCategories;

  return (
    <ProductCatalog
      key={categoryParam ?? "default"}
      initialProducts={products}
      categories={categories}
      categoryParam={categoryParam}
    />
  );
}
