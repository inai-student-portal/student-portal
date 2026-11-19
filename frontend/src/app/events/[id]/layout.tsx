import type { ReactNode } from "react";
import { cmsMetadata } from "@/lib/cms-metadata";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return cmsMetadata("events", (await params).id);
}

export default function ArticleLayout({ children }: { children: ReactNode }) {
  return children;
}
