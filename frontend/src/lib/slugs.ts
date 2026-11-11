/** URL-safe slugs retain Unicode letters, including Russian and Kyrgyz text. */
export function slugFromTitle(title: string): string {
  return title
    .normalize('NFKC')
    .toLocaleLowerCase('ru-RU')
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200)
    .replace(/-+$/g, '');
}
