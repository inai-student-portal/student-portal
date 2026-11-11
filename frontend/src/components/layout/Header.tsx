"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Group, Burger, Drawer, UnstyledButton, TextInput, Menu, Divider, Stack } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconSearch, IconChevronDown, IconExternalLink } from '@tabler/icons-react';
import Image from 'next/image';
import Link from 'next/link';
import { pagesAPI } from '@/lib/api';

const links = [
    { link: '/', label: 'Главная', hasDropdown: false },
    {
        link: '/about',
        label: 'О нас',
        hasDropdown: true,
        menuLocation: 'about',
        sublinks: [
            { label: 'О нас', link: '/about' },
            { label: 'Органиграмма', link: '/about/organigram' },
            { label: 'Нормативные документы', link: '/about/documents' },
            { label: 'Международное сотрудничество', link: '/about/international' },
            { label: 'Наши партнеры', link: '/about/partners' },
        ]
    },
    {
        link: '/applicants',
        label: 'Абитуриентам',
        hasDropdown: true,
        menuLocation: 'applicants',
        sublinks: [
            { label: 'Учебные программы', link: '/applicants/programs' },
            // Добавили Каталог дисциплин сюда:
            { label: 'Каталог дисциплин', link: '/applicants/catalog' },
            { label: 'Правила приема студентов', link: '/applicants/rules' },
            { label: 'Стипендия DAAD', link: '/applicants/daad' },
        ]
    },
    {
        link: '/students',
        label: 'Студентам',
        hasDropdown: true,
        isSpecialStudents: true,
        menuLocation: 'students',
    },
    {
        link: '/alumni',
        label: 'Выпускникам',
        hasDropdown: true,
        menuLocation: 'alumni',
        sublinks: [
            { label: 'Ассоциация выпускников', link: '/alumni/association' },
            { label: 'Нормативные документы Ассоциации', link: '/alumni/docs' },
            { label: 'Мероприятия', link: '/alumni/events' },
        ]
    },
    { link: '/contacts', label: 'Контакты', hasDropdown: false },
];

