"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState } from "react";
import {
    ActionIcon, Button, Card, Checkbox, Divider, Group,
    Select, Stack, Text, TextInput, Textarea,
} from "@mantine/core";
import { IconPlus, IconTrash, IconX } from "@tabler/icons-react";
import { resumeAPI, type ResumeRecord, type ResumePayload } from "@/lib/api";

interface Props {
    onClose: () => void;
    onSubmit: () => void;
    initialResume?: ResumeRecord | null;
}
type Entry = Record<string, string>;
type FormField = { name: string; label: string; kind?: "text" | "area" | "select"; choices?: string[] };

const schoolFields: FormField[] = [
    { name: "institution", label: "Учебное заведение" },
    { name: "degree", label: "Степень", kind: "select", choices: ["Бакалавриат", "Магистратура"] },
    { name: "specialization", label: "Направление" },
    { name: "start", label: "Начало (ММ.ГГГГ)" },
    { name: "end", label: "Окончание (ММ.ГГГГ или настоящее время)" },
    { name: "gpa", label: "GPA" },
    { name: "courses", label: "Релевантные курсы" },
];
const projectFields: FormField[] = [
    { name: "title", label: "Название проекта" },
    { name: "type", label: "Тип проекта", kind: "select",
      choices: ["Академический проект", "Персональный проект", "Командный проект / Хакатон"] },
    { name: "technologies", label: "Используемые технологии" },
    { name: "role", label: "Моя роль" },
    { name: "start", label: "Начало (ММ.ГГГГ)" },
    { name: "end", label: "Окончание / настоящее время" },
    { name: "achievements", label: "Ключевые достижения", kind: "area" },
];
const experienceFields: FormField[] = [
    { name: "organization", label: "Организация / Клуб" },
    { name: "position", label: "Должность" },
    { name: "technologies", label: "Используемые технологии" },
    { name: "start", label: "Начало (ММ.ГГГГ)" },
    { name: "end", label: "Окончание / настоящее время" },
    { name: "description", label: "Описание деятельности", kind: "area" },
];

function RepeatableSection({
    title, fields, values, onChange,
}: {
    title: string;
    fields: FormField[];
    values: Entry[];
    onChange: (next: Entry[]) => void;
}) {
    const { msg } = useLocale();
    return (
        <Stack gap="md">
            <Text fw={700} size="lg" c="#141A51">{title}</Text>
            <Divider />
            {values.map((item, index) => (
                <Card key={index} radius="md" padding="md" withBorder>
                    <Stack gap="sm">
                        <Group justify="space-between">
                            <Text fw={600} size="sm">{msg("Запись") + " "}{index + 1}</Text>
                            <ActionIcon
                                variant="light" color="red"
                                aria-label={msg("Удалить запись {0}", index + 1)}
                                onClick={() => onChange(values.filter((_, j) => j !== index))}
                            ><IconTrash size={16} /></ActionIcon>
                        </Group>
                        {fields.map(field => {
                            const onValue = (value: string) =>
                                onChange(values.map((entry, j) => j === index
                                    ? { ...entry, [field.name]: value } : entry));
                            return field.kind === "select"
                                ? <Select key={field.name} label={msg(field.label)} data={(field.choices ?? []).map(value => ({ value, label: msg(value) }))}
                                    value={item[field.name] || null} onChange={value => onValue(value || "")} />
                                : field.kind === "area"
                                ? <Textarea key={field.name} label={msg(field.label)}
                                    value={item[field.name] || ""} minRows={3}
                                    onChange={event => onValue(event.currentTarget.value)} />
                                : <TextInput key={field.name} label={msg(field.label)}
                                    value={item[field.name] || ""}
                                    onChange={event => onValue(event.currentTarget.value)} />;
                        })}
                    </Stack>
                </Card>
            ))}
            <Group>
                <Button variant="light" leftSection={<IconPlus size={16} />}
                    onClick={() => onChange([...values, {}])}>
                    {msg("Добавить запись")}
                </Button>
            </Group>
        </Stack>
    );
}

const readyEntries = (values: Entry[]) => values
    .map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value.trim()])))
    .filter(row => Object.values(row).some(Boolean));

