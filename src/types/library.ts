import type { BookStatus } from "@/app/actions/library.actions";

export interface BookTag {
  id: string;
  name: string;
  color: string;
}

export interface BookShelf {
  id: string;
  name: string;
}

export interface BookData {
  id: string;
  title: string;
  author: string | null;
  description: string | null;
  cover_url: string | null;
  progress_percentage: number;
  current_cfi: string | null;
  last_read_at: string | null;
  book_id: string;
  status: BookStatus | string;
  tags?: BookTag[];
  shelves?: BookShelf[];
}
