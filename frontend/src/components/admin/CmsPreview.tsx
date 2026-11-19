"use client";
import { useState } from "react";
import { Button, Modal, Text } from "@mantine/core";
import { useLocale } from "@/components/layout/LocaleProvider";
import { CmsPageContent, type ContentBlock } from "@/components/admin/CmsPageContent";
import { ArticleContent, type ArticleData } from "@/components/cms/ArticleContent";
import { ProgramContent, type ProgramContentData } from "@/components/cms/ProgramContent";
import { adminAPI } from "@/lib/api";

type Preview = { page: true; title: string; blocks: ContentBlock[] }
  | { kind: "event" | "news"; article: ArticleData }
  | { program: ProgramContentData };

export function CmsPreview(source: Preview) {
  const { msg } = useLocale();
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview>();
  async function open() {
    setError(""); setBusy(true); setOpened(true); setPreview(undefined);
    try {
      if ("page" in source) {
        const fragments = source.blocks.filter(b => b.format === "html").map(b => b.content ?? "");
        const clean = fragments.length ? await adminAPI.previewHtml(fragments) : [];
        let index = 0;
        setPreview({ ...source, blocks: source.blocks.map(b => b.format === "html" ? { ...b, content: clean[index++] } : b) });
      } else if ("article" in source) {
        const [content] = await adminAPI.previewHtml([source.article.content]);
        setPreview({ ...source, article: { ...source.article, content } });
      } else {
        setPreview(source);
      }
    } catch {
      setError(msg("Не удалось открыть предпросмотр."));
    } finally { setBusy(false); }
  }
  return <>
    <Button type="button" variant="outline" onClick={() => void open()}>{msg("Предпросмотр")}</Button>
    <Modal opened={opened} onClose={() => setOpened(false)} size="xl" title={msg("Предпросмотр без публикации")}>
      {busy && <Text role="status">{msg("Загрузка...")}</Text>}
      {error && <Text role="alert" c="red">{error}</Text>}
      {preview && ("page" in preview
        ? <CmsPageContent title={preview.title} blocks={preview.blocks} emptyLabel={msg("Нет содержимого")} />
        : "article" in preview
          ? <ArticleContent article={preview.article} kind={preview.kind} />
          : <ProgramContent program={preview.program} preview />)}
    </Modal>
  </>;
}
