import { createServerClient } from "@/lib/supabase/server";
import Link from "next/link";

interface CmsNavItem {
  label: string;
  href: string;
  open_in_new_tab: boolean;
  children?: { label: string; href: string }[];
}

async function getCmsNavItems(): Promise<CmsNavItem[]> {
  try {
    const supabase = await createServerClient();

    const [pagesResult, navItemsResult] = await Promise.all([
      supabase
        .from("page_contents" as any)
        .select("id, slug, title, nav_label, nav_position, parent_id, show_in_nav")
        .eq("show_in_nav", true)
        .order("nav_position", { ascending: true, nullsFirst: false }),
      supabase
        .from("nav_items" as any)
        .select("label, href, position, open_in_new_tab")
        .eq("is_active", true)
        .order("position", { ascending: true }),
    ]);

    const pages = (pagesResult.data as Array<{
      id: string; slug: string; title: string; nav_label: string | null;
      nav_position: number | null; parent_id: string | null; show_in_nav: boolean;
    }>) ?? [];
    const customLinks = (navItemsResult.data as Array<{
      label: string; href: string; position: number; open_in_new_tab: boolean;
    }>) ?? [];

    // Build page nav entries — top-level only, with children
    const parentPages = pages.filter((p) => p.parent_id === null);
    const childPages = pages.filter((p) => p.parent_id !== null);

    const pageNavItems: CmsNavItem[] = parentPages.map((p) => ({
      label: p.nav_label ?? p.title,
      href: `/${p.slug}`,
      open_in_new_tab: false,
      children: childPages
        .filter((c) => c.parent_id === p.id)
        .map((c) => ({ label: c.nav_label ?? c.title, href: `/${c.slug}` })),
    }));

    // Merge with custom links (custom links don't have a position relative to pages,
    // so append them after page links, sorted by their own position)
    const customNavItems: CmsNavItem[] = customLinks.map((n) => ({
      label: n.label,
      href: n.href,
      open_in_new_tab: n.open_in_new_tab,
    }));

    // Keep CMS navigation from restoring hardcoded or intentionally hidden links.
    const excludedHrefs = [
      "/about",
      "/products",
      "/blog",
      "/contact",
      "/services",
      "/",
      "/cabinet-designer",
    ];
    const filtered = [...pageNavItems, ...customNavItems].filter((item) => {
      const href = item.href.toLowerCase().trim();
      const normalizedHref = (href.startsWith("/") ? href : `/${href}`)
        .split(/[?#]/, 1)[0]
        .replace(/\/+$/, "") || "/";
      return !excludedHrefs.includes(normalizedHref);
    });

    return filtered;
  } catch {
    return [];
  }
}

export async function CmsNavigation() {
  const items = await getCmsNavItems();

  if (items.length === 0) return null;

  return (
    <nav>
      <ul className="flex items-center gap-1">
        {items.map((item) => (
          <li key={item.href} className="relative group">
            <Link
              href={item.href}
              target={item.open_in_new_tab ? "_blank" : undefined}
              rel={item.open_in_new_tab ? "noopener noreferrer" : undefined}
              className="relative flex min-h-[44px] items-center rounded-lg px-3.5 py-2 text-[13.5px] font-medium text-neutral-600 transition-colors hover:text-neutral-900"
            >
              {item.label}
              <span className="absolute bottom-1 left-3.5 right-3.5 h-0.5 origin-left scale-x-0 rounded-full bg-[#1F2937] transition-transform group-hover:scale-x-100" />
            </Link>

            {/* Dropdown for child pages */}
            {item.children && item.children.length > 0 && (
              <ul className="shadow-panel absolute left-0 top-full z-50 hidden min-w-[200px] rounded-xl border border-neutral-200 bg-white py-1.5 group-hover:block">
                {item.children.map((child) => (
                  <li key={child.href}>
                    <Link
                      href={child.href}
                      className="block px-4 py-2 text-sm text-neutral-600 transition-colors hover:bg-[var(--surface-subtle)] hover:text-neutral-900"
                    >
                      {child.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
