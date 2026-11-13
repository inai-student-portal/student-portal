"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Burger, Drawer, UnstyledButton, TextInput, Menu, Divider, Stack } from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { IconSearch, IconChevronDown, IconExternalLink } from '@tabler/icons-react';
import Link from 'next/link';
import { pagesAPI } from '@/lib/api';
import { useLocale } from '@/components/layout/LocaleProvider';
import { localeLabels, locales, type Locale, type TranslationKey } from '@/lib/i18n';

function getLinks(t: (key: TranslationKey) => string) {
  return [
    { link: '/', label: t('home'), hasDropdown: false },
    {
        link: '/about',
        label: t('about'),
        hasDropdown: true,
        menuLocation: 'about',
        sublinks: [
            { label: t('about'), link: '/about' },
            { label: t('organigram'), link: '/about/organigram' },
            { label: t('regulations'), link: '/about/documents' },
            { label: t('international'), link: '/about/international' },
            { label: t('partners'), link: '/about/partners' },
        ]
    },
    {
        link: '/applicants/programs',
        label: t('applicants'),
        hasDropdown: true,
        menuLocation: 'applicants',
        sublinks: [
            { label: t('academicPrograms'), link: '/applicants/programs' },
            // Добавили Каталог дисциплин сюда:
            { label: t('catalog'), link: '/applicants/catalog' },
            { label: t('admissionsRules'), link: '/applicants/rules' },
            { label: t('daad'), link: '/applicants/daad' },
        ]
    },
    {
        link: '/students/clubs',
        label: t('students'),
        hasDropdown: true,
        isSpecialStudents: true,
        menuLocation: 'students',
    },
    {
        link: '/alumni/association',
        label: t('alumni'),
        hasDropdown: true,
        menuLocation: 'alumni',
        sublinks: [
            { label: t('alumniAssociation'), link: '/alumni/association' },
            { label: t('regulations'), link: '/alumni/docs' },
            { label: t('events'), link: '/alumni/events' },
        ]
    },
    { link: '/contacts', label: t('contacts'), hasDropdown: false },
];
}

