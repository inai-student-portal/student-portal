"use client";
import { useEffect, useState } from "react";
import { MultiSelect, Stack, Switch } from "@mantine/core";
import { newsAPI } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";

export function RelatedNewsPicker({ value, onChange }: { value: number[] | null; onChange: (value: number[] | null) => void }) {
  const { msg } = useLocale();
  const [options, setOptions] = useState<{ value: string; label: string }[]>([]);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");
  const manual = value !== null;
  useEffect(() => {
    if (!manual) return;
    let active = true;
    const timer = setTimeout(() => {
      void newsAPI.getPublicCatalog({ limit: 25, search }).then(result => {
        if (active) {
          setOptions(previous => {
            const entries = new Map(previous.map(option => [option.value, option]));
            for (const item of result.items) entries.set(String(item.id), { value: String(item.id), label: item.title });
            return [...entries.values()];
          });
          setError(false);
        }
      }).catch(() => { if (active) setError(true); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [search, manual]);
  const selected = (value || []).map(String);
  return <Stack gap="xs">
    <Switch label={msg("Настроить «Читайте также» вручную")} checked={manual}
      onChange={e => onChange(e.currentTarget.checked ? [] : null)} />
    {manual && <MultiSelect searchable maxValues={3} label={msg("Связанные новости")}
      description={msg("До трёх опубликованных новостей. Пустой список скроет раздел.")}
      error={error ? msg("Не удалось загрузить новости.") : undefined}
      data={[...options, ...selected.filter(id => !options.some(o => o.value === id)).map(id => ({ value: id, label: '#' + id }))]}
      value={selected} searchValue={search} onSearchChange={setSearch} onChange={v => onChange(v.map(Number))} />}
  </Stack>;
}
