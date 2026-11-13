"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import Link from "next/link";
import { Container, Title, Text } from "@mantine/core";

export default function AlumniResumesPage() {
    const { msg } = useLocale();
    return (
        <main>
            <Container size="lg" py={100}>
                <Title order={1} mb="md">{msg("Резюме выпускников")}</Title>
                <Text mb="lg">
                    {msg("Публичный каталог резюме не открыт. Для публикации нужны подтверждённое согласие владельцев и утверждённая университетом политика доступа к персональным данным.")}
                </Text>
                <Text c="dimmed" mb="lg">
                    {msg("Студенты и выпускники с действующей учётной записью могут подготовить и отправить резюме на модерацию в личном кабинете. Это не означает автоматическую публичную публикацию.")}
                </Text>
                <Link href="/students/profile"
                    className="inline-flex rounded-lg bg-[#141A51] px-5 py-3 text-white font-semibold hover:bg-[#25377A]">
                    {msg("Перейти в личный кабинет")}
                </Link>
            </Container>
        </main>
    );
}
