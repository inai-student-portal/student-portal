// First-party pages and published documents checked against inai.kg on 2026-11-14.
const inai = 'https://inai.kg';
const pdf = (path: string) => encodeURI(inai + '/uploads/filemanager/' + path);

export const inaiSources = {
  contact: `${inai}/contact`,
  normative: `${inai}/application/normative_documents`,
  programs: { bachelor: `${inai}/application/bachelor`, master: `${inai}/application/master` },
  admissions: { bachelor: `${inai}/application/bachelor_for_graduates`, master: `${inai}/application/master_for_graduates` },
  admissionRules2026: pdf("Правила приема 2026-2027.pdf"),
  intakePlan2026: pdf("приема 2026-2027.pdf"),
  agreement: pdf("со студентами.pdf"),
  fees2026: pdf("Прейскурант 2026г.-2027г..pdf"),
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
