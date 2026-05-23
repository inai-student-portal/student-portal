"use client";

import { useState, useEffect } from "react";
import { Tabs, Container, Grid } from "@mantine/core";
import { ProfileCard } from "../../../components/profile/ProfileCard";
import { ProfileInfo } from "../../../components/profile/ProfileInfo";
import { ChangePassword } from "../../../components/profile/ChangePassword";
import { ProfileActions } from "../../../components/profile/ProfileActions";
import { ClubApplicationForm } from "../../../components/profile/ClubApplicationForm";
import { ResumeForm } from "../../../components/profile/ResumeForm";
import { student } from "../../../data/ProfileStudent";
import {
    getProfileState,
    setResumeStatus,
    PROFILE_EVENT,
    type ProfileState,
} from "../../../data/profileStore";

type ActiveView = "profile" | "club" | "resume";

export default function ProfilePage() {
    const [activeView, setActiveView] = useState<ActiveView>("profile");
    const [profileState, setProfileState] = useState<ProfileState>(getProfileState());

    useEffect(() => {
        setProfileState(getProfileState());
        const handleUpdate = (e: Event) => {
            setProfileState((e as CustomEvent<ProfileState>).detail);
        };
        window.addEventListener(PROFILE_EVENT, handleUpdate);
        return () => window.removeEventListener(PROFILE_EVENT, handleUpdate);
    }, []);

    const handleClubSubmit = (clubName: string) => {
        setActiveView("profile");
    };

    const handleResumeSubmit = () => {
        setResumeStatus("pending");
        setActiveView("profile");
    };

    // Формируем строку клубов для ProfileInfo
    const organizationsText = profileState.clubs.length > 0
        ? profileState.clubs.join(", ")
        : null;

    const renderRightBlock = () => {
        if (activeView === "club") {
            return (
                <ClubApplicationForm
                    onClose={() => setActiveView("profile")}
                    onSubmit={handleClubSubmit}
                />
            );
        }

        if (activeView === "resume") {
            return (
                <ResumeForm
                    onClose={() => setActiveView("profile")}
                    onSubmit={handleResumeSubmit}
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
                        padding: "20px 40px 0",
                        borderBottom: "1px solid #E9ECEF",
                        gap: "40px",
                    },
                    tab: {
                        fontSize: "18px",
                        fontWeight: 500,
                        paddingBottom: "12px",
                        backgroundColor: "transparent",
                        border: "none",
                        cursor: "pointer",
                        color: "rgba(29, 180, 173, 0.65)",
                        borderBottom: "3px solid transparent",
                        transition: "color 0.2s, border-color 0.2s",
                    },
                    panel: { padding: "30px 40px" },
                }}
            >
                <Tabs.List>
                    <Tabs.Tab value="personal_data">Личные данные</Tabs.Tab>
                    <Tabs.Tab value="change_password">Изменить пароль</Tabs.Tab>
                </Tabs.List>
                <Tabs.Panel value="personal_data">
                    <ProfileInfo {...student} organizations={organizationsText} />
                </Tabs.Panel>
                <Tabs.Panel value="change_password">
                    <ChangePassword />
                </Tabs.Panel>
            </Tabs>
        );
    };

    return (
        <Container size="xl" py="xl">
            <Grid gutter="xl">
                <Grid.Col span={{ base: 12, md: 3.5 }}>
                    <Grid gutter="md">
                        <Grid.Col span={12}>
                            <ProfileCard name={student.shortName} role={student.role} />
                        </Grid.Col>
                        <Grid.Col span={12}>
                            <ProfileActions
                                resumeStatus={profileState.resumeStatus}
                                clubStatus={profileState.clubs.length > 0 ? "member" : "none"}
                                onAddResume={() => setActiveView("resume")}
                                onJoinClub={() => setActiveView("club")}
                                onLeaveClub={() => {
                                    import("../../../data/profileStore").then(m => {
                                        profileState.clubs.forEach(c => m.leaveClub(c));
                                    });
                                }}
                                onEditResume={() => setActiveView("resume")}
                                onRevokeResume={() => setResumeStatus("none")}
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
