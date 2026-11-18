"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { PasswordInput, Button, SimpleGrid, Text, Stack, Group } from "@mantine/core";
import { useState } from "react";
import { authAPI } from "@/lib/api";
import { PASSWORD_CHANGED_NOTICE, STAFF_ACCOUNT_RECOVERY, STUDENT_ACCOUNT_RECOVERY, STAFF_LOGIN, STUDENT_LOGIN, readClubReturnPath, withClubReturnPath } from "@/lib/account-navigation";
import Link from "next/link";

export const ChangePassword = ({ temporary = false, loginPath = STUDENT_LOGIN }: {
    temporary?: boolean;
    loginPath?: typeof STAFF_LOGIN | typeof STUDENT_LOGIN;
}) => {
    const { msg } = useLocale();
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [errors, setErrors] = useState({ current: "", new: "", confirm: "" });
    const [loading, setLoading] = useState(false);

    const inputStyles = {
        label: { marginBottom: '6px', fontSize: '15px', fontWeight: 600, color: '#1A1A1A' },
        input: {
            height: '45px',
            borderRadius: '15px',
            backgroundColor: '#F8F9FA',
            border: '1px solid #E9ECEF'
        }
    };

    const validate = () => {
        const newErrors = { current: "", new: "", confirm: "" };
        let isValid = true;

        if (!currentPassword) {
            newErrors.current = "Введите текущий пароль";
            isValid = false;
        }

        if (!newPassword) {
            newErrors.new = "Введите новый пароль";
            isValid = false;
        } else if (newPassword.length < 12) {
            newErrors.new = "Минимум 12 символов";
            isValid = false;
        } else if (newPassword.length > 72 || new TextEncoder().encode(newPassword).length > 72) {
            newErrors.new = "Максимум 72 байта UTF-8";
            isValid = false;
        } else if (newPassword === currentPassword) {
            newErrors.new = "Новый пароль должен отличаться от текущего";
            isValid = false;
        }

        if (!confirmPassword) {
            newErrors.confirm = "Подтвердите новый пароль";
            isValid = false;
        } else if (newPassword !== confirmPassword) {
            newErrors.confirm = "Пароли не совпадают";
            isValid = false;
        }

        setErrors(newErrors);
        return isValid;
    };

    const handleSubmit = async () => {
        if (validate()) {
            setLoading(true);
            try {
                await authAPI.changePassword(currentPassword, newPassword);
                try {
                    sessionStorage.setItem(PASSWORD_CHANGED_NOTICE, "1");
                } catch { /* Renewal must not depend on browser storage. */ }
                // All previous sessions, including this one, are revoked.
                const next = temporary && loginPath === STUDENT_LOGIN ? readClubReturnPath(window.location.search) : null;
                window.location.replace(withClubReturnPath(loginPath, next));
            } catch (error: any) {
                setErrors({ ...errors, current: error.message || "Неверный текущий пароль" });
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <Stack gap={25}>
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="lg">
                <Stack gap={4}>
                    <PasswordInput visibilityToggleButtonProps={{ "aria-label": msg("Показать или скрыть пароль") }}
                        label={msg("Введите текущий пароль")}
                        description={temporary ? msg("Используйте временный пароль, с которым вы только что вошли.") : undefined}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.currentTarget.value)}
                        error={msg(errors.current)}
                        styles={inputStyles}
                        maxLength={128}
                    />
                    <Text component={Link} href={loginPath === STAFF_LOGIN ? STAFF_ACCOUNT_RECOVERY : STUDENT_ACCOUNT_RECOVERY} size="xs"
                        style={{ color: '#141A51', fontWeight: 600 }}>
                        {msg("Забыли пароль?")}
                    </Text>
                </Stack>

                <Stack gap={4}>
                    <PasswordInput visibilityToggleButtonProps={{ "aria-label": msg("Показать или скрыть пароль") }}
                        label={msg("Введите новый пароль")}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.currentTarget.value)}
                        error={msg(errors.new)}
                        styles={inputStyles}
                        maxLength={72}
                    />
                    <Text size="xs" c="dimmed">{msg("Минимум 12 символов, максимум 72 байта.")}</Text>
                </Stack>

                <PasswordInput visibilityToggleButtonProps={{ "aria-label": msg("Показать или скрыть пароль") }}
                    label={msg("Подтвердите пароль")}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.currentTarget.value)}
                    error={msg(errors.confirm)}
                    styles={inputStyles}
                    maxLength={128}
                />
            </SimpleGrid>

            <Group justify="flex-end" align="center" gap="md">
                <Button
                    radius="xl"
                    size="md"
                    px={40}
                    style={{ backgroundColor: '#1DB4AD', height: '48px', fontSize: '16px' }}
                    onClick={handleSubmit}
                    loading={loading}
                    disabled={loading}
                >
                    {msg("Изменить пароль")}
                </Button>
            </Group>
        </Stack>
    );
};