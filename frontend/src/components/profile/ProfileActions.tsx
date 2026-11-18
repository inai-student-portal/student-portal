"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { Card, Text, Button, Stack } from "@mantine/core";
import { IconClock, IconCheck, IconX } from "@tabler/icons-react";

type ResumeStatus = "none" | "pending" | "approved" | "rejected";
type ClubMembership = { club_id: number; club_name: string; status: "pending" | "active" };

interface Props {
    resumeStatus?: ResumeStatus;
    resumeUnavailable?: boolean;
    clubUnavailable?: boolean;
    clubMemberships?: ClubMembership[];
    onAddResume: () => void;
    onJoinClub: () => void;
    onLeaveClub: (clubId: number) => void;
    onCancelApplication: (clubId: number) => void;
    onEditResume: () => void;
    onPreviewResume: () => void;
    onRevokeResume: () => void;
    onLogout: () => void;
}

const resumeStatusConfig = {
    pending: { label: "Ожидает проверки", color: "#E08C00", bg: "#FFF8E6", icon: <IconClock size={13} /> },
    approved: { label: "Одобрено", color: "#1DB4AD", bg: "#F0FDF9", icon: <IconCheck size={13} /> },
    rejected: { label: "Отклонено", color: "#A42B2B", bg: "#FFF0F0", icon: <IconX size={13} /> },
};

export const ProfileActions = ({
                                   resumeStatus = "none",
                                   resumeUnavailable = false,
                                   clubUnavailable = false,
                                   clubMemberships = [],
                                   onAddResume,
                                   onJoinClub,
                                   onLeaveClub,
                                   onCancelApplication,
                                   onEditResume,
                                   onPreviewResume,
                                   onRevokeResume,
                                   onLogout,
                               }: Props) => {
    const { msg } = useLocale();
    const statusInfo = resumeStatus !== "none" ? resumeStatusConfig[resumeStatus] : null;

    const getResumeButtons = () => {
        switch (resumeStatus) {
            case "none":
                return (
                    <Button radius="xl" fullWidth
                            style={{ backgroundColor: "#141A51", color: "#fff", height: 48 }}
                            disabled={resumeUnavailable}
                            onClick={onAddResume}
                    >
                        {msg("Добавить резюме")}
                    </Button>
                );
            case "pending":
            case "approved":
                return (
                    <>
                        <Button radius="xl" fullWidth
                                style={{ backgroundColor: "#224983", color: "#fff", height: 48 }}
                                disabled={resumeUnavailable}
                                onClick={onEditResume}
                        >
                            {msg("Изменить резюме")}
                        </Button>
                        <Button radius="xl" fullWidth
                                style={{ backgroundColor: "#A42B2B", color: "#fff", height: 48 }}
                                disabled={resumeUnavailable}
                                onClick={onRevokeResume}
                        >
                            {msg("Отозвать резюме")}
                        </Button>
                    </>
                );
            case "rejected":
                return (
                    <Button radius="xl" fullWidth
                            style={{ backgroundColor: "#A42B2B", color: "#fff", height: 48 }}
                            onClick={onAddResume}
                    >
                        {msg("Исправить ошибки в резюме")}
                    </Button>
                );
        }
    };

    return (
        <Card shadow="sm" padding="lg" radius="md" withBorder>
            <Text fw={700} size="xl" mb="md" style={{ color: "#141A51" }}>
                {msg("Активности")}
            </Text>
            <Stack gap="sm">
                <Button radius="xl" fullWidth className="wrap-button"
                    style={{ backgroundColor: "#F5C842", color: "#141A51", fontWeight: 600, minHeight: 48 }}
                    disabled={clubUnavailable} onClick={onJoinClub}>
                    {msg("Подать заявку на вступление в клуб")}
                </Button>
                {clubMemberships.map(membership => (
                    <div key={membership.club_id} className="rounded-lg border border-gray-200 p-3">
                        <Text size="sm" fw={700} c="#141A51">{membership.club_name}</Text>
                        <Text size="xs" c="dimmed" mb="xs">
                            {membership.status === "pending" ? msg("Заявка на рассмотрении") : msg("Вы состоите в клубе")}
                        </Text>
                        <Button size="xs" fullWidth variant="outline"
                            color={membership.status === "pending" ? "orange" : "red"}
                            disabled={clubUnavailable}
                            aria-label={membership.status === "pending"
                                ? msg("Отменить заявку в клуб {0}", membership.club_name)
                                : msg("Покинуть клуб {0}", membership.club_name)}
                            onClick={() => membership.status === "pending"
                                ? onCancelApplication(membership.club_id)
                                : onLeaveClub(membership.club_id)}>
                            {membership.status === "pending" ? msg("Отменить заявку") : msg("Покинуть клуб")}
                        </Button>
                    </div>
                ))}

                {statusInfo && (
                    <div style={{
                        backgroundColor: statusInfo.bg,
                        border: `1px solid ${statusInfo.color}`,
                        borderRadius: "50px",
                        padding: "12px 20px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                    }}>
                        <span style={{ color: statusInfo.color, display: "flex", alignItems: "center" }}>
                            {statusInfo.icon}
                        </span>
                        <Text size="sm" fw={600} style={{ color: statusInfo.color }}>
                            {msg("Резюме:") + " "}{msg(statusInfo.label)}
                        </Text>
                    </div>
                )}

                {resumeStatus !== "none" && !resumeUnavailable && (
                    <Button radius="xl" fullWidth variant="light" color="blue"
                        onClick={onPreviewResume}>
                        {msg("Просмотреть резюме")}
                    </Button>
                )}
                {getResumeButtons()}
                <Button radius="xl" fullWidth color="red" variant="outline" onClick={onLogout}>
                    {msg("Выйти из аккаунта")}
                </Button>
            </Stack>
        </Card>
    );
};
