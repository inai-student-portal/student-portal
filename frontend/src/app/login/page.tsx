"use client";

import { TextInput, PasswordInput, Button, Stack, Text } from "@mantine/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authAPI } from "@/lib/api";


export default function LoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const inputStyles = {
        input: {
            height: "52px",
            borderRadius: "12px",
            backgroundColor: "#fff",
            border: "1px solid #E9ECEF",
            fontSize: "15px",
        },
    };

    const handleLogin = async () => {
        setError("");
        setLoading(true);

        try {
            await authAPI.login(email, password);

            // Get user info to check role
            const userInfo = await authAPI.getMe();

            // Redirect based on role
            if (userInfo.role === "admin" || userInfo.role === "superadmin") {
                router.push("/admin/dashboard");
            } else if (userInfo.role === "news_editor") {
                router.push("/admin/news");
            } else if (userInfo.role === "events_editor") {
                router.push("/admin/events");
            } else if (userInfo.role === "resume_moderator") {
                router.push("/admin/resumes");
            } else {
                router.push("/students/profile");
            }
        } catch (err: any) {
            setError(err.message || "Неверный email или пароль");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            id="login-page"
            style={{
                minHeight: "100vh",
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "center",
                padding: "180px 20px",
            }}
        >
            <div
                style={{
                    backgroundColor: "#fff",
                    borderRadius: "20px",
                    padding: "48px 52px",
                    width: "100%",
                    maxWidth: "460px",
                    boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                }}
            >
                <Stack align="center" gap="xs" mb="xl">
                    <div
                        style={{
                            fontSize: "22px",
                            fontWeight: 700,
                            color: "#141A51",
                            marginTop: "8px",
                        }}
                    >
                        Вход в аккаунт INAI
                    </div>
                </Stack>

                <Stack gap="md">
                    {error && (
                        <Text c="red" size="sm" ta="center">
                            {error}
                        </Text>
                    )}
                    <TextInput
                        placeholder="E-mail"
                        value={email}
                        onChange={(e) => setEmail(e.currentTarget.value)}
                        styles={inputStyles}
                        disabled={loading}
                    />
                    <PasswordInput
                        placeholder="Пароль"
                        value={password}
                        onChange={(e) => setPassword(e.currentTarget.value)}
                        styles={{ input: inputStyles.input }}
                        disabled={loading}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !loading) {
                                handleLogin();
                            }
                        }}
                    />
                    <Button
                        fullWidth
                        radius="xl"
                        mt="sm"
                        style={{
                            backgroundColor: "#141A51",
                            height: "52px",
                            fontSize: "16px",
                            fontWeight: 600,
                        }}
                        onClick={handleLogin}
                        loading={loading}
                    >
                        Войти
                    </Button>
                </Stack>
            </div>
        </div>
    );
}