export const ResumeForm = ({ onClose, onSubmit, initialResume }: Props) => {
    const { msg } = useLocale();
    const [fullName, setFullName] = useState(initialResume?.full_name || "");
    const [city, setCity] = useState(initialResume?.city || "");
    const [linkedin, setLinkedin] = useState(initialResume?.linkedin || "");
    const [github, setGithub] = useState(initialResume?.github || "");
    const [education, setEducation] = useState<Entry[]>(initialResume?.education?.length ? initialResume.education : [{}]);
    const [projects, setProjects] = useState<Entry[]>(initialResume?.projects?.length ? initialResume.projects : [{}]);
    const [experience, setExperience] = useState<Entry[]>(initialResume?.experience?.length ? initialResume.experience : [{}]);
    const [skills, setSkills] = useState<Entry>(initialResume?.skills || {});
    const [consent, setConsent] = useState(initialResume?.consent_to_publish ?? false);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        if (!initialResume) return;
        setFullName(initialResume.full_name);
        setCity(initialResume.city);
        setLinkedin(initialResume.linkedin || "");
        setGithub(initialResume.github || "");
        setEducation(initialResume.education?.length ? initialResume.education : [{}]);
        setProjects(initialResume.projects?.length ? initialResume.projects : [{}]);
        setExperience(initialResume.experience?.length ? initialResume.experience : [{}]);
        setSkills(initialResume.skills || {});
        setConsent(initialResume.consent_to_publish);
    }, [initialResume]);

    const save = async () => {
        setError("");
        if (fullName.trim().length < 2 || city.trim().length < 2) {
            setError("Укажи ФИО и город (не менее двух символов)");
            return;
        }
        if ([linkedin, github].some(value => value && !/^https:\/\//i.test(value))) {
            setError("Ссылки должны начинаться с https://");
            return;
        }
        const payload: ResumePayload = {
            full_name: fullName.trim(),
            city: city.trim(),
            linkedin: linkedin.trim() || null,
            github: github.trim() || null,
            education: readyEntries(education),
            projects: readyEntries(projects),
            experience: readyEntries(experience),
            skills: Object.fromEntries(Object.entries(skills).map(([key, value]) => [key, value.trim()])),
            consent_to_publish: consent,
        };
        setSaving(true);
        try {
            await resumeAPI.save(payload);
            setSaved(true);
            onSubmit();
        } catch (cause: any) {
            setError(cause.message || "Резюме не удалось сохранить на сервере");
        } finally {
            setSaving(false);
        }
    };

    return (
        <Card shadow="sm" padding="xl" radius="md" withBorder>
            <Group justify="space-between" mb="xl">
                <Text fw={700} size="xl" c="#141A51">{msg("Резюме студента")}</Text>
                <ActionIcon variant="subtle" onClick={onClose} aria-label={msg("Закрыть")}><IconX size={20} /></ActionIcon>
            </Group>
            <Stack gap="xl">
                <Stack gap="sm">
                    <Text fw={700} size="lg" c="#141A51">{msg("Профиль")}</Text>
                    <Divider />
                    <TextInput required label={msg("ФИО")} value={fullName}
                        onChange={event => setFullName(event.currentTarget.value)} />
                    <TextInput required label={msg("Город")} value={city}
                        onChange={event => setCity(event.currentTarget.value)} />
                    <TextInput label="LinkedIn (https://…)" value={linkedin}
                        onChange={event => setLinkedin(event.currentTarget.value)} />
                    <TextInput label="GitHub (https://…)" value={github}
                        onChange={event => setGithub(event.currentTarget.value)} />
                </Stack>
                <RepeatableSection title={msg("Образование")} fields={schoolFields} values={education} onChange={setEducation} />
                <RepeatableSection title={msg("Проекты")} fields={projectFields} values={projects} onChange={setProjects} />
                <RepeatableSection title={msg("Опыт и лидерство")} fields={experienceFields} values={experience} onChange={setExperience} />
                <Stack gap="sm">
                    <Text fw={700} size="lg" c="#141A51">{msg("Навыки")}</Text>
                    <Divider />
                    {[
                        ["programming", "Программирование"],
                        ["tools", "Инструменты / технологии"],
                        ["languages", "Языки"],
                    ].map(([key, label]) => (
                        <TextInput key={key} label={msg(label)} value={skills[key] || ""}
                            onChange={event => setSkills(prev => ({ ...prev, [key]: event.currentTarget.value }))} />
                    ))}
                </Stack>
                <Checkbox
                    checked={consent} onChange={event => setConsent(event.currentTarget.checked)}
                    label={msg("Я согласен на рассмотрение резюме для возможной публикации. Автоматической публикации нет.")}
                />
                {initialResume?.review_note && (
                    <Text size="sm" c="orange">{msg("Комментарий модератора:") + " "}{initialResume.review_note}</Text>
                )}
                {error && <Text role="alert" c="red" size="sm">{msg(error)}</Text>}
                {saved && <Text role="status" c="teal" size="sm">{msg("Резюме сохранено в базе и ожидает проверки.")}</Text>}
                <Group justify="flex-end">
                    <Button loading={saving} disabled={saving} radius="xl"
                        style={{ backgroundColor: "#F5C842", color: "#141A51", fontWeight: 600 }}
                        onClick={save}>
                        {initialResume ? msg("Отправить изменения на проверку") : msg("Создать резюме")}
                    </Button>
                </Group>
            </Stack>
        </Card>
    );
};
