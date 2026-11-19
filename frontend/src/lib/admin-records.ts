type ID = { id: number };
type Editable = ID & { title: string };
export type AdminNews = Editable & {
  category?: string; publish_date?: string; status: string; views?: number;
  created_at: string;
};
export type AdminEvent = Editable & {
  category?: string; event_date?: string; event_time?: string; location?: string; status: string;
  views?: number; created_at: string;
};
export type AdminPage = Editable & { slug: string; is_published: boolean };
export type AdminProgram = AdminPage & { description?: string; image?: string; category: string; is_active: boolean };
export type AdminDocument = Editable & {
  category: string; file_name?: string; file_size?: number; description?: string;
  download_count?: number; is_active: boolean; is_published: boolean;
};
export type AdminTeacher = ID & {
  full_name: string; email?: string; role?: string; academic_title?: string; category: string;
  photo?: string; is_active: boolean;
};
export type AdminPartner = Editable & {
  short_desc?: string; link?: string; logo?: string; order?: number; is_active: boolean;
};
export type AdminUser = ID & {
  full_name: string; short_name?: string; email: string; role: string; group?: string; is_active: boolean;
};
