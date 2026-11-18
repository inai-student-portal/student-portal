"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Container, Paper, Stack, Text, Title } from "@mantine/core";
import { ChangePassword } from "@/components/profile/ChangePassword";
import { authAPI } from "@/lib/api";
import { STAFF_LOGIN, STUDENT_LOGIN, staffDestination } from "@/lib/account-navigation";

export function RequiredPasswordChange({ audience }: { audience: "student" | "staff" }) {
  const loginPath = audience === "staff" ? STAFF_LOGIN : STUDENT_LOGIN;
  const { msg } = useLocale();
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void authAPI.getMe()
      .then(user => {
        if (!active) return;
        const belongs = audience === "staff" ? !!staffDestination(user.role) : user.role === "student";
        if (belongs && user.must_change_password) setAuthorized(true);
        else setError("Для смены пароля необходимо войти в аккаунт.");
      })
      .catch(() => { if (active) setError("Для смены пароля необходимо войти в аккаунт."); });
    return () => { active = false; };
  }, [audience]);

  return (
    <main className="min-h-screen bg-gray-50 py-20">
      <Container size="lg">
        <Paper withBorder radius="lg" p="xl">
          <Stack gap="lg">
            <Title order={1} c="#141A51">{msg("Смена временного пароля")}</Title>
            <Text>
              {msg("После восстановления доступа администратором необходимо заменить временный пароль на свой. До этого остальные функции портала заблокированы. После смены потребуется войти повторно.")}
            </Text>
            {authorized ? <ChangePassword temporary loginPath={loginPath} /> : (
              <Text role={error ? "alert" : "status"} c={error ? "red" : "dimmed"}>
                {msg(error) || msg("Проверяем вашу учётную запись…")}
              </Text>
            )}
            {error && <Text component={Link} href={loginPath} c="blue">{msg("Перейти ко входу")}</Text>}
          </Stack>
        </Paper>
      </Container>
    </main>
  );
}
