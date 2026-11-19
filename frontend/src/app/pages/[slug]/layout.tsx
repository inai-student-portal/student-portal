import type { ReactNode } from "react";
import { cmsMetadata } from "@/lib/cms-metadata";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return cmsMetadata("pages", (await params).slug);
}

export default function PublicPageLayout({ children }: { children: ReactNode }) {
  return children;
}
