import { Title, Box, Text } from '@mantine/core';
import { inaiNormativeLinks } from '@/data/inaiSources';

type DocumentEntry = string | { title: string; items: DocumentEntry[] };

function DocumentList({ entries, depth = 0 }: { entries: DocumentEntry[]; depth?: number }) {
  return (
    <ol style={{ paddingLeft: depth ? 24 : 20, marginTop: depth ? 8 : 0, color: '#333', fontSize: 15, lineHeight: 1.6 }}>
      {entries.map(entry => {
        const label = typeof entry === 'string' ? entry : entry.title;
        const children = typeof entry === 'string' ? [] : entry.items;
        const href = !children.length ? inaiNormativeLinks[label] : undefined;
        return (
          <li key={label} style={{ marginBottom: depth ? 8 : 16 }}>
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#1A235E] underline underline-offset-2">{label}</a>
            ) : (
              <Text span fw={children.length ? 600 : 400}>{label}</Text>
            )}
            {children.length > 0 && <DocumentList entries={children} depth={depth + 1} />}
          </li>
        );
      })}
    </ol>
  );
}

export function MonKrTab({ data, title }: { data: DocumentEntry[]; title: string }) {
  return (
    <Box>
      <Title order={2} size="20px" c="#1A235E" mb={24} tt="uppercase">{title}</Title>
      <DocumentList entries={data} />
    </Box>
  );
}
