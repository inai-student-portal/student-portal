"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { PasswordInput, Button, SimpleGrid, Text, Stack, Group, Transition, Paper } from "@mantine/core";
import { useState } from "react";
import { IconCheck } from "@tabler/icons-react";
import { authAPI } from "@/lib/api";
import Link from "next/link";

export const ChangePassword = () => {
    const { msg } = useLocale();
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [errors, setErrors] = useState({ current: "", new: "", confirm: "" });
    const [success, setSuccess] = useState(false);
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
        setSuccess(false);
        if (validate()) {
            setLoading(true);
            try {
                await authAPI.changePassword(currentPassword, newPassword);
                setSuccess(true);
                // Password change revokes all previous sessions including this one.
                window.location.assign("/login");
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
                setTimeout(() => setSuccess(false), 3000);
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
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.currentTarget.value)}
                        error={msg(errors.current)}
                        styles={inputStyles}
                        maxLength={128}
                    />
                    <Text component={Link} href="/account-recovery" size="xs"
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
                <Transition mounted={success} transition="slide-left" duration={300} timingFunction="ease">
                    {(styles) => (
                        <Paper
                            style={{
                                ...styles,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                backgroundColor: '#F0FDF9',
                                border: '1px solid #1DB4AD',
                                borderRadius: '50px',
                                padding: '10px 18px',
                            }}
                        >
                            <IconCheck size={16} color="#1DB4AD" />
                            <Text size="sm" style={{ color: '#1DB4AD', fontWeight: 600 }}>
                                {msg("Пароль успешно изменён")}
                            </Text>
                        </Paper>
                    )}
                </Transition>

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