"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState } from "react";
import { Button, Card, Container, Group, PasswordInput, Text, TextInput, Title } from "@mantine/core";
import { mfaAPI, type MfaStatus } from "@/lib/api";
import Link from "next/link";

export default function StaffSecurityPage() {
  const { msg } = useLocale();
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [otp, setOtp] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [useRecovery, setUseRecovery] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [checkError, setCheckError] = useState(false);
  const [checkAttempt, setCheckAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    mfaAPI.status().then(value => { if (active) setStatus(value); })
      .catch(() => { if (active) setCheckError(true); });
    return () => { active = false; };
  }, [checkAttempt]);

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
      window.location.assign("/admin/login");
    });
  }

  return (
    <Container size="md" py="xl">
      <Title order={1} mb="sm">{msg("Безопасность аккаунта")}</Title>
      <Text c="dimmed" mb="lg">
        {msg("Второй фактор защищает административный доступ, даже если пароль станет известен постороннему.")}
      </Text>
      {error && <Text role="alert" c="red" mb="md">{msg(error)}</Text>}
      {!status && checkError && <div role="alert">
        <Text c="red">{msg("Не удалось проверить состояние двухфакторной защиты.")}</Text>
        <Button onClick={() => { setCheckError(false); setCheckAttempt(x => x + 1); }}>{msg("Повторить загрузку")}</Button>
      </div>}
      {!status && !checkError && <Text role="status">{msg("Проверка состояния защиты...")}</Text>}

      {status && !status.enabled && !recoveryCodes.length && (
        <Card withBorder padding="lg" radius="md">
          <Title order={3} mb="sm">{msg("Подключить двухфакторную аутентификацию")}</Title>
          <Text size="sm" mb="md">
            {msg("Подготовьте приложение-аутентификатор. Для настройки потребуется текущий пароль; вход с кодом начнёт требоваться только после подтверждения подключения.")}
          </Text>
          {!setup ? (
            <>
              <PasswordInput visibilityToggleButtonProps={{ "aria-label": msg("Показать или скрыть пароль") }} label={msg("Текущий пароль")} value={password}
                onChange={e => setPassword(e.currentTarget.value)} mb="md" />
              <Button onClick={startSetup} loading={busy} disabled={!password}>{msg("Начать подключение")}</Button>
            </>
          ) : (
            <>
              <Text size="sm" mb="sm">{msg("Добавьте новый аккаунт INAI Student Portal в приложении-аутентификатор.")}</Text>
              <Text size="sm" fw={600}>{msg("Ключ для ручного ввода (храните в секрете):")}</Text>
              <Text data-testid="mfa-secret" ff="monospace" style={{ wordBreak: "break-all" }} mb="sm">
                {setup.secret}
              </Text>
              <Text size="xs" c="dimmed" mb="md">
                {msg("Ключ настройки действителен 10 минут. Никому его не отправляйте.")}
              </Text>
              <TextInput label={msg("6-значный код из приложения")}
                value={otp} onChange={e => setOtp(e.currentTarget.value)}
                inputMode="numeric" maxLength={6} mb="md" />
              <Button onClick={confirmSetup} loading={busy} disabled={!/^\d{6}$/.test(otp)}>
                {msg("Подтвердить и включить 2FA")}
              </Button>
            </>
          )}
        </Card>
      )}

      {recoveryCodes.length > 0 && (
        <Card withBorder padding="lg" radius="md">
          <Title order={3} mb="sm">{msg("Сохраните резервные коды")}</Title>
          <Text c="red" fw={600} mb="sm">
            {msg("Эти коды показываются только один раз. Каждый код можно использовать для одного входа.")}
          </Text>
          <Text mb="md">{msg("Сохраните их в менеджере паролей, отдельно от устройства с приложением-аутентификатором.")}</Text>
          <pre aria-label={msg("Резервные коды")} style={{
            whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "#f3f4f6",
            padding: "16px", borderRadius: "8px"
          }}>{recoveryCodes.join("\n")}</pre>
          <Text size="sm" mt="md" mb="md">
            {msg("Для защиты аккаунта прежняя сессия завершена. Следующий вход потребует нового 6-значного кода или одного из резервных кодов.")}
          </Text>
          <Button component={Link} href="/admin/login">{msg("Перейти ко входу")}</Button>
        </Card>
      )}

      {status?.enabled && recoveryCodes.length === 0 && (
        <Card withBorder padding="lg" radius="md">
          <Title order={3} mb="sm">{msg("2FA подключена")}</Title>
          <Text mb="sm">{msg("Осталось резервных кодов:") + " "}{status.recovery_codes_remaining}.</Text>
          <Text c="dimmed" size="sm" mb="lg">
            {msg("Для отключения понадобятся текущий пароль и код из приложения или резервный код.")}
          </Text>
          <PasswordInput visibilityToggleButtonProps={{ "aria-label": msg("Показать или скрыть пароль") }} label={msg("Текущий пароль")} value={password}
            onChange={e => setPassword(e.currentTarget.value)} mb="md" />
          <TextInput label={useRecovery ? msg("Резервный код") : msg("6-значный код из приложения")}
            value={disableCode} onChange={e => setDisableCode(e.currentTarget.value)}
            inputMode={useRecovery ? "text" : "numeric"} mb="sm" />
          <Group mb="md">
            <Button variant="subtle" size="sm" onClick={() => {
              setUseRecovery(!useRecovery); setDisableCode("");
            }}>
              {useRecovery ? msg("Использовать код из приложения") : msg("Использовать резервный код")}
            </Button>
          </Group>
          <Button color="red" variant="light" onClick={disable} loading={busy}
            disabled={!password || !disableCode.trim()}>
            {msg("Отключить 2FA")}
          </Button>
        </Card>
      )}

      <Text size="sm" c="dimmed" mt="xl">
        {msg("При утрате устройства используйте резервный код. Если утрачены и устройство, и резервные коды, обратитесь к ответственному администратору сервера.")}
      </Text>
    </Container>
  );
}
