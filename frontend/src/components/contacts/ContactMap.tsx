"use client";

import { useLocale } from "@/components/layout/LocaleProvider";

export function ContactMap({ address }: { address: string }) {
    const { msg } = useLocale();
    return (
        <div className="w-full h-full min-h-[500px] rounded-2xl overflow-hidden shadow-lg border border-gray-100 relative">
            <iframe title={msg("Расположение INAI на карте")}
                src={"https://yandex.ru/map-widget/v1/?" + new URLSearchParams({ mode: "search", text: address, z: "17" })}
                width="100%" 
                height="100%" 
                style={{ border: 0, minHeight: '500px' }}
                allowFullScreen
                loading="lazy"
            ></iframe>
        </div>
    );
}
