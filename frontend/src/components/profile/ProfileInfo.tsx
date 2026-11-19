"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Group, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { profileAPI } from "@/lib/api";

interface Props {
    fullName: string;
    shortName: string;
    course: string;
    group: string;
    direction: string;
    organizations: string | null;
    onSaved: (profile: { full_name: string; short_name: string | null }) => void;
}

export const ProfileInfo = ({ fullName, shortName, course, group, direction, organizations, onSaved }: Props) => {
    const { msg } = useLocale();
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState(fullName);
    const [nickname, setNickname] = useState(shortName);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState(false);

    useEffect(() => {
        if (!editing) {
            setName(fullName);
            setNickname(shortName);
        }
    }, [fullName, shortName, editing]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving) return;
        setError("");
        setSuccess(false);
        if (!name.trim()) {
            setError("ФИО не может быть пустым.");
            return;
        }
        setSaving(true);
        try {
            const updated = await profileAPI.updateProfile({
                full_name: name.trim(),
                short_name: nickname.trim(),
            });
            onSaved(updated);
            setEditing(false);
            setSuccess(true);
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Не удалось сохранить профиль.");
        } finally {
            setSaving(false);
        }
    }

    function cancel() {
        setName(fullName);
        setNickname(shortName);
        setError("");
        setEditing(false);
    }

    const inputStyles = {
        label: { marginBottom: "6px", fontSize: "15px", fontWeight: 600, color: "#1A1A1A" },
        input: {
            height: "45px",
            borderRadius: "15px",
            backgroundColor: "#F8F9FA",
            border: "1px solid #E9ECEF",
            fontSize: "14px",
        },
    };

    return (
        <form onSubmit={submit}>
            <Stack gap="md">
                <Group justify="space-between">
                    <Text c="dimmed" size="sm">
                        {msg("Курс, группа и направление определяются университетом.")}
                    </Text>
                    {!editing && (
                        <Button variant="outline" color="#141A51" type="button"
                            onClick={() => { setError(""); setSuccess(false); setEditing(true); }}>
                            {msg("Изменить личные данные")}
                        </Button>
                    )}
                </Group>
                {error && <Alert color="red" role="alert">{msg(error)}</Alert>}
                {success && <Text c="teal" role="status">{msg("Изменения сохранены.")}</Text>}
                <SimpleGrid cols={{ base: 1, sm: 2 }} verticalSpacing={20} spacing={30}>
                    <TextInput label={msg("ФИО")} value={name} required disabled={!editing}
                        onChange={event => setName(event.currentTarget.value)} styles={inputStyles} />
                    <TextInput label={msg("Краткое имя")} value={nickname} disabled={!editing}
                        onChange={event => setNickname(event.currentTarget.value)} styles={inputStyles} />
                    <TextInput label={msg("Курс")} value={course} readOnly styles={{ input: { ...inputStyles.input, backgroundColor: "#edf0f4", color: "#526078" } }} />
                    <TextInput label={msg("Группа")} value={group} readOnly styles={{ input: { ...inputStyles.input, backgroundColor: "#edf0f4", color: "#526078" } }} />
                    <TextInput label={msg("Направление")} value={direction} readOnly styles={{ input: { ...inputStyles.input, backgroundColor: "#edf0f4", color: "#526078" } }} />
                    <TextInput label={msg("Студенческие организации")}
                        value={organizations ? organizations.replace(/,\n/g, ", ") : ""}
                        placeholder={msg("Вы не состоите в клубе")} readOnly styles={{ input: { ...inputStyles.input, backgroundColor: "#edf0f4", color: "#526078" } }} />
                </SimpleGrid>
                {editing && (
                    <Group justify="flex-end">
                        <Button variant="default" onClick={cancel} type="button" disabled={saving}>{msg("Отмена")}</Button>
                        <Button color="#141A51" type="submit" loading={saving}>{msg("Сохранить")}</Button>
                    </Group>
                )}
            </Stack>
        </form>
    );
};
