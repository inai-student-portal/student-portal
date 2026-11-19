"use client";
import { useEffect, useState } from "react";
import { Select } from "@mantine/core";
import { adminAPI } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";

export function DirectionSelect({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const { msg } = useLocale();
  const [directions, setDirections] = useState<string[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void adminAPI.getDirections().then(rows => { if (active) setDirections(rows); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  const options = value && !directions.includes(value) ? [value, ...directions] : directions;
  return <Select label={msg("Направление")} description={msg("Выберите из учебных программ.")} data={options}
    value={value || null} onChange={value => onChange(value || "")} searchable clearable disabled={disabled}
    error={error ? msg("Не удалось загрузить направления.") : undefined} />;
}
