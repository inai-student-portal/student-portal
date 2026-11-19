"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { Badge, Button, Card, Divider, Group, Stack, Text, Title } from "@mantine/core";
import type { ResumeRecord } from "@/lib/api";

const statusLabels: Record<ResumeRecord["status"], string> = {
    pending: "Ожидает проверки",
    approved: "Одобрено",
    rejected: "Отклонено",
    withdrawn: "Отозвано",
};
const fieldNames: Record<string, string> = {
    institution: "Учебное заведение",
    degree: "Степень",
    specialization: "Направление",
    start: "Начало",
    end: "Окончание",
    gpa: "GPA",
    courses: "Релевантные курсы",
    title: "Название проекта",
    type: "Тип проекта",
    technologies: "Используемые технологии",
    role: "Моя роль",
    achievements: "Ключевые достижения",
    organization: "Организация / Клуб",
    position: "Должность",
    description: "Описание деятельности",
    programming: "Программирование",
    tools: "Инструменты / технологии",
    languages: "Языки",
};

export function ResumePreview({
    resume, onBack, onEdit,
}: { resume: ResumeRecord; onBack: () => void; onEdit?: () => void }) {
    const { msg } = useLocale();
    const sections = [
        { title: "Образование", entries: resume.education },
        { title: "Проекты", entries: resume.projects },
        { title: "Опыт и лидерство", entries: resume.experience },
    ];
    return (
        <Card withBorder shadow="sm" radius="lg" padding="xl">
            <Stack gap="lg">
                <Group justify="space-between" align="start">
                    <Title order={2} size="h3" c="#141A51">{msg("Предпросмотр резюме")}</Title>
                    <Button variant="subtle" onClick={onBack}>{msg("Назад")}</Button>
                </Group>
                <Text size="sm" c="dimmed">
                    {msg("Это приватный предпросмотр. Одобрение модератора не публикует резюме в открытом доступе.")}
                </Text>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-6">
                    <Group justify="space-between" align="start">
                        <div>
                            <Title order={2} c="#141A51">{resume.full_name}</Title>
                            <Text c="dimmed">{resume.city}</Text>
                        </div>
                        <Badge color={resume.status === "approved" ? "teal"
                            : resume.status === "pending" ? "yellow"
                            : resume.status === "rejected" ? "red" : "gray"} variant="light">
                            {msg(statusLabels[resume.status])}
                        </Badge>
                    </Group>
                    <Group gap="lg" mt="md">
                        {(["linkedin", "github"] as const).map(key => resume[key]
                            ? <a key={key} href={resume[key]!} rel="noopener noreferrer" target="_blank"
                                className="text-sm font-medium text-blue-700 underline">
                                {key === "linkedin" ? "LinkedIn" : "GitHub"}
                              </a> : null)}
                    </Group>
                </div>
                {sections.map(section => section.entries.length ? (
                    <Stack key={section.title} gap="sm">
                        <Title order={3} size="h4" c="#141A51">{msg(section.title)}</Title>
                        <Divider />
                        {section.entries.map((entry, index) => (
                            <div key={index} className="rounded-lg border border-slate-200 p-4">
                                <Stack gap="xs">
                                    {Object.entries(entry).filter(([, value]) => Boolean(value?.trim())).map(([key, value]) => (
                                        <Text key={key} size="sm">
                                            <strong>{msg(fieldNames[key] || key)}:</strong> {value}
                                        </Text>
                                    ))}
                                </Stack>
                            </div>
                        ))}
                    </Stack>
                ) : null)}
                {Object.values(resume.skills).some(Boolean) && (
                    <Stack gap="sm">
                        <Title order={3} size="h4" c="#141A51">{msg("Навыки")}</Title>
                        <Divider />
                        {Object.entries(resume.skills).filter(([, value]) => Boolean(value?.trim())).map(([key, value]) => (
                            <Text key={key} size="sm">
                                <strong>{msg(fieldNames[key] || key)}:</strong> {value}
                            </Text>
                        ))}
                    </Stack>
                )}
                {resume.review_note && (
                    <Text size="sm" c="orange"><strong>{msg("Комментарий модератора:")}</strong> {resume.review_note}</Text>
                )}
                <Group justify="flex-end">
                    <Button variant="default" onClick={onBack}>{msg("Вернуться в профиль")}</Button>
                    {onEdit && <Button color="#141A51" onClick={onEdit}>{msg("Изменить резюме")}</Button>}
                </Group>
            </Stack>
        </Card>
    );
}
