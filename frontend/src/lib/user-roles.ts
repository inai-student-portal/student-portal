/** Display and UI policy only. Server permission checks are authoritative. */
export const USER_ROLE_OPTIONS = [
  { value: 'student', label: 'Студент', color: 'teal', privileged: false },
  { value: 'teacher', label: 'Преподаватель', color: 'blue', privileged: false },
  { value: 'news_contributor', label: 'Автор новостей (только свои)', color: 'indigo', privileged: true },
  { value: 'news_editor', label: 'Редактор новостей', color: 'indigo', privileged: true },
  { value: 'events_editor', label: 'Редактор мероприятий', color: 'indigo', privileged: true },
  { value: 'resume_moderator', label: 'Модератор резюме', color: 'violet', privileged: true },
  { value: 'admin', label: 'Администратор', color: 'red', privileged: true },
  { value: 'superadmin', label: 'Суперадминистратор', color: 'red', privileged: true },
] as const;

export function displayUserRole(role: string) {
  const item = USER_ROLE_OPTIONS.find(item => item.value === role);
  return item
    ? { label: item.label, color: item.color }
    : { label: role || 'Неизвестная роль', color: 'gray' };
}

export function assignableRoleOptions(actorRole: string, originalRole?: string) {
  return USER_ROLE_OPTIONS
    .filter(item => (actorRole === 'superadmin' || !item.privileged)
      && (item.value !== 'teacher' || originalRole === 'teacher'))
    .map(({ value, label }) => ({ value, label }));
}
