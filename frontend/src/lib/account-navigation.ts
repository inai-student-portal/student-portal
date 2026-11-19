export const STAFF_ACCOUNT_RECOVERY = "/admin/account-recovery";
export const STUDENT_ACCOUNT_RECOVERY = "/account-recovery";
export const STAFF_LOGIN = "/admin/login";
export const STAFF_PASSWORD_CHANGE = "/admin/change-password";
export const STUDENT_LOGIN = "/login";
export const STUDENT_PASSWORD_CHANGE = "/change-password";
export const STUDENT_PROFILE = "/students/profile";

export function staffDestination(role: string): string | null {
  switch (role) {
    case "admin":
    case "superadmin": return "/admin/dashboard";
    case "news_contributor":
    case "news_editor": return "/admin/news";
    case "events_editor": return "/admin/events";
    case "resume_moderator": return "/admin/resumes";
    default: return null;
  }
}

export function permittedStaffRoute(role: string, path: string): boolean {
  const destination = staffDestination(role);
  if (!destination) return false;
  if (role === "admin" || role === "superadmin" || path === "/admin/security") return true;
  return path === destination || path.startsWith(destination + "/");
}

export function isStaffAuthPage(path: string): boolean {
  return path === STAFF_LOGIN || path === STAFF_PASSWORD_CHANGE || path === STAFF_ACCOUNT_RECOVERY;
}

export function clubPath(slug: string): string {
  return "/students/clubs/" + encodeURIComponent(slug);
}

// The only supported continuation is a single club URL on this portal.
export function readClubReturnPath(search: string): string | null {
  const next = new URLSearchParams(search).get("next");
  const match = next?.match(/^\/students\/clubs\/([^/?#]+)$/);
  if (!match) return null;
  try {
    const slug = decodeURIComponent(match[1]);
    return /^[\p{L}\p{N}_-]{1,200}$/u.test(slug) ? clubPath(slug) : null;
  } catch {
    return null;
  }
}

export function withClubReturnPath(path: string, next: string | null): string {
  return next ? path + "?" + new URLSearchParams({ next }) : path;
}

export const PASSWORD_CHANGED_NOTICE = "inai:password-changed";
