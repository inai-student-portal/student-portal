"use client";

import { useEffect, useState } from "react";
import { Button, Card, Container, Group, PasswordInput, Text, TextInput, Title } from "@mantine/core";
import { mfaAPI, type MfaStatus } from "@/lib/api";
import Link from "next/link";

export default function StaffSecurityPage() {
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [otp, setOtp] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [useRecovery, setUseRecovery] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    mfaAPI.status().then(setStatus).catch(() => setError("Не удалось проверить состояние двухфакторной защиты."));
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Не удалось выполнить операцию.");
    } finally {
      setBusy(false);
    }
  }

  async function startSetup() {
    await run(async () => {
      const data = await mfaAPI.setup(password);
      setSetup(data);
      setOtp("");
      setRecoveryCodes([]);
      setPassword("");
    });
  }

  async function confirmSetup() {
    await run(async () => {
      const result = await mfaAPI.confirm(otp);
      setRecoveryCodes(result.recovery_codes);
      setSetup(null);
      setPassword("");
      setOtp("");
      setStatus({ enabled: true, pending: false, recovery_codes_remaining: result.recovery_codes.length });
      // Confirmation revokes the current session. Keep the one-time recovery
      // codes visible until the staff member deliberately navigates away.
    });
  }

  async function disable() {
    await run(async () => {
      await mfaAPI.disable(password, useRecovery
        ? { recovery_code: disableCode.trim() }
        : { otp_code: disableCode.trim() }
      );
      window.location.assign("/login");
    });
  }

  return (
    <Container size="md" py="xl">
      <Title order={1} mb="sm">Безопасность аккаунта</Title>
      <Text c="dimmed" mb="lg">
        Второй фактор защищает административный доступ, даже если пароль станет известен постороннему.
      </Text>
      {error && <Text role="alert" c="red" mb="md">{error}</Text>}
      {!status && <Text role="status">Проверка состояния защиты...</Text>}

      {status && !status.enabled && !recoveryCodes.length && (
        <Card withBorder padding="lg" radius="md">
          <Title order={3} mb="sm">Подключить двухфакторную аутентификацию</Title>
          <Text size="sm" mb="md">
            Подготовьте приложение-аутентификатор. Для настройки потребуется текущий пароль;
            вход с кодом начнёт требоваться только после подтверждения подключения.
          </Text>
          {!setup ? (
            <>
              <PasswordInput label="Текущий пароль" value={password}
                onChange={e => setPassword(e.currentTarget.value)} mb="md" />
              <Button onClick={startSetup} loading={busy} disabled={!password}>Начать подключение</Button>
            </>
          ) : (
            <>
              <Text size="sm" mb="sm">Добавьте новый аккаунт INAI Student Portal в приложении-аутентификатор.</Text>
              <Text size="sm" fw={600}>Ключ для ручного ввода (храните в секрете):</Text>
              <Text data-testid="mfa-secret" ff="monospace" style={{ wordBreak: "break-all" }} mb="sm">
                {setup.secret}
              </Text>
              <Text size="xs" c="dimmed" mb="md">
                Ключ настройки действителен 10 минут. Никому его не отправляйте.
              </Text>
              <TextInput label="6-значный код из приложения"
                value={otp} onChange={e => setOtp(e.currentTarget.value)}
                inputMode="numeric" maxLength={6} mb="md" />
              <Button onClick={confirmSetup} loading={busy} disabled={!/^\d{6}$/.test(otp)}>
                Подтвердить и включить 2FA
              </Button>
            </>
          )}
        </Card>
      )}

      {recoveryCodes.length > 0 && (
        <Card withBorder padding="lg" radius="md">
          <Title order={3} mb="sm">Сохраните резервные коды</Title>
          <Text c="red" fw={600} mb="sm">
            Эти коды показываются только один раз. Каждый код можно использовать для одного входа.
          </Text>
          <Text mb="md">Сохраните их в менеджере паролей, отдельно от устройства с приложением-аутентификатором.</Text>
          <pre aria-label="Резервные коды" style={{
            whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "#f3f4f6",
            padding: "16px", borderRadius: "8px"
          }}>{recoveryCodes.join("\n")}</pre>
          <Text size="sm" mt="md" mb="md">
            Для защиты аккаунта прежняя сессия завершена. Следующий вход потребует
            нового 6-значного кода или одного из резервных кодов.
          </Text>
          <Button component={Link} href="/login">Перейти ко входу</Button>
        </Card>
      )}

      {status?.enabled && recoveryCodes.length === 0 && (
        <Card withBorder padding="lg" radius="md">
          <Title order={3} mb="sm">2FA подключена</Title>
          <Text mb="sm">Осталось резервных кодов: {status.recovery_codes_remaining}.</Text>
          <Text c="dimmed" size="sm" mb="lg">
            Для отключения понадобятся текущий пароль и код из приложения или резервный код.
          </Text>
          <PasswordInput label="Текущий пароль" value={password}
            onChange={e => setPassword(e.currentTarget.value)} mb="md" />
          <TextInput label={useRecovery ? "Резервный код" : "6-значный код из приложения"}
            value={disableCode} onChange={e => setDisableCode(e.currentTarget.value)}
            inputMode={useRecovery ? "text" : "numeric"} mb="sm" />
          <Group mb="md">
            <Button variant="subtle" size="sm" onClick={() => {
              setUseRecovery(!useRecovery); setDisableCode("");
            }}>
              {useRecovery ? "Использовать код из приложения" : "Использовать резервный код"}
            </Button>
          </Group>
          <Button color="red" variant="light" onClick={disable} loading={busy}
            disabled={!password || !disableCode.trim()}>
            Отключить 2FA
          </Button>
        </Card>
      )}

      <Text size="sm" c="dimmed" mt="xl">
        При утрате устройства используйте резервный код. Если утрачены и устройство,
        и резервные коды, обратитесь к ответственному администратору сервера.
      </Text>
    </Container>
  );
}
