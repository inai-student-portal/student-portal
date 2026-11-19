"use client";

import { useEffect, useState } from "react";
import { Alert, Container, Stack, Title } from "@mantine/core";
import { ClubRoster } from "@/components/admin/ClubRoster";
import ClubApplicationsPage from "@/app/admin/applications/page";
import { useLocale } from "@/components/layout/LocaleProvider";
import { clubsAPI } from "@/lib/api";

export default function StudentClubModerationPage() {
  const { msg } = useLocale();
  const [clubs, setClubs] = useState<{ id: number; name: string }[]>([]);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    void clubsAPI.managedClubs().then(rows => {
      if (active) { setClubs(rows); setLoaded(true); }
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  return <Container size="lg" py="xl"><Stack>
    <Title order={1}>{msg("Управление клубами")}</Title>
    {error && <Alert color="red" role="alert">{msg("У вас нет доступа к управлению клубами.")}</Alert>}
    {loaded && <ClubApplicationsPage />}
    {clubs.map(club => <section key={club.id}>
      <Title order={2} mb="sm">{club.name}</Title><ClubRoster clubId={club.id} />
    </section>)}
  </Stack></Container>;
}
