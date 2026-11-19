"use client";
import { useState } from "react";
import { Button, Group, Modal, Stack, Text, Title } from "@mantine/core";
import { useLocale } from "@/components/layout/LocaleProvider";
import { adminAPI, getImageUrl } from "@/lib/api";

export type PreviewBlock = { content?: string; format?: string; image_url?: string; layout?: string; heading?: string };
export function CmsPreview({ title, blocks }: { title: string; blocks: PreviewBlock[] }) {
  const { msg } = useLocale();
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ title: string; blocks: PreviewBlock[] }>();
  async function open() {
    setError(""); setBusy(true); setOpened(true); setPreview(undefined);
    try {
      const fragments = blocks.filter(b => b.format === "html").map(b => b.content ?? "");
      const clean = fragments.length ? await adminAPI.previewHtml(fragments) : [];
      let index = 0;
      setPreview({ title, blocks: blocks.map(b => b.format === "html" ? { ...b, content: clean[index++] } : b) });
    } catch {
      setError(msg("Не удалось открыть предпросмотр."));
    } finally { setBusy(false); }
  }
  return <>
    <Button type="button" variant="outline" onClick={() => void open()}>{msg("Предпросмотр")}</Button>
    <Modal opened={opened} onClose={() => setOpened(false)} size="xl" title={msg("Предпросмотр без публикации")}>
      {busy && <Text role="status">{msg("Загрузка...")}</Text>}
      {error && <Text role="alert" c="red">{error}</Text>}
      {preview && <Stack p="sm" gap="lg">
        <Title ta="center" c="#1A235E" ff="Georgia, serif">{preview.title || msg("Без заголовка")}</Title>
        {preview.blocks.map((block, i) => <Group key={i} align="start"
          style={{ flexDirection: block.layout === "right" ? "row-reverse" : undefined }}>
          {block.image_url && <img src={getImageUrl(block.image_url)} alt="" className="max-h-80 max-w-full object-contain rounded-lg" />}
          <div className="min-w-0 flex-1">
            {block.heading && <Title order={3}>{block.heading}</Title>}
            {block.content && (block.format === "html"
              ? <div className="cms-rich" dangerouslySetInnerHTML={{ __html: block.content }} />
              : <Text className="whitespace-pre-wrap">{block.content}</Text>)}
          </div>
        </Group>)}
      </Stack>}
    </Modal>
  </>;
}