export function Header() {
    const { locale, setLocale, t } = useLocale();
    const links = getLinks(t);
    const [opened, { toggle, close }] = useDisclosure(false);
    const isDesktop = useMediaQuery('(min-width: 1024px)'); // Tailwind lg used by the header below.
    const [searchQuery, setSearchQuery] = useState('');
    const [dynamicPages, setDynamicPages] = useState<any[]>([]);
    const router = useRouter();

    useEffect(() => {
        loadMenuPages();
    }, []);

    useEffect(() => {
        if (isDesktop && opened) close();
    }, [isDesktop, opened, close]);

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
                    {t('profile')}
                </Menu.Item>
                <Divider label={t('academicProcess')} labelPosition="left" my="xs" />
                <Menu.Item component="a" href="/students/documents">{t('documents')}</Menu.Item>
                <Menu.Item component="a" href="/students/daad">{t('daad')}</Menu.Item>
                <Menu.Item component="a" href="/students/schedule">{t('schedule')}</Menu.Item>
                <Menu.Item component="a" href="/students/exams">{t('exams')}</Menu.Item>
                <Menu.Item component="a" href="/students/projects">{t('courseProjects')}</Menu.Item>
                <Menu.Item
                    component="a"
                    href="https://lms.inai.kg/Account/Login?ReturnUrl=%2FStudentProfiles"
                    target="_blank"
                    rightSection={<IconExternalLink size={14} />}
                    style={{ fontWeight: 600, color: "#e67700" }}
                >
                    Ebilim
                </Menu.Item>
                <Menu.Item component="a" href="/students/rating">{t('rating')}</Menu.Item>
                <Menu.Item component="a" href="/students/profile">{t('resume')}</Menu.Item>
            </div>

            {/* Вертикальный разделитель */}
            <div style={{ width: "1px", backgroundColor: "#e9ecef", margin: "4px 8px", alignSelf: "stretch" }} />

            {/* Правая колонка: Студенческая жизнь + Выпускникам */}
            <div style={{ flex: 1 }}>
                <Divider label={t('studentLife')} labelPosition="left" my="xs" />
                <Menu.Item component="a" href="/students/senate" >{t('senate')}</Menu.Item>
                <Menu.Item component="a" href="/students/clubs">{t('clubs')}</Menu.Item>
                <Menu.Item component="a" href="/students/incubator">{t('incubator')}</Menu.Item>

                <Divider label={t('alumni')} labelPosition="left" my="xs" />
                <Menu.Item component="a" href="/students/seniors?tab=bachelor">{t('bachelorAlumni')}</Menu.Item>
                <Menu.Item component="a" href="/students/seniors?tab=master">{t('masterAlumni')}</Menu.Item>

                {getDynamicPagesForLocation('students').length > 0 && (
                    <>
                        <Divider label={t('pages')} labelPosition="left" my="xs" />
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

                <div className="flex items-center justify-between gap-3 py-3 px-4 sm:px-6">
                    <Link href="/" className="flex items-center gap-2 no-underline" aria-label={'INAI — ' + t('home')}>
                        <span className="text-[28px] sm:text-[32px] font-black tracking-[-0.08em] leading-none text-[#1A235E]">INAI<span className="text-[#00a6a0]">.</span></span>
                        <span className="hidden sm:block w-px h-9 bg-slate-200 mx-1" aria-hidden="true" />
                        <span className="hidden sm:block max-w-44 text-[10px] leading-tight font-semibold text-slate-500">{t('institute')}</span>
                    </Link>

                    <div className="hidden lg:flex items-center gap-3">
                        <TextInput
                            placeholder={t('search')}
                            leftSection={<IconSearch size={16} stroke={1.5} />}
                            radius="md"
                            size="sm"
                            variant="filled"
                            className="w-64"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.currentTarget.value)}
                            onKeyDown={handleSearch}
                        />
                        <label className="text-sm text-gray-600 flex items-center gap-2">
                            <span className="sr-only">{t('language')}</span>
                            <select aria-label={t('language')} value={locale} onChange={e => setLocale(e.currentTarget.value as Locale)}
                                className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm text-[#1A235E] focus-visible:ring-2 focus-visible:ring-[#00a6a0]">
                                {locales.map(lang => <option key={lang} value={lang}>{localeLabels[lang]}</option>)}
                            </select>
                        </label>
                    </div>

                    <div className="lg:hidden">
                        <Burger opened={opened} onClick={toggle} size="sm" aria-label={t('menu')} aria-expanded={opened} />
                    </div>
                </div>

                <Divider color="gray.2" />

                {/* Навигация */}
                <div className="hidden lg:flex flex-wrap justify-center gap-x-6 gap-y-3 py-3 px-6">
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
                                    <UnstyledButton component={Link} href={link.link} className="relative group flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-[#1A235E] transition-colors py-1 cursor-pointer">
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
                                                            href={`/pages/${encodeURIComponent(page.slug)}`}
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
                opened={opened && !isDesktop}
                onClose={close}
                size="xs"
                padding="md"
                title={t('menu')}
                zIndex={1000000}
            >
                <Stack gap="sm">
                    <label className="flex items-center justify-between gap-3 text-sm font-semibold text-gray-800">
                        {t('language')}
                        <select aria-label={t('language')} value={locale} onChange={e => setLocale(e.currentTarget.value as Locale)}
                            className="rounded-lg border border-gray-300 bg-white px-3 py-2">
                            {locales.map(lang => <option key={lang} value={lang}>{localeLabels[lang]}</option>)}
                        </select>
                    </label>
                    <TextInput
                        placeholder={t('search')}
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
                                <Link href={link.link} onClick={close} className="block py-2 font-semibold text-gray-800">{link.label}</Link>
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
                                            <Link href="/students/profile" className="text-sm text-blue-600" onClick={close}>• {t('profile')}</Link>
                                            <Link href="/students/schedule" className="text-sm text-gray-600" onClick={close}>• {t('schedule')}</Link>
                                            <Link href="/students/exams" className="text-sm text-gray-600" onClick={close}>• {t('exams')}</Link>
                                            <Link href="/students/senate" className="text-sm text-gray-600" onClick={close} >• {t('senate')}</Link>
                                            <Link href="/students/clubs" className="text-sm text-gray-600" onClick={close}>• {t('clubs')}</Link>
                                            <Link href="https://lms.inai.kg/" target="_blank" className="text-sm text-orange-600" onClick={close}>• Ebilim</Link>
                                            <Link href="/students/seniors?tab=bachelor" className="text-sm text-gray-600" onClick={close}>• {t('bachelorAlumni')}</Link>
                                            <Link href="/students/seniors?tab=master" className="text-sm text-gray-600" onClick={close}>• {t('masterAlumni')}</Link>
                                            <Link href="/students/profile" className="text-sm text-gray-600" onClick={close}>• {t('resume')}</Link>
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
