import { Container, Text, Title } from "@mantine/core";
import { getImageUrl } from "@/lib/api";

export type ContentBlock = {
  type?: "text" | "image" | "text-image";
  content?: string;
  format?: string;
  image_url?: string;
  image_alt?: string;
  layout?: string;
};

export function CmsPageContent({ title, blocks, legacy, emptyLabel }: {
  title: string; blocks?: ContentBlock[] | null; legacy?: string | null; emptyLabel: string;
}) {
  return <Container size="lg" className="max-w-[1200px]">
    <Title order={1} className="text-[32px] md:text-[42px] uppercase tracking-wider mb-12"
      style={{ fontFamily: "Georgia, 'Times New Roman', Times, serif", color: "#1A235E" }}>{title}</Title>
    {blocks?.length ? <div className="space-y-12">
      {blocks.map((block, index) => {
        const image = block.image_url
          ? <img src={getImageUrl(block.image_url)} alt={block.image_alt || ""}
              className={block.type === "image" ? "max-w-full h-auto rounded-xl shadow-lg" : "w-full h-auto rounded-xl shadow-lg"} />
          : null;
        const text = <div className="prose prose-lg max-w-none text-gray-700 leading-relaxed">
          {block.format === "html"
            ? <div className="cms-rich" dangerouslySetInnerHTML={{ __html: block.content ?? "" }} />
            : <p className="whitespace-pre-wrap">{block.content}</p>}
        </div>;
        if (block.type === "image") return <div key={index} className="flex justify-center">{image}</div>;
        if (block.type === "text-image") return <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {block.layout === "right" ? <>{text}{image}</> : <>{image}{text}</>}
        </div>;
        return <div key={index}>{text}</div>;
      })}
    </div> : legacy ? <div className="cms-rich text-gray-700 leading-relaxed" dangerouslySetInnerHTML={{ __html: legacy }} />
      : <Text c="dimmed" ta="center" py={40}>{emptyLabel}</Text>}
  </Container>;
}
