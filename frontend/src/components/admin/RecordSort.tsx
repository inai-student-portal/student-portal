"use client";
import { Select } from "@mantine/core";
import { useLocale } from "@/components/layout/LocaleProvider";
import type { AdminSort } from "@/lib/api";
export function RecordSort({ value, onChange }: { value: AdminSort; onChange: (sort: AdminSort) => void }) {
  const { msg } = useLocale();
  return <Select aria-label={msg("Сортировка")} data={[
    { value: "default", label: msg("По умолчанию") },
    { value: "newest", label: msg("Сначала новые") },
    { value: "oldest", label: msg("Сначала старые") },
  ]} value={value} onChange={v => onChange(v === "newest" || v === "oldest" ? v : "default")} allowDeselect={false} />;
}
