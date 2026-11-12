"use client";

import Link from "next/link";
import { Container, Title, Text, Button, Stack, Paper, Group } from "@mantine/core";

export default function AccountRecoveryPage() {
  return (
    <main className="min-h-screen bg-gray-50 py-20">
      <Container size="sm">
        <Paper withBorder radius="lg" p="xl">
          <Stack gap="lg">
            <Title order={1} c="#141A51">Восстановление доступа</Title>
            <Text>
              Если вы забыли пароль от аккаунта Student Portal, обратитесь
              к ответственному администратору института. Перед сбросом пароля
              сотрудник должен проверить вашу личность по правилам INAI.
            </Text>
            <Text c="dimmed" size="sm">
              Автоматическое восстановление по email пока не подключено. Никому
              не сообщайте действующий пароль, коды двухфакторной аутентификации
              или резервные коды. Администратор не должен их запрашивать.
            </Text>
            <Text c="dimmed" size="sm">
              Для сотрудников с включённой двухфакторной аутентификацией
              смена пароля не отключает второй фактор. Если утрачен и второй
              фактор, потребуется отдельная проверка службы поддержки.
            </Text>
            <Group>
              <Button component={Link} href="/contacts" color="#141A51">
                Контакты института
              </Button>
              <Button component={Link} href="/login" variant="default">
                Вернуться ко входу
              </Button>
            </Group>
          </Stack>
        </Paper>
      </Container>
    </main>
  );
}
