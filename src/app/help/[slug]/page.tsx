import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HELP_ARTICLES, helpArticle } from "@/components/help/articles";
import { HelpArticle, helpMetadata } from "@/components/help/help-article";

export const dynamicParams = false;
export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/help/[slug]">): Promise<Metadata> {
  const a = helpArticle((await params).slug);
  return a ? helpMetadata(a) : {};
}

export default async function HelpArticlePage({ params }: PageProps<"/help/[slug]">) {
  const a = helpArticle((await params).slug);
  if (!a) notFound();
  return <HelpArticle article={a} />;
}
