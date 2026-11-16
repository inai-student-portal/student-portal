"use client";

import { useEffect, useState } from 'react';
import { Container, Group, Text, Title, ActionIcon } from '@mantine/core';
import { IconBrandInstagram, IconBrandYoutube } from '@tabler/icons-react';
import { settingsAPI } from '@/lib/api';
import { useLocale } from '@/components/layout/LocaleProvider';

type PublicConfig = Record<string, string>;

function externalHttps(value: string | undefined, fallback: string): string | null {
  const url = value === undefined ? fallback : value;
  if (!url.trim()) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : null;
  } catch {
    return null;
  }
}

export function Footer() {
  const { msg, t } = useLocale();
  const [settings, setSettings] = useState<PublicConfig>({});
  useEffect(() => {
    let active = true;
    settingsAPI.getPublic()
      .then((data: Record<string, PublicConfig>) => {
        if (active) setSettings({ ...data.general, ...data.contacts, ...data.social });
      })
      .catch(() => {
        // Keep the institution's current contact fallback available offline.
      });
    return () => { active = false; };
  }, []);

  const phone = settings.contact_phone || '+996 500 549 238';
  const emailCandidate = settings.contact_email || 'info@inai.kg';
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailCandidate)
    ? emailCandidate : 'info@inai.kg';
  const instagram = externalHttps(
    settings.instagram_url,
    'https://www.instagram.com/inai.kg?igsh=aTkxbDI4bWRtM204',
  );
  const youtube = externalHttps(
    settings.youtube_url,
    'https://youtube.com/@kgfiproject3728?si=zWGQz5UaAXCes_cE',
  );

  return (
    <footer className="bg-[#111827] text-gray-300 py-10 sm:py-12 mt-auto" id="contacts">
      <Container size="lg">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-10 mb-8">
          <div>
            <Title order={3} className="text-white mb-4 tracking-wider">
              {settings.site_name || 'INAI.KG'}
            </Title>
            <Text size="sm" className="mb-2 text-gray-400">
              {settings.site_description || t('institute')}
            </Text>
            <Text size="sm" className="text-gray-400">
              {settings.contact_address || msg("Анкара 1/5, Бишкек")}
            </Text>
          </div>
          <div className="md:ml-[70px]">
            <Title order={5} className="text-white mb-4 uppercase tracking-wider text-sm">
              {t('contacts')}
            </Title>
            <Text size="sm" className="mb-2 text-gray-400">
              <a href={'tel:' + phone.replace(/[^\d+]/g, '')} className="hover:text-white transition-colors">
                {phone}
              </a>
            </Text>
            <Text size="sm" className="text-gray-400">
              <a href={'mailto:' + email} className="hover:text-white transition-colors">{email}</a>
            </Text>
          </div>
          <div>
            <Title order={5} className="text-white mb-4 uppercase tracking-wider text-sm">
              {t('footerSocial')}
            </Title>
            <Group gap="sm">
              {instagram && (
                <ActionIcon component="a" href={instagram} target="_blank"
                  rel="noopener noreferrer" aria-label="Instagram INAI"
                  size="lg" variant="subtle" color="gray" radius="xl"
                  className="hover:bg-gray-800 hover:text-pink-500">
                  <IconBrandInstagram size={22} stroke={1.5} />
                </ActionIcon>
              )}
              {youtube && (
                <ActionIcon component="a" href={youtube} target="_blank"
                  rel="noopener noreferrer" aria-label="YouTube INAI"
                  size="lg" variant="subtle" color="gray" radius="xl"
                  className="hover:bg-gray-800 hover:text-red-500">
                  <IconBrandYoutube size={22} stroke={1.5} />
                </ActionIcon>
              )}
            </Group>
          </div>
        </div>
      </Container>
    </footer>
  );
}
