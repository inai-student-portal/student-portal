"use client";
import { useEffect, useState } from "react";
import { Select } from "@mantine/core";
import { teachersAPI } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";

export function StaffPicker({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  const { msg } = useLocale();
  const [staff, setStaff] = useState<{ value: string; label: string }[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void teachersAPI.getPublic().then((rows: { id: number; full_name: string }[]) => {
      if (active) setStaff(rows.map(row => ({ value: String(row.id), label: row.full_name })));
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  const selected = value == null ? null : String(value);
  const options = selected && !staff.some(p => p.value === selected)
    ? [...staff, { value: selected, label: '#' + selected }] : staff;
  return <Select label={msg("Связать с сотрудником из органиграммы")} data={options}
    value={selected} onChange={id => onChange(id ? Number(id) : null)} searchable clearable
    error={error ? msg("Не удалось загрузить органиграмму.") : undefined} />;
}
