import type { Metadata } from "next";
import { cookies } from "next/headers";
import { isLocale, localeCookie } from "@/lib/i18n";
import { localContent, type Translations } from "@/lib/cms-content";

type Content = {
  title?: string;
  excerpt?: string;
  content?: string;
  translations?: Translations;
  meta_title?: string;
  meta_description?: string;
  seo_title?: string;
  seo_description?: string;
};

export async function cmsMetadata(resource: "pages" | "news" | "events", id: string): Promise<Metadata> {
  const origin = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const path = resource === "pages" ? "slug" : "public";
  try {
    const response = await fetch(new URL("/api/admin/" + resource + "/" + path + "/" + encodeURIComponent(id) + (resource === "pages" ? "" : "?metadata=true"), origin), {
      cache: "no-store", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return {};
    const data = await response.json() as Content;
    const requestedLocale = (await cookies()).get(localeCookie)?.value;
    const local = localContent(data, isLocale(requestedLocale) ? requestedLocale : "ru");
    return {
      title: data.meta_title || data.seo_title || local.title,
      description: data.meta_description || data.seo_description || local.excerpt || undefined,
    };
  } catch {
    return {};
  }
}
