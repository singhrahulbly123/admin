"use client";

import { useParams } from "next/navigation";
import ArticleEditor from "@/app/articles/editor/ArticleEditor";

export default function EditArticlePage() {
  const params = useParams();
  const articleId = Array.isArray(params.id) ? params.id[0] : params.id;

  return <ArticleEditor articleId={articleId ?? null} />;
}
