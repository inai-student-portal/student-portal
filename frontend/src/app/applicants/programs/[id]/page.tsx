"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Text, Button } from '@mantine/core';
import { ProgramContent, type ProgramContentData } from '@/components/cms/ProgramContent';
import { notFound, useParams } from 'next/navigation';
import { programsAPI } from '@/lib/api';

export default function ProgramDetailsPage() {
  const { msg } = useLocale();
  const params = useParams();
  const slug = params?.id as string;

  const [program, setProgram] = useState<ProgramContentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    loadProgram();
  }, [slug]);

  async function loadProgram() {
    try {
      setLoading(true);
      setNotFoundError(false);
      setLoadError(false);
      const data = await programsAPI.getBySlugPublic(slug);
      setProgram(data);
    } catch (error) {
      console.error('Failed to load program:', error);
      // The public CMS 404 is authoritative; never resurrect an unpublished record.
      setProgram(null);
      if (error instanceof Error && error.message.includes('HTTP 404')) {
        setNotFoundError(true);
      } else {
        setLoadError(true);
      }
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
        <Container size="md">
          <Text ta="center" c="dimmed" py={40}>{msg("Загрузка...")}</Text>
        </Container>
      </div>
    );
  }

  if (notFoundError) {
    return notFound();
  }
  if (loadError) {
    return (
      <Container size="md" py={80} ta="center">
        <Text role="alert" c="red" mb="md">{msg("Не удалось загрузить программу. Проверьте подключение и повторите запрос.")}</Text>
        <Button onClick={() => void loadProgram()} color="#1A235E">{msg("Повторить загрузку")}</Button>
      </Container>
    );
  }
  if (!program) return notFound();

  return <ProgramContent program={program} />;
}
