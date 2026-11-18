// First-party references. Admissions and academic resource links checked 2026-11-16.
const inai = 'https://inai.kg';
const bachelorAdmission = `${inai}/application/bachelor_for_graduates`;
const masterAdmission = `${inai}/application/master_for_graduates`;

export const inaiSources = {
  about: `${inai}/about`,
  organigram: `${inai}/application/organigram`,
  ratingsArchive: `${inai}/page/reyting-studentov`,
  contact: `${inai}/contact`,
  normative: `${inai}/application/normative_documents`,
  programs: { bachelor: `${inai}/application/bachelor`, master: `${inai}/application/master` },
  admissions: { bachelor: bachelorAdmission, master: masterAdmission },
  admissionsTuition: bachelorAdmission + '#p10',
  admissionsContact: bachelorAdmission + '#p9',
  admissionsPortal: 'https://2020.edu.gov.kg/vuz',
  foreignAdmissionsPortal: 'https://edugate.edu.gov.kg/',
  daad: {
    bachelor: bachelorAdmission + '#p6',
    master: masterAdmission + '#p3',
    zwickau: `${inai}/page/daad-grants-for-zwickau`,
  },
  international: `${inai}/application/internationalization`,
  schedule: `${inai}/page/grafik-sessii`,
  exams: `${inai}/page/grafik-sessii-1`,
  projects: `${inai}/page/grafik-zashchity-kursovyh-rabot`,
  graduatingStudents: `${inai}/application/s_graduates`,
  alumni: `${inai}/application/graduates`,
  alumniEvents: `${inai}/application/graduates2`,
};

export const inaiProgramPages: Readonly<Record<string, string>> = {
  'software-engineering': inaiSources.programs.bachelor + '#p2',
  'financial-engineering': inaiSources.programs.bachelor + '#p3',
  'web-informatics': inaiSources.programs.bachelor + '#p4',
  'data-analysis': inaiSources.programs.bachelor + '#p5',
  'systems-engineering': inaiSources.programs.master + '#p2',
  'it-entrepreneurship': inaiSources.programs.master + '#p3',
  'digital-transformation': inaiSources.programs.master + '#p4',
  'cs-management': inaiSources.programs.master + '#p5',
};

export const inaiModuleCatalogs: Readonly<Record<string, string>> = {
  'software-engineering': `${inai}/module/software-technologies`,
  'web-informatics': `${inai}/module/web-informatics`,
  'data-analysis': `${inai}/module/applied-data-analysis`,
  'systems-engineering': `${inai}/module/ISSE`,
  'it-entrepreneurship': `${inai}/module/SWEPS`,
};

export const inaiNormativeLinks: Record<string, string> = {
  "Конституция КР": "https://inai.kg/uploads/filemanager/1_K_KR.pdf",
  "Выписка из Закона «об образовании КР»": "https://inai.kg/uploads/filemanager/2_1.pdf",
  "Закон «О лицензионно-разрешительной системе в КР»": "https://inai.kg/uploads/filemanager/2_2.pdf",
  "Приказы МОиН КР": "https://inai.kg/uploads/filemanager/6_P_PB.pdf",
  "Перечни": "https://inai.kg/uploads/filemanager/9_P.pdf",
  "Устав": "https://inai.kg/uploads/filemanager/%D0%A3%D1%81%D1%82%D0%B0%D0%B2.pdf",
  "Лицензия": "https://inai.kg/uploads/filemanager/file%20(3).pdf",
  "Сертификат Бакалавр": "https://inai.kg/uploads/filemanager/Accreditation_BS_INAI.kg.pdf",
  "Сертификат Бакалавра 2024": "https://inai.kg/uploads/filemanager/%D0%B0%D0%BA%D0%BA%D1%80%D0%B5%D0%B4%D0%B8%D1%82%D0%B0%D1%86%D0%B8%D0%B8%20%D0%91%D0%B0%D0%BA%D0%BB%D0%B0%D0%B2%D1%80%D0%B0%202024.pdf",
  "Сертификат магистратура": "https://inai.kg/uploads/filemanager/Accreditation_MS_INAI.kg.pdf",
  "Сертификат магистратура 2025": "https://inai.kg/uploads/filemanager/_2025.pdf",
  "Сертификат ASIIN": "https://inai.kg/uploads/filemanager/ASIIN%20Certificate%20%20WHZ%20et%20al.%20Ma%20MCS%202024-01-16.pdf",
  "Правила внутреннего трудового распорядка КГИПИ": "https://inai.kg/uploads/filemanager/_%D0%B2%D0%BD%D1%83%D1%82%D1%80%D0%B5%D0%BD%D0%BD%D0%B5%D0%B3%D0%BE_%D1%82%D1%80%D1%83%D0%B4%D0%BE%D0%B2%D0%BE%D0%B3%D0%BE_%D1%80%D0%B0%D1%81%D0%BF%D0%BE%D1%80%D1%8F%D0%B4%D0%BA%D0%B0_%D0%9A%D0%93%D0%98%D0%9F%D0%98.pdf",
  "Кодекс профессиональной этики сотрудников и студентов КГИПИ": "https://inai.kg/uploads/filemanager/%D0%9A%D0%BE%D0%B4%D0%B5%D0%BA%D1%81%20%D0%BF%D1%80%D0%BE%D1%84%D1%84%D0%B5%D1%81%D1%81%D0%B8%D0%B0%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%BE%D0%B9%20%D1%8D%D1%82%D0%B8%D0%BA%D0%B8%20%D1%81%D0%BE%D1%82%D1%80%D1%83%D0%B4%D0%BD%D0%B8%D0%BA%D0%BE%D0%B2%20%D0%B8%20%D1%81%D1%82%D1%83%D0%B4%D0%B5%D0%BD%D1%82%D0%BE%D0%B2%20%D0%9A%D0%93%D0%98%D0%9F%D0%98.pdf",
  "Антикоррупционная Политика КГИПИ": "https://inai.kg/uploads/filemanager/%D0%90%D0%BD%D1%82%D0%B8%D0%BA%D0%BE%D1%80%D1%80%D1%83%D0%BF%D1%86%D0%B8%D0%BE%D0%BD%D0%BD%D0%B0%D1%8F%20%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B8%D0%BA%D0%B0.pdf",
  "Порядок оформления курсовых проектов в КГИПИ": "https://inai.kg/uploads/filemanager/%D0%BA%D0%B3%D0%B8%D0%BF%D0%B8/%D0%BF%D0%BE%D1%80%D1%8F%D0%B4%D0%BE%D0%BA%20%D0%BE%D1%84%D0%BE%D1%80%D0%BC%D0%BB%D0%B5%D0%BD%D0%B8%D1%8F%20%D0%BA%D1%83%D1%80%D1%81%D0%B2%D1%8B%D1%85%20%D0%BF%D1%80%D0%BE%D0%B5%D0%BA.pdf",
};
