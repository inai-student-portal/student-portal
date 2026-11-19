"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Alert, Button, Stack, Tabs, Container, Grid } from "@mantine/core";
import { ProfileCard } from "../../../components/profile/ProfileCard";
import { ProfileInfo } from "../../../components/profile/ProfileInfo";
import { ChangePassword } from "../../../components/profile/ChangePassword";
import { ProfileActions } from "../../../components/profile/ProfileActions";
import { ClubApplicationForm } from "../../../components/profile/ClubApplicationForm";
import { ResumeForm } from "../../../components/profile/ResumeForm";
import { ResumePreview } from "../../../components/profile/ResumePreview";
import { profileAPI, clubsAPI, resumeAPI, authAPI, APIRequestError, type ResumeRecord } from "@/lib/api";

type ActiveView = "profile" | "club" | "resume" | "resume-preview";

export default function ProfilePage() {
    const { msg } = useLocale();
    const [clubDecisions, setClubDecisions] = useState<Awaited<ReturnType<typeof clubsAPI.decisions>>>([]);
    const [canManageClub, setCanManageClub] = useState(false);
    const [activeView, setActiveView] = useState<ActiveView>("profile");
    const [profileData, setProfileData] = useState<any>(null);
    const [myClubs, setMyClubs] = useState<any[]>([]);
    const [clubError, setClubError] = useState("");
    const [resumeData, setResumeData] = useState<ResumeRecord | null>(null);
    const [resumeError, setResumeError] = useState("");
    const [loading, setLoading] = useState(true);
    const [profileError, setProfileError] = useState("");
    const [logoutError, setLogoutError] = useState("");

    // The initial request starts with loading=true; unlike a user-triggered
    // refresh it does not need synchronous state changes inside an effect.
    const fetchProfileData = useCallback(async () => {
        try {
            // The student's own record is essential. Optional modules must not
            // make the entire profile unusable when one service is offline.
            const profile = await profileAPI.getProfile();
            setProfileData(profile);
            const [clubs, resume, decisions, moderation] = await Promise.allSettled([
                clubsAPI.getMyClubs(),
                resumeAPI.getMine(),
                clubsAPI.decisions(),
                clubsAPI.managedClubs(),
            ]);

            setClubDecisions(decisions.status === "fulfilled" ? decisions.value : []);
            setCanManageClub(moderation.status === "fulfilled" && moderation.value.length > 0);

            if (clubs.status === "fulfilled") {
                setMyClubs(clubs.value);
                setClubError("");
            } else {
                setMyClubs([]);
                setClubError("Не удалось загрузить клубы. Действия с клубами временно недоступны.");
            }

            if (resume.status === "fulfilled") {
                setResumeData(resume.value);
                setResumeError("");
            } else {
                setResumeData(null);
                setResumeError("Не удалось загрузить резюме. Действия с резюме временно недоступны.");
            }
        } catch (error: unknown) {
            console.error("Failed to load profile:", error);
            const message = error instanceof Error ? error.message : "";
            if (message.includes("Password update required")) {
                window.location.assign("/change-password");
                return;
            }
            if (error instanceof APIRequestError && error.status === 401) {
                window.location.assign("/login");
                return;
            }
            setProfileError("Не удалось загрузить профиль. Проверьте соединение и попробуйте снова.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // Browser JWT is HttpOnly; validate the session through the API.
        // Schedule the initial request outside the synchronous effect body.
        // Strict Mode cleanup also prevents scheduling a stale initial load.
        let active = true;
        void Promise.resolve().then(() => {
            if (active) return fetchProfileData();
        });
        return () => { active = false; };
    }, [fetchProfileData]);

    const loadProfileData = () => {
        setLoading(true);
        setProfileError("");
        return fetchProfileData();
    };

    const handleClubSubmit = (clubName: string) => {
        loadProfileData();
        setActiveView("profile");
    };

    const handleClubAction = async (kind: "cancel" | "leave", clubId: number) => {
        // Never mutate the first arbitrary membership: require the exact club.
        const expected = kind === "cancel" ? "pending" : "active";
        const club = myClubs.find(c => c.club_id === clubId && c.status === expected);
        if (!club || clubError) return;
        if (!window.confirm(
            kind === "cancel"
                ? msg("Отменить заявку в клуб «{0}»?", club.club_name)
                : msg("Покинуть клуб «{0}»?", club.club_name)
        )) return;
        try {
            if (kind === "cancel") await clubsAPI.cancelApplication(clubId);
            else await clubsAPI.leaveClub(clubId);
            await loadProfileData();
        } catch (error: any) {
            setClubError(error.message || "Не удалось изменить состояние клуба");
        }
    };

    const handleLogout = async () => {
        setLogoutError("");
        try {
            await authAPI.logout();
            window.location.assign("/login");
        } catch (error: any) {
            setLogoutError(error.message || "Не удалось завершить сеанс");
        }
    };

    const handleResumeSubmit = () => {
        void loadProfileData();
        setActiveView("profile");
    };

    const handleRevokeResume = async () => {
        setResumeError("");
        try {
            await resumeAPI.withdraw();
            await loadProfileData();
        } catch (error: any) {
            setResumeError(error.message || "Не удалось отозвать резюме");
        }
    };

    if (loading) {
        return <Container size="xl" py="xl" role="status">{msg("Загрузка профиля…")}</Container>;
    }

    if (!profileData) {
        return <Container size="xl" py="xl">
            <p role="alert">{msg(profileError) || msg("Профиль недоступен.")}</p>
            <button type="button" className="mt-4 underline" onClick={() => void loadProfileData()}>{msg("Повторить загрузку")}</button>
        </Container>;
    }

    // Формируем строку клубов для ProfileInfo
    const organizationsText = myClubs.some(c => c.status === "active")
        ? myClubs.filter(c => c.status === "active").map(c => c.club_name).join(", ")
        : null;

    const renderRightBlock = () => {
        if (activeView === "club") {
            return (
                <ClubApplicationForm
                    onClose={() => { void loadProfileData(); setActiveView("profile"); }}
                    onSubmit={handleClubSubmit}
                />
            );
        }

        if (activeView === "resume-preview" && resumeData && resumeData.status !== "withdrawn") {
            return <ResumePreview resume={resumeData}
                onBack={() => setActiveView("profile")}
                onEdit={() => setActiveView("resume")} />;
        }

        if (activeView === "resume") {
            return (
                <ResumeForm
                    onClose={() => setActiveView("profile")}
                    onSubmit={handleResumeSubmit}
                    initialResume={resumeData}
                />
            );
        }

        return (
            <Tabs
                defaultValue="personal_data"
                variant="unstyled"
                styles={{
                    root: {
                        backgroundColor: "#fff",
                        borderRadius: "12px",
                        border: "1px solid #E9ECEF",
                        minHeight: "500px",
                    },
                    list: {
                        display: "flex",
                        flexWrap: "wrap",
                        padding: "16px clamp(12px, 3vw, 32px) 0",
                        borderBottom: "1px solid #E9ECEF",
                        gap: "8px clamp(12px, 3vw, 24px)",
                    },
                    tab: {
                        fontSize: "clamp(14px, 2.5vw, 18px)",
                        fontWeight: 500,
                        paddingBottom: "12px",
                        backgroundColor: "transparent",
                        border: "none",
                        cursor: "pointer",
                        color: "rgba(29, 180, 173, 0.65)",
                        borderBottom: "3px solid transparent",
                        transition: "color 0.2s, border-color 0.2s",
                    },
                    panel: { padding: "clamp(14px, 3vw, 32px)" },
                }}
            >
                <Tabs.List>
                    <Tabs.Tab value="personal_data">{msg("Личные данные")}</Tabs.Tab>
                    <Tabs.Tab value="change_password">{msg("Изменить пароль")}</Tabs.Tab>
                </Tabs.List>
                <Tabs.Panel value="personal_data">
                    <ProfileInfo
                        fullName={profileData.full_name}
                        shortName={profileData.short_name || ""}
                        course={profileData.course || ""}
                        group={profileData.group || ""}
                        direction={profileData.direction || ""}
                        organizations={organizationsText}
                        onSaved={(updated) => setProfileData((previous: any) => ({
                            ...previous, full_name: updated.full_name,
                            short_name: updated.short_name,
                        }))}
                    />
                </Tabs.Panel>
                <Tabs.Panel value="change_password">
                    <ChangePassword />
                </Tabs.Panel>
            </Tabs>
        );
    };

    return (
        <Container size="xl" py={{ base: "md", sm: "xl" }} px={{ base: "sm", sm: "md" }}>
            <Grid gutter={{ base: "md", sm: "xl" }}>
                <Grid.Col span={{ base: 12, md: 3.5 }}>
                    <Grid gutter="md">
                        <Grid.Col span={12}>
                            <ProfileCard
                                name={profileData.short_name || profileData.full_name}
                                role={msg("Студент")}
                            />
                        </Grid.Col>
                        <Grid.Col span={12}>
                            {logoutError && <p role="alert" style={{ color: "#A42B2B" }}>{msg(logoutError)}</p>}
                            {clubError && <p role="alert" style={{ color: "#A42B2B" }}>{msg(clubError)}</p>}
                            {resumeError && <p role="alert" style={{ color: "#A42B2B" }}>{msg(resumeError)}</p>}
                            {(clubError || resumeError) && (
                                <button type="button" className="text-sm underline text-[#141A51]"
                                    onClick={() => void loadProfileData()}>{msg("Повторить загрузку данных")}</button>
                            )}
                            <Stack gap="xs" mb="sm">
                              {canManageClub && <Button component={Link} href="/students/club-moderation">{msg("Управление моими клубами")}</Button>}
                              {clubDecisions.map(item => <Alert key={item.club_id} color={item.status === "active" ? "teal" : "yellow"}>
                                <strong>{item.club_name}</strong>{" — "}{msg(item.status === "active" ? "Заявка одобрена" : item.status === "rejected" ? "Заявка отклонена" : item.status === "club_closed" ? "Приём заявок в клуб закрыт" : "Участие прекращено")}
                              </Alert>)}
                            </Stack>
                            <ProfileActions
                                clubUnavailable={!!clubError}
                                resumeUnavailable={!!resumeError}
                                resumeStatus={resumeData && resumeData.status !== "withdrawn" ? resumeData.status : "none"}
                                clubMemberships={myClubs.filter(c => c.status === "active" || c.status === "pending")
                                    .map(c => ({ club_id: c.club_id, club_name: c.club_name, status: c.status }))}
                                onAddResume={() => setActiveView("resume")}
                                onJoinClub={() => setActiveView("club")}
                                onLeaveClub={(clubId) => { void handleClubAction("leave", clubId); }}
                                onCancelApplication={(clubId) => { void handleClubAction("cancel", clubId); }}
                                onEditResume={() => setActiveView("resume")}
                                onPreviewResume={() => setActiveView("resume-preview")}
                                onRevokeResume={() => { void handleRevokeResume(); }}
                                onLogout={() => { void handleLogout(); }}
                            />
                        </Grid.Col>
                    </Grid>
                </Grid.Col>

                <Grid.Col span={{ base: 12, md: 8.5 }}>
                    {renderRightBlock()}
                </Grid.Col>
            </Grid>
        </Container>
    );
}
