"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button, Card, Container, Group, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { clubsAPI } from "@/lib/api";

type PublicClub = {
  id: number;
  name: string;
  slug: string | null;
  description?: string | null;
  category?: string | null;
  is_active: boolean;
};

export default function PublishedClubsPage() {
  const { msg } = useLocale();
  const [clubs, setClubs] = useState<PublicClub[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await clubsAPI.getAllClubs();
      // Never surface unpublished records if the backend accidentally returns
      // mixed status. A missing slug cannot be used for a public detail link.
      setClubs((Array.isArray(result) ? result : [])
        .filter((club: PublicClub) => club.is_active === true && !!club.name));
    } catch {
      setClubs([]);
      setError("Не удалось загрузить опубликованные клубы.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <section className="min-h-screen bg-gray-50 py-8 sm:py-16">
      <Container size="lg">
        <Group mb="xl" justify="space-between">
          <div>
            <Title order={1} c="#141A51">{msg("Клубы и объединения INAI")}</Title>
            <Text c="dimmed" mt="xs">{msg("Только клубы, опубликованные администрацией института.")}</Text>
          </div>
          <Button component={Link} href="/students/senate" variant="light">{msg("Студенческий сенат")}</Button>
        </Group>
        {loading ? <Text role="status">{msg("Загрузка клубов…")}</Text> : error ? (
          <Stack gap="sm" align="flex-start">
            <Text role="alert" c="red">{msg(error)}</Text>
            <Button variant="light" onClick={() => { void load(); }}>{msg("Повторить загрузку")}</Button>
          </Stack>
        ) : clubs.length === 0 ? (
          <Text role="status" c="dimmed">{msg("Опубликованные клубы пока не добавлены.")}</Text>
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="lg">
            {clubs.map(club => (
              <Card withBorder radius="md" shadow="xs" p="lg" key={club.id}>
                <Stack gap="sm" justify="space-between" h="100%">
                  <Title order={2} size="h3">{club.name}</Title>
                  {club.category && <Text size="sm" c="dimmed">{club.category}</Text>}
                  <Text size="sm">{club.description || msg("Подробности доступны на странице клуба.")}</Text>
                  {club.slug ? (
                    <Button component={Link} href={"/students/clubs/" + encodeURIComponent(club.slug)}
                      color="#141A51" variant="light" mt="auto">{msg("Подробнее о клубе")}</Button>
                  ) : (
                    <Text size="xs" c="dimmed">{msg("Страница клуба пока не опубликована.")}</Text>
                  )}
                </Stack>
              </Card>
            ))}
          </SimpleGrid>
        )}
      </Container>
    </section>
  );
}
