// Интерфейс для структуры документа
export interface GraduateDoc {
  title: string;
  link: string;
}

// Данные для 4-го курса (Бакалавриат)
export const bachelorsDocs: GraduateDoc[] = [
  { title: 'График сдачи отчетов по практикам', link: 'https://inai.kg/uploads/filemanager/%D0%93%D1%80%D0%B0%D1%84%D0%B8%D0%BA%20%D1%81%D0%B4%D0%B0%D1%87%D0%B8%20%D0%BE%D1%82%D1%87%D0%B5%D1%82%D0%BE%D0%B2%20%D0%BF%D0%BE%20%D0%BF%D1%80%D0%B0%D0%BA%D1%82%D0%B8%D0%BA%D0%B0%D0%BC.pdf' },
  { title: 'График обзорных лекции для подготовки к итоговой гос. аттестации', link: 'https://inai.kg/uploads/filemanager/%D0%93%D1%80%D0%B0%D1%84%D0%B8%D0%BA%20%D0%BF%D1%80%D0%BE%D0%B2%D0%B5%D0%B4%D0%B5%D0%BD%D0%B8%D1%8F%20%D0%BE%D0%B1%D0%B7%D0%BE%D1%80%D0%BD%D1%8B%D1%85%20%D0%BB%D0%B5%D0%BA%D1%86%D0%B8%D0%B8%20%D0%98%D0%93%D0%90.pdf' },
  { title: 'График проведения итогового междисциплинарного ИГА', link: 'https://inai.kg/uploads/filemanager/%D0%93%D1%80%D0%B0%D1%84%D0%B8%D0%BA%20%D0%BF%D1%80%D0%BE%D0%B2%D0%B5%D0%B4%D0%B5%D0%BD%D0%B8%D1%8F%20%D0%98%D0%93%D0%90.pdf' },
  { title: 'График проведения ИГА - Коллоквиум', link: 'https://inai.kg/uploads/filemanager/%D0%93%D1%80%D0%B0%D1%84%D0%B8%D0%BA%20%D0%BF%D1%80%D0%BE%D0%B2%D0%B5%D0%B4%D0%B5%D0%BD%D0%B8%D1%8F%20%D0%98%D0%93%D0%90%20%D0%9A%D0%BE%D0%BB%D0%BB%D0%BE%D0%BA%D0%B2%D0%B8%D1%83%D0%BC.pdf' },
  { title: 'Программа преддипломной практики', link: 'https://inai.kg/uploads/filemanager/%D0%9F%D1%80%D0%BE%D0%B3%D1%80%D0%B0%D0%BC%D0%BC%D0%B0%20%D0%9F%D1%80%D0%B5%D0%B4%D0%B4%D0%B8%D0%BF%D0%BB%D0%BE%D0%BC%D0%BD%D0%BE%D0%B8%CC%86%20%D0%BF%D1%80%D0%B0%D0%BA%D1%82%D0%B8%D0%BA%D0%B8.pdf' },
  { title: 'Программа производственной практики №1', link: '#' },
  { title: 'Программа производственной практики №2', link: '#' },
  { title: 'Программа междисциплинарной ИГА', link: '#' },
  { title: 'Программа по сдаче колоквиума', link: '#' },
  { title: 'График процентовки выполнения ВКР', link: '#' },
  { title: 'Методические указания по выполнению дипломного проекта', link: '#' },
  { title: 'Темы ВКР -2023', link: '#' },
];

// Данные для магистратуры
export const mastersDocs: GraduateDoc[] = [
  { title: 'График процентовки выполнения магистерского проекта', link: '#' },
  { title: 'График работы ГАК', link: '#' },
  { title: 'Положение о проектной, научно-исследовательской деятельности студентов', link: '#' },
  { title: 'График защиты магистерского проекта', link: '#' },
  { title: 'Методические указания к содержанию и оформлению магистерской диссертации', link: '#' },
  { title: 'Программа педагогической практики', link: '#' },
];