export function Header() {
    const [opened, { toggle, close }] = useDisclosure(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [dynamicPages, setDynamicPages] = useState<any[]>([]);
    const router = useRouter();

    useEffect(() => {
        loadMenuPages();
    }, []);

    async function loadMenuPages() {
        try {
            const pages = await pagesAPI.getMenuPages();
            setDynamicPages(pages);
        } catch (error) {
            console.error('Failed to load menu pages:', error);
        }
    }

    const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && searchQuery.trim() !== '') {
            router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
            close();
            setSearchQuery('');
        }
    };

    const getDynamicPagesForLocation = (location: string) => {
        return dynamicPages
            .filter(page => page.menu_location === location)
            .sort((a, b) => a.menu_order - b.menu_order);
    };

    const StudentsDropdown = () => (
        <div style={{ display: "flex", minWidth: "580px", padding: "8px" }}>

            {/* Левая колонка: Личный профиль + Учебный процесс */}
            <div style={{ flex: 1 }}>
                <Menu.Item
                    component="a"
                    href="/students/profile"
                    style={{ fontWeight: 700, color: "#1A235E", marginBottom: "4px" }}
                >
                    Личный профиль
                </Menu.Item>
                <Divider label="Учебный процесс" labelPosition="left" my="xs" />
                <Menu.Item component="a" href="/students/documents">Документы и формы</Menu.Item>
                <Menu.Item component="a" href="/students/daad">ДААД стипендии</Menu.Item>
                <Menu.Item component="a" href="/students/schedule">График учебного процесса</Menu.Item>
                <Menu.Item component="a" href="/students/exams">График сессии</Menu.Item>
                <Menu.Item component="a" href="/students/projects">График защиты курсовых проектов</Menu.Item>
                <Menu.Item
                    component="a"
                    href="https://lms.inai.kg/Account/Login?ReturnUrl=%2FStudentProfiles"
                    target="_blank"
                    rightSection={<IconExternalLink size={14} />}
                    style={{ fontWeight: 600, color: "#e67700" }}
                >
                    Ebilim
                </Menu.Item>
                <Menu.Item component="a" href="/students/rating">Рейтинг студентов</Menu.Item>
                <Menu.Item component="a" href="/students/resumes">Резюме студентов</Menu.Item>
            </div>

            {/* Вертикальный разделитель */}
            <div style={{ width: "1px", backgroundColor: "#e9ecef", margin: "4px 8px", alignSelf: "stretch" }} />

            {/* Правая колонка: Студенческая жизнь + Выпускникам */}
            <div style={{ flex: 1 }}>
                <Divider label="Студенческая жизнь" labelPosition="left" my="xs" />
                <Menu.Item component="a" href="/students/senate">Студенческий сенат</Menu.Item>
                <Menu.Item component="a" href="/students/incubator">Бизнес инкубатор при КГИПИ</Menu.Item>

                <Divider label="Выпускникам" labelPosition="left" my="xs" />
                <Menu.Item component="a" href="/students/seniors?tab=bachelor">Выпускникам 4-курса</Menu.Item>
                <Menu.Item component="a" href="/students/seniors?tab=master">Выпускникам магистратуры</Menu.Item>

                {getDynamicPagesForLocation('students').length > 0 && (
                    <>
                        <Divider label="Страницы" labelPosition="left" my="xs" />
                        {getDynamicPagesForLocation('students').map(page => (
                            <Menu.Item
                                key={page.id}
                                component="a"
                                href={`/pages/${encodeURIComponent(page.slug)}`}
                            >
                                {page.title}
                            </Menu.Item>
                        ))}
                    </>
                )}
            </div>

        </div>
    );



    return (
        <header className="pt-4 px-4 md:px-6 bg-gray-50">
            <div className="max-w-7xl mx-auto bg-white border border-gray-200 rounded-xl shadow-sm">

                <div className="flex items-center justify-between py-3 px-6">
                    <Link href="/" className="flex items-center">
                        <Image
                            src="/logo/inai-logo.svg"
                            alt="INAI.KG"
                            width={200}
                            height={50}
                            priority
                            style={{ height: 'auto' }}
                        />
                    </Link>

                    <Group gap="sm" className="hidden md:flex">
                        <TextInput
                            placeholder="Поиск по сайту"
                            leftSection={<IconSearch size={16} stroke={1.5} />}
                            radius="md"
                            size="sm"
                            variant="filled"
                            className="w-64"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.currentTarget.value)}
                            onKeyDown={handleSearch}
                        />
                        <Menu shadow="md" width={100} position="bottom-end">
                            <Menu.Target>
                                <UnstyledButton className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-gray-100 hover:bg-gray-200 transition-colors text-sm font-medium text-gray-700">
                                    РУ <IconChevronDown size={14} stroke={1.5} />
                                </UnstyledButton>
                            </Menu.Target>
                            <Menu.Dropdown>
                                <Menu.Item>KG</Menu.Item>
                                <Menu.Item>EN</Menu.Item>
                                <Menu.Item>DE</Menu.Item>
                            </Menu.Dropdown>
                        </Menu>
                    </Group>

                    <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" />
                </div>

                <Divider color="gray.2" />

                {/* Навигация */}
                <div className="hidden md:flex justify-center gap-8 py-3 px-6">
                    {links.map((link) => (
                        link.hasDropdown ? (
                            <Menu
                                key={link.label}
                                trigger="hover"
                                shadow="md"
                                position={link.isSpecialStudents ? "bottom" : "bottom-start"}
                                offset={14}
                                width={link.isSpecialStudents ? 580 : 260}
                                withinPortal
                            >
                                <Menu.Target>
                                    <UnstyledButton className="relative group flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-[#1A235E] transition-colors py-1 cursor-default">
                                        {link.label} <IconChevronDown size={14} stroke={2} className="text-gray-400 group-hover:text-[#1A235E] transition-colors" />
                                        <span className="absolute left-0 bottom-[-6px] w-full h-[2px] bg-[#1A235E] scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-center"></span>
                                    </UnstyledButton>
                                </Menu.Target>

                                <Menu.Dropdown className="border-gray-100 shadow-xl rounded-lg p-2">
                                    {link.isSpecialStudents ? (
                                        <StudentsDropdown />
                                    ) : (
                                        <>
                                            {link.sublinks?.map((sub) => (
                                                <Menu.Item
                                                    key={sub.label}
                                                    component="a"
                                                    href={sub.link}
                                                    className="text-sm py-2.5 px-4 rounded-md"
                                                >
                                                    {sub.label}
                                                </Menu.Item>
                                            ))}
                                            {link.menuLocation && getDynamicPagesForLocation(link.menuLocation).length > 0 && (
                                                <>
                                                    {link.sublinks && link.sublinks.length > 0 && <Divider my="xs" />}
                                                    {getDynamicPagesForLocation(link.menuLocation).map((page) => (
                                                        <Menu.Item
                                                            key={page.id}
                                                            component="a"
                                                            href={`/pages/${page.slug}`}
                                                            className="text-sm py-2.5 px-4 rounded-md"
                                                        >
                                                            {page.title}
                                                        </Menu.Item>
                                                    ))}
                                                </>
                                            )}
                                        </>
                                    )}
                                </Menu.Dropdown>
                            </Menu>
                        ) : (
                            <UnstyledButton
                                key={link.label}
                                component="a"
                                href={link.link}
                                className="relative group text-sm font-medium text-gray-700 hover:text-[#1A235E] transition-colors py-1"
                            >
                                {link.label}
                                <span className="absolute left-0 bottom-[-6px] w-full h-[2px] bg-[#1A235E] scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-center"></span>
                            </UnstyledButton>
                        )
                    ))}
                </div>
            </div>

            {/* Мобильное меню */}
            <Drawer
                opened={opened}
                onClose={close}
                size="xs"
                padding="md"
                hiddenFrom="md"
                title="Меню"
                zIndex={1000000}
            >
                <Stack gap="sm">
                    <TextInput
                        placeholder="Поиск по сайту (Enter)"
                        leftSection={<IconSearch size={16} />}
                        radius="md"
                        mb="sm"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.currentTarget.value)}
                        onKeyDown={handleSearch}
                    />
                    {links.map((link) => (
                        <div key={link.label} className="border-b border-gray-100 pb-2">
                            {link.hasDropdown ? (
                                <div className="py-2 font-semibold text-gray-800">{link.label}</div>
                            ) : (
                                <UnstyledButton
                                    component="a"
                                    href={link.link}
                                    onClick={close}
                                    className="block py-2 font-semibold text-gray-800"
                                >
                                    {link.label}
                                </UnstyledButton>
                            )}

                            {link.hasDropdown && (
                                <div className="pl-4 mt-1 flex flex-col gap-2">
                                    {link.isSpecialStudents ? (
                                        <>
                                            <Link href="/students/profile" className="text-sm text-blue-600" onClick={close}>• Личный профиль</Link>
                                            <Link href="/students/schedule" className="text-sm text-gray-600" onClick={close}>• График учебного процесса</Link>
                                            <Link href="/students/exams" className="text-sm text-gray-600" onClick={close}>• График сессии</Link>
                                            <Link href="/students/senate" className="text-sm text-gray-600" onClick={close}>• Студенческий сенат</Link>
                                            <Link href="https://lms.inai.kg/" target="_blank" className="text-sm text-orange-600" onClick={close}>• Ebilim</Link>
                                            <Link href="/students/seniors?tab=bachelor" className="text-sm text-gray-600" onClick={close}>• Выпускникам 4-курса</Link>
                                            <Link href="/students/seniors?tab=master" className="text-sm text-gray-600" onClick={close}>• Выпускникам магистратуры</Link>
                                            <Link href="/students/resumes" className="text-sm text-gray-600" onClick={close}>• Резюме студентов</Link>
                                        </>
                                    ) : (
                                        link.sublinks?.map(sub => (
                                            <Link key={sub.label} href={sub.link} className="text-sm text-gray-500" onClick={close}>
                                                • {sub.label}
                                            </Link>
                                        ))
                                    )}
                                    {link.menuLocation && getDynamicPagesForLocation(link.menuLocation).map(page => (
                                        <Link
                                            key={`cms-mobile-${page.id}`}
                                            href={`/pages/${encodeURIComponent(page.slug)}`}
                                            className="text-sm text-gray-600"
                                            onClick={close}
                                        >
                                            • {page.title}
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </Stack>
            </Drawer>
        </header>
    );
}
