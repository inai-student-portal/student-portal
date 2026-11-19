"use client";
import { Select } from "@mantine/core";
import { IconBook, IconClock, IconSchool, IconSettings, IconCertificate, IconFileCertificate, IconStar } from "@tabler/icons-react";
import { useLocale } from "@/components/layout/LocaleProvider";

export const programIcons = { school: IconSchool, book: IconBook, time: IconClock,
  settings: IconSettings, diploma: IconCertificate, certificate: IconFileCertificate, star: IconStar };

export function ProgramFeatureIcon({ value, size = 32 }: { value?: string; size?: number }) {
  const Icon = value && Object.hasOwn(programIcons, value)
    ? programIcons[value as keyof typeof programIcons] : IconSchool;
  return <Icon size={size} color="#20B2AA" stroke={1.5} />;
}
export function ProgramIconPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { msg } = useLocale();
  const labels = { school: "Образование", book: "Книга", time: "Время", settings: "Настройки",
    diploma: "Диплом", certificate: "Сертификат", star: "Звезда" };
  return <Select label={msg("Иконка")} placeholder={msg("Выберите иконку")}
    value={Object.hasOwn(programIcons, value) ? value : null}
    onChange={value => onChange(value || "")}
    leftSection={<ProgramFeatureIcon value={value} size={17} />}
    data={Object.entries(labels).map(([value, label]) => ({ value, label: msg(label) }))} />;
}
