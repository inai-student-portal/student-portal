"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState } from "react";
import { Card, Text, TextInput, Button, Stack, MultiSelect, ActionIcon, Group } from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import { clubsAPI, APIRequestError } from "@/lib/api";

interface ClubOption { id: number; name: string; is_active: boolean; }
interface Props {
    onClose: () => void;
    onSubmit: (clubName: string) => void;
}
const isValidContact = (value: string) => /^@[A-Za-z0-9_]{3,32}$/.test(value) || /^\+996\d{9}$/.test(value);

export const ClubApplicationForm = ({ onClose, onSubmit }: Props) => {
    const { msg } = useLocale();
    const [clubs, setClubs] = useState<ClubOption[]>([]);
    const [contact, setContact] = useState("");
    const [selected, setSelected] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [confirmed, setConfirmed] = useState<string[]>([]);
    const [error, setError] = useState("");
    const [partialError, setPartialError] = useState<{ saved: string[]; club: string; reason: string } | null>(null);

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
        setPartialError(null);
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
                    const sessionConflict = cause instanceof APIRequestError && [401, 403].includes(cause.status);
                    setPartialError({
                        saved: allSaved,
                        club: club.name,
                        reason: sessionConflict
                            ? "Для заявки нужна студенческая сессия. Если администратор открыт в другом окне, войдите как студент через отдельный профиль браузера."
                            : cause.message || "Запрос отклонён",
                    });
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
                <ActionIcon variant="subtle" onClick={onClose} aria-label={msg("Закрыть форму")}><IconX size={20} /></ActionIcon>
            </Group>
            <Text fw={700} size="xl" mb="xl" ta="center">{msg("Заявка на вступление в клуб")}</Text>
            <Stack gap="lg">
                <TextInput
                    label={msg("Контакт в Telegram или WhatsApp")}
                    placeholder={msg("@username или +996XXXXXXXXX")}
                    value={contact}
                    disabled={submitting || submitted}
                    onChange={event => setContact(event.currentTarget.value.trim())}
                />
                <MultiSelect
                    label={msg("Выбери клубы")}
                    placeholder={loading ? msg("Загрузка клубов…") : msg("Выберите клуб")}
                    data={clubs.map(c => ({ value: String(c.id), label: c.name }))}
                    value={selected}
                    onChange={setSelected}
                    searchable
                    disabled={loading || submitting || submitted}
                    nothingFoundMessage={msg("Клубы не найдены")}
                />
                {error && <Text c="red" size="sm" role="alert">{msg(error)}</Text>}
                {partialError && <Text c="red" size="sm" role="alert">
                    {msg('Сохранены: {0}. Ошибка для клуба "{1}": {2}. Повторите отправку оставшихся заявок.',
                        partialError.saved.join(", ") || msg("нет"), partialError.club, msg(partialError.reason))}
                </Text>}
                {submitted && (
                    <Text c="teal" size="sm" role="status">
                        {msg("Заявка сохранена и ожидает решения администратора. Статус будет виден в профиле.")}
                    </Text>
                )}
                <Button
                    radius="xl" fullWidth
                    loading={submitting}
                    disabled={loading || submitted || selected.length === 0}
                    onClick={handleSubmit}
                >
                    {submitted ? msg("Заявка отправлена") : msg("Отправить заявку")}
                </Button>
            </Stack>
        </Card>
    );
};
