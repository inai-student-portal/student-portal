"use client";

import { useEffect, useState } from "react";
import { Card, Text, TextInput, Button, Stack, MultiSelect, ActionIcon, Group } from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import { clubsAPI } from "@/lib/api";

interface ClubOption { id: number; name: string; is_active: boolean; }
interface Props {
    onClose: () => void;
    onSubmit: (clubName: string) => void;
}
const isValidContact = (value: string) => /^@[A-Za-z0-9_]{3,32}$/.test(value) || /^\+996\d{9}$/.test(value);

export const ClubApplicationForm = ({ onClose, onSubmit }: Props) => {
    const [clubs, setClubs] = useState<ClubOption[]>([]);
    const [contact, setContact] = useState("");
    const [selected, setSelected] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [confirmed, setConfirmed] = useState<string[]>([]);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        setLoading(true);
        clubsAPI.getAllClubs()
            .then((items: ClubOption[]) => { if (active) setClubs(items.filter(c => c.is_active)); })
            .catch((e: Error) => { if (active) setError(e.message || "Не удалось загрузить клубы"); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    const handleSubmit = async () => {
        setError("");
        if (!isValidContact(contact)) {
            setError("Введите @username или номер +996XXXXXXXXX");
            return;
        }
        if (!selected.length) {
            setError("Выберите хотя бы один клуб");
            return;
        }
        setSubmitting(true);
        try {
            const selectedClubs = selected.map(id => clubs.find(c => c.id === Number(id))).filter((c): c is ClubOption => !!c);
            if (!selectedClubs.length) {
                setError("Выбранные клубы больше недоступны. Обновите список.");
                return;
            }
            const saved: string[] = [];
            for (let index = 0; index < selectedClubs.length; index++) {
                const club = selectedClubs[index];
                try {
                    await clubsAPI.joinClub(club.id, contact);
                    saved.push(club.name);
                } catch (cause: any) {
                    const allSaved = [...confirmed, ...saved];
                    setConfirmed(allSaved);
                    // A partial failure must not close the form, otherwise the
                    // error disappears and users cannot retry remaining requests.
                    setSelected(selectedClubs.slice(index).map(c => String(c.id)));
                    setError(`Сохранены: ${allSaved.join(", ") || "нет"}. Ошибка для клуба "${club.name}": ${cause.message || "Запрос отклонён"}. Повторите отправку оставшихся заявок.`);
                    return;
                }
            }
            setConfirmed([...confirmed, ...saved]);
            setSubmitted(true);
            onSubmit([...confirmed, ...saved].join(", "));
        } catch (cause: any) {
            setError(cause.message || "Не удалось отправить заявку");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Card shadow="sm" padding="xl" radius="md" withBorder style={{ minHeight: "460px" }}>
            <Group justify="flex-end" mb="sm">
                <ActionIcon variant="subtle" onClick={onClose} aria-label="Закрыть форму"><IconX size={20} /></ActionIcon>
            </Group>
            <Text fw={700} size="xl" mb="xl" ta="center">Заявка на вступление в клуб</Text>
            <Stack gap="lg">
                <TextInput
                    label="Контакт в Telegram или WhatsApp"
                    placeholder="@username или +996XXXXXXXXX"
                    value={contact}
                    disabled={submitting || submitted}
                    onChange={event => setContact(event.currentTarget.value.trim())}
                />
                <MultiSelect
                    label="Выбери клубы"
                    placeholder={loading ? "Загрузка клубов…" : "Выберите клуб"}
                    data={clubs.map(c => ({ value: String(c.id), label: c.name }))}
                    value={selected}
                    onChange={setSelected}
                    searchable
                    disabled={loading || submitting || submitted}
                    nothingFoundMessage="Клубы не найдены"
                />
                {error && <Text c="red" size="sm" role="alert">{error}</Text>}
                {submitted && (
                    <Text c="teal" size="sm" role="status">
                        Заявка сохранена и ожидает решения администратора. Статус будет виден в профиле.
                    </Text>
                )}
                <Button
                    radius="xl" fullWidth
                    loading={submitting}
                    disabled={loading || submitted || selected.length === 0}
                    onClick={handleSubmit}
                >
                    {submitted ? "Заявка отправлена" : "Отправить заявку"}
                </Button>
            </Stack>
        </Card>
    );
};
