"use client";

import { Container, Group, Text, Title, ActionIcon } from '@mantine/core';
import { IconBrandInstagram, IconBrandYoutube } from '@tabler/icons-react';

export function Footer() {
  return (
    <footer className="bg-[#111827] text-gray-300 py-12 mt-auto" id="contacts">
      <Container size="lg">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
          
          {/* Инфо */}
          <div>
            <Title order={3} className="text-white mb-4 tracking-wider">
              INAI.KG
            </Title>
            <Text size="sm" className="mb-2 text-gray-400">
              Кыргызско-Германский институт прикладной информатики
            </Text>
            <Text size="sm" className="text-gray-400">
              Анкара 1/5, Бишкек
            </Text>
          </div>

          {/* Контакты (Сдвинут на 10px вправо на ПК) */}
          <div className="md:ml-[70px]">
            <Title order={5} className="text-white mb-4 uppercase tracking-wider text-sm">
              Контакты
            </Title>
            <Text size="sm" className="mb-2 text-gray-400">
              <a href="tel:+996500549238" className="hover:text-white transition-colors">+996 500 549 238</a>
            </Text>
            <Text size="sm" className="text-gray-400">
              <a href="mailto:info@inai.kg" className="hover:text-white transition-colors">info@inai.kg</a>
            </Text>
          </div>

          {/* Соцсети */}
          <div>
            <Title order={5} className="text-white mb-4 uppercase tracking-wider text-sm">
              Мы в соц. сетях
            </Title>
            <Group gap="sm">
              <ActionIcon 
                component="a" 
                href="https://www.instagram.com/inai.kg?igsh=aTkxbDI4bWRtM204"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram INAI"
                size="lg" variant="subtle" color="gray" radius="xl" className="hover:bg-gray-800 hover:text-pink-500"
              >
                <IconBrandInstagram size={22} stroke={1.5} />
              </ActionIcon>

              {/* Telegram and Facebook omitted until approved institutional URLs are supplied. */}
              <ActionIcon 
                component="a" 
                href="https://youtube.com/@kgfiproject3728?si=zWGQz5UaAXCes_cE"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube INAI"
                size="lg" variant="subtle" color="gray" radius="xl" className="hover:bg-gray-800 hover:text-red-500"
              >
                <IconBrandYoutube size={22} stroke={1.5} />
              </ActionIcon>
            </Group>
          </div>
          
        </div>

      </Container>
    </footer>
  );
}