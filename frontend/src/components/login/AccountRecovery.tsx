"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import Link from "next/link";
import { STAFF_LOGIN, STUDENT_LOGIN } from "@/lib/account-navigation";
import { Container, Title, Text, Button, Stack, Paper, Group } from "@mantine/core";

export function AccountRecovery({ audience }: { audience: "student" | "staff" }) {
  const { msg } = useLocale();
  return (
    <main className="min-h-screen bg-gray-50 py-20">
      <Container size="sm">
        <Paper withBorder radius="lg" p="xl">
          <Stack gap="lg">
            <Title order={1} c="#141A51">{msg("Восстановление доступа")}</Title>
            <Text>
              {msg("Если вы забыли пароль от аккаунта Student Portal, обратитесь к ответственному администратору института. Перед сбросом пароля сотрудник должен проверить вашу личность по правилам INAI.")}
            </Text>
            <Text c="dimmed" size="sm">
              {msg("Автоматическое восстановление по email пока не подключено. Никому не сообщайте действующий пароль, коды двухфакторной аутентификации или резервные коды. Администратор не должен их запрашивать.")}
            </Text>
            <Text c="dimmed" size="sm">
              {msg("Для сотрудников с включённой двухфакторной аутентификацией смена пароля не отключает второй фактор. Если утрачен и второй фактор, потребуется отдельная проверка службы поддержки.")}
            </Text>
            <Group>
              <Button component={Link} href="/contacts" color="#141A51">
                {msg("Контакты института")}
              </Button>
              <Button component={Link} href={audience === "staff" ? STAFF_LOGIN : STUDENT_LOGIN} variant="default">
                {msg("Вернуться ко входу")}
              </Button>
            </Group>
          </Stack>
        </Paper>
      </Container>
    </main>
  );
}
