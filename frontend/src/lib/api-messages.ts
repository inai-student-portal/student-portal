// Error presentation only. The backend messages, HTTP statuses and MFA challenge stay unchanged.
const detailSources: Readonly<Record<string, string>> = {
  'Incorrect email or password': 'Неверный email или пароль.',
  'Incorrect email, password or two-factor code': 'Неверный email, пароль или код двухфакторной аутентификации.',
  'Too many login attempts. Try again later.': 'Слишком много попыток. Попробуйте позже.',
  'Could not validate credentials': 'Войдите в аккаунт, чтобы продолжить.',
  'Not authenticated': 'Войдите в аккаунт, чтобы продолжить.',
  'Admin access required': 'У вас нет доступа к этому действию.',
  'Teacher account role is no longer assignable': 'Роль преподавателя больше не назначается для входа на портал.',
  'Staff access required': 'У вас нет доступа к этому действию.',
  'Insufficient permissions': 'У вас нет доступа к этому действию.',
  'Forbidden': 'У вас нет доступа к этому действию.',
  'Invalid operator credentials': 'Неверный пароль сотрудника.',
  'Invalid credentials': 'Неверные учётные данные.',
  'Incorrect password': 'Неверный текущий пароль',
  'Incorrect old password': 'Неверный текущий пароль',
  'New password must differ': 'Новый пароль должен отличаться от текущего',
  'New password must differ from old password': 'Новый пароль должен отличаться от текущего',
  'Invalid confirmation code': 'Неверный код подтверждения.',
  'Invalid club application contact': 'Введите @username или номер +996XXXXXXXXX',
  'An active membership or pending application already exists': 'Вы уже состоите в этом клубе или подали заявку.',
  'Pending application not found': 'Заявка не найдена.',
  'Membership not found or already left': 'Активное членство в клубе не найдено.',
  'User with this email already exists': 'Пользователь с таким email уже существует.',
  'Slug must contain letters, digits, underscores or hyphens': 'Slug может содержать только буквы, цифры, подчёркивания и дефисы.',
  'User not found': 'Пользователь не найден',
  'News not found': 'Новость не найдена',
  'Event not found': 'Мероприятие не найдено',
  'Program not found': 'Программа не найдена',
  'Document not found': 'Документ не найден',
  'Page not found': 'Страница не найдена',
  'Partner not found': 'Партнёр не найден',
  'Club not found': 'Клуб не найден',
  'Invalid or damaged image file': 'Изображение повреждено или не читается.',
  'File extension is not permitted': 'Этот формат файла не поддерживается.',
  'File not found': 'Файл не найден.',
  'Failed to fetch': 'Не удалось связаться с сервером. Попробуйте ещё раз.',
};

export function apiMessageSource(source: string): string {
  const text = source.trim();
  if (Object.hasOwn(detailSources, text)) return detailSources[text];
  if (/^(?:Public API request failed|Search API failed): HTTP \d{3}$/.test(text)) {
    return 'Не удалось выполнить запрос. Попробуйте ещё раз.';
  }
  return source;
}
