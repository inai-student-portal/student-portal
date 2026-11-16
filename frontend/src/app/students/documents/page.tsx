"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Container, Title, Text, Group, Box, Button, SimpleGrid } from '@mantine/core';
import { IconFileText, IconDownload, IconFile } from '@tabler/icons-react';
import { documentsAPI, getImageUrl } from '@/lib/api';

const categories = [
  { value: 'all', label: 'Все документы' },
  { value: 'regulations', label: 'Положения' },
  { value: 'forms', label: 'Формы' },
  { value: 'schedules', label: 'Расписания' },
  { value: 'syllabi', label: 'Учебные планы' },
  { value: 'guidelines', label: 'Методические указания' },
  { value: 'other', label: 'Прочее' }
];

export default function DocumentsPage() {
  const { msg } = useLocale();
  return <Suspense fallback={<Container size="lg" py="xl">{msg("Загрузка документов...")}</Container>}>
    <DocumentsLibrary />
  </Suspense>;
}

function DocumentsLibrary() {
  const category = useSearchParams().get('category');
  const initialCategory = categories.find(item => item.value === category)?.value ?? 'all';
  return <DocumentsContent key={initialCategory} initialCategory={initialCategory} />;
}

function DocumentsContent({ initialCategory }: { initialCategory: string }) {
  const { msg } = useLocale();
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    documentsAPI.getPublic(activeCategory === 'all' ? undefined : activeCategory)
      .then(data => { if (active) setDocuments(data); })
      .catch(() => { if (active) { setLoadError(true); setDocuments([]); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeCategory, retryKey]);

  function recordDownload(docId: number) {
    // Use native anchors so keyboard users can activate downloads and the
    // browser does not block a window.open after an async API round trip.
    void documentsAPI.incrementDownload(docId).catch(error => {
      console.error("Unable to update download counter:", error);
    });
  }

  const formatFileSize = (bytes: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    return <IconFile size={40} color="#1A235E" stroke={1.5} />;
  };

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="lg">

        {/* Хлебные крошки */}
        <Group gap={8} mb={24}>
          <IconFileText size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Документы")}
          </Text>
        </Group>

        <Title order={1} c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '42px', textTransform: 'uppercase' }}>
          {msg("Документы")}
        </Title>

        {/* Category Tabs */}
        <Group mb={60} gap={16}>
          {categories.map((cat) => (
            <Button
              key={cat.value}
              onClick={() => setActiveCategory(cat.value)}
              variant={activeCategory === cat.value ? 'filled' : 'outline'}
              color="#1A235E"
              size="md"
              radius="xs"
              style={{
                backgroundColor: activeCategory === cat.value ? '#1A235E' : 'transparent',
                color: activeCategory === cat.value ? 'white' : '#1A235E',
                borderColor: '#1A235E'
              }}
            >
              {msg(cat.label)}
            </Button>
          ))}
        </Group>

        {/* Documents Grid */}
        {loading ? (
          <Text ta="center" c="dimmed" py={40}>{msg("Загрузка документов...")}</Text>
        ) : loadError ? (
          <Box ta="center" py={40}>
            <Text role="alert" c="red" mb="md">{msg("Не удалось загрузить документы.")}</Text>
            <Button onClick={() => setRetryKey(previous => previous + 1)} color="#1A235E">{msg("Повторить загрузку")}</Button>
          </Box>
        ) : documents.length === 0 ? (
          <Text ta="center" c="dimmed" py={40}>{msg("Документы не найдены")}</Text>
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing={30} mb={80}>
            {documents.map((doc) => (
              <Box
                key={doc.id}
                style={{
                  border: '1px solid #e9ecef',
                  borderRadius: '12px',
                  padding: '24px',
                  backgroundColor: 'white',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  transition: 'all 0.3s',
                  display: 'flex',
                  flexDirection: 'column',
                  height: '100%'
                }}
                className="hover:shadow-xl hover:-translate-y-1"
              >
                {/* Icon */}
                <Box mb={16} style={{ display: 'flex', justifyContent: 'center' }}>
                  {getFileIcon(doc.file_name)}
                </Box>

                {/* Title */}
                <Title order={4} size="16px" c="#1A235E" mb={8} ta="center" lh={1.4}>
                  {doc.title}
                </Title>

                {/* Description */}
                {doc.description && (
                  <Text size="13px" c="dimmed" mb={12} ta="center" lh={1.5} style={{ flex: 1 }}>
                    {doc.description}
                  </Text>
                )}

                {/* Metadata */}
                <Box style={{ borderTop: '1px solid #e9ecef', paddingTop: '12px', marginTop: 'auto' }}>
                  <Group justify="space-between" gap={8}>
                    <Text size="11px" c="dimmed">
                      {formatFileSize(doc.file_size)}
                    </Text>
                    <Group gap={4}>
                      <IconDownload size={12} color="#868e96" />
                      <Text size="11px" c="dimmed">
                        {doc.download_count || 0}
                      </Text>
                    </Group>
                  </Group>
                  {doc.version && (
                    <Text size="11px" c="dimmed" mt={4}>
                      {msg("Версия:") + " "}{doc.version}
                    </Text>
                  )}
                </Box>

                {/* Download Button */}
                <Button
                  component="a"
                  href={getImageUrl(doc.file_path) || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => recordDownload(doc.id)}
                  disabled={!doc.file_path}
                  fullWidth
                  mt={16}
                  variant="light"
                  color="#1A235E"
                  size="sm"
                  leftSection={<IconDownload size={16} />}
                >
                  {doc.file_path?.startsWith('https://inai.kg/') ? msg('Открыть PDF на сайте INAI') : msg("Скачать")}
                </Button>
              </Box>
            ))}
          </SimpleGrid>
        )}

      </Container>
    </div>
  );
}
