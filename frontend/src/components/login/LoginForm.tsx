"use client";

import { LocalePicker } from "@/components/layout/LocalePicker";
import { useLocale } from "@/components/layout/LocaleProvider";
import { TextInput, PasswordInput, Button, Stack, Text } from "@mantine/core";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authAPI } from "@/lib/api";
import {
    staffDestination, PASSWORD_CHANGED_NOTICE, readClubReturnPath, withClubReturnPath,
    STAFF_ACCOUNT_RECOVERY, STUDENT_ACCOUNT_RECOVERY,
    STAFF_PASSWORD_CHANGE, STUDENT_PASSWORD_CHANGE, STUDENT_PROFILE,
} from "@/lib/account-navigation";
import Link from "next/link";


export function LoginForm({ audience }: { audience: "student" | "staff" }) {
    const { msg, locale } = useLocale();
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [twoFactorRequired, setTwoFactorRequired] = useState(false);
    const [useRecovery, setUseRecovery] = useState(false);
    const [otpCode, setOtpCode] = useState("");
    const [recoveryCode, setRecoveryCode] = useState("");
    const [passwordChanged, setPasswordChanged] = useState(false);

    useEffect(() => {
        try {
            if (sessionStorage.getItem(PASSWORD_CHANGED_NOTICE) === "1") {
                setPasswordChanged(true);
                sessionStorage.removeItem(PASSWORD_CHANGED_NOTICE);
            }
        } catch { /* Sign-in still works when storage is blocked. */ }
    }, []);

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
        if (loading) return;
        setError("");
        setLoading(true);

        try {
            await authAPI.login(email, password,
                twoFactorRequired
                    ? (useRecovery ? { recovery_code: recoveryCode.trim() } : { otp_code: otpCode.trim() })
                    : undefined,
                audience,
            );

            // Get user info to check role
            const userInfo = await authAPI.getMe();

            const target = audience === "staff" ? staffDestination(userInfo.role)
                : userInfo.role === "student" ? STUDENT_PROFILE : null;
            if (!target) {
                setError("Неверный email или пароль.");
                return;
            }

            const next = audience === "student" ? readClubReturnPath(window.location.search) : null;
            if (userInfo.must_change_password) {
                router.replace(withClubReturnPath(
                    audience === "staff" ? STAFF_PASSWORD_CHANGE : STUDENT_PASSWORD_CHANGE, next,
                ));
                return;
            }

            router.replace(next ?? target);
        } catch (err: any) {
            if (typeof err.message === "string" && err.message.includes("Two-factor code required")) {
                setTwoFactorRequired(true);
                setError("Введите код из приложения-аутентификатора или резервный код.");
            } else {
                setError(err.message || "Не удалось выполнить вход");
            }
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
                alignItems: "center",
                justifyContent: "center",
                padding: "24px 16px",
            }}
        >
            <div
                style={{
                    backgroundColor: "#fff",
                    borderRadius: "20px",
                    padding: "clamp(24px, 4vw, 48px)",
                    width: "100%",
                    maxWidth: "460px",
                    boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                }}
            >
                <Stack align="center" gap="xs" mb="xl">
                    <LocalePicker />
                    <div
                        style={{
                            fontSize: "22px",
                            fontWeight: 700,
                            color: "#141A51",
                            marginTop: "8px",
                        }}
                    >
                        {audience === "staff" ? msg("Вход для сотрудников") : msg("Вход в кабинет студента")}
                    </div>
                </Stack>

                <form onSubmit={(event) => { event.preventDefault(); void handleLogin(); }}>
                <Stack gap="md">
                    {passwordChanged && (
                        <Text c="teal" size="sm" ta="center" role="status">
                            {msg("Пароль изменён. Войдите с новым паролем.")}
                        </Text>
                    )}
                    {error && (
                        <Text c="red" size="sm" ta="center" role="alert">
                            {msg(error)}
                        </Text>
                    )}
                    <TextInput
                        label={msg("Электронная почта")}
                        type="email"
                        name="email"
                        autoComplete="username"
                        required
                        placeholder={locale === "ru" ? "E-mail" : msg("Электронная почта")}
                        value={email}
                        onChange={(e) => setEmail(e.currentTarget.value)}
                        styles={inputStyles}
                        disabled={loading}
                    />
                    <PasswordInput visibilityToggleButtonProps={{ "aria-label": msg("Показать или скрыть пароль") }}
                        label={msg("Пароль")}
                        name="password"
                        autoComplete="current-password"
                        required
                        placeholder={msg("Пароль")}
                        value={password}
                        onChange={(e) => setPassword(e.currentTarget.value)}
                        styles={{ input: inputStyles.input }}
                        disabled={loading}
                    />
                    {twoFactorRequired && (
                        <>
                            <Text size="sm" c="dimmed">
                                {msg("Для этого аккаунта включена двухфакторная аутентификация.")}
                            </Text>
                            {useRecovery ? (
                                <TextInput
                                    label={msg("Одноразовый резервный код")}
                                    placeholder="XXXX-XXXX-XXXX-XXXX"
                                    value={recoveryCode}
                                    onChange={(e) => setRecoveryCode(e.currentTarget.value)}
                                    disabled={loading}
                                    autoComplete="one-time-code"
                                />
                            ) : (
                                <TextInput
                                    label={msg("Код из приложения")}
                                    placeholder={msg("6 цифр")}
                                    value={otpCode}
                                    onChange={(e) => setOtpCode(e.currentTarget.value)}
                                    disabled={loading}
                                    maxLength={6}
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                />
                            )}
                            <Button variant="subtle" size="xs" disabled={loading}
                                onClick={() => setUseRecovery(!useRecovery)}>
                                {useRecovery ? msg("Использовать код из приложения") : msg("Использовать резервный код")}
                            </Button>
                        </>
                    )}
                    <Text component={Link} href={audience === "staff" ? STAFF_ACCOUNT_RECOVERY : STUDENT_ACCOUNT_RECOVERY} ta="right" size="sm" c="#141A51" fw={600}>
                        {msg("Забыли пароль?")}
                    </Text>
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
                        type="submit"
                        loading={loading}
                    >
                        {msg("Войти")}
                    </Button>
                </Stack>
                </form>
            </div>
        </div>
    );
}