-- =============================================================================
-- PageTurn Unified Database Schema (v2)
-- Canonical schema for fresh Supabase setups.
-- For existing databases, run supabase/migrations/20261208180000_unified_v2_schema.sql.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- Shared Utility Functions & Triggers
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. Reader Profiles
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  handle TEXT,
  bio TEXT NOT NULL DEFAULT '',
  favorite_genre TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  daily_goal_minutes INT NOT NULL DEFAULT 60 CHECK (daily_goal_minutes BETWEEN 1 AND 720),
  yearly_book_goal INT NOT NULL DEFAULT 24 CHECK (yearly_book_goal BETWEEN 1 AND 365),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_handle_unique
  ON public.profiles (LOWER(handle))
  WHERE handle IS NOT NULL AND handle <> '';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
      ''
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Library Catalog & Reading State
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  author TEXT,
  description TEXT,
  cover_url TEXT,
  epub_path TEXT NOT NULL,
  publisher TEXT,
  published_year TEXT,
  isbn TEXT,
  genre TEXT,
  pages_total INT CHECK (pages_total IS NULL OR pages_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_books_user_created
  ON public.books (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_books_updated_at ON public.books;
CREATE TRIGGER trg_books_updated_at
  BEFORE UPDATE ON public.books
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.user_books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'reading' CHECK (status IN ('reading', 'completed', 'plan_to_read', 'dnf')),
  current_cfi TEXT,
  current_page INT NOT NULL DEFAULT 0 CHECK (current_page >= 0),
  progress_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  rating SMALLINT CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
  last_read_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_user_books_user_book
  ON public.user_books (user_id, book_id);

DROP TRIGGER IF EXISTS trg_user_books_updated_at ON public.user_books;
CREATE TRIGGER trg_user_books_updated_at
  BEFORE UPDATE ON public.user_books
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Sessions, Marginalia & Reviews
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.reading_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  duration_minutes INT NOT NULL CHECK (duration_minutes >= 0),
  words_read INT NOT NULL DEFAULT 0 CHECK (words_read >= 0),
  chapter_name TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_date
  ON public.reading_sessions (user_id, session_date);
CREATE INDEX IF NOT EXISTS idx_sessions_user_book
  ON public.reading_sessions (user_id, book_id);

CREATE TABLE IF NOT EXISTS public.highlights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  cfi_range TEXT NOT NULL,
  text TEXT,
  color TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_highlights_user_book
  ON public.highlights (user_id, book_id);

CREATE TABLE IF NOT EXISTS public.bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  cfi TEXT NOT NULL,
  label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_book
  ON public.bookmarks (user_id, book_id);

CREATE TABLE IF NOT EXISTS public.book_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  rating SMALLINT CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
  milestone_label TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  contains_spoilers BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_book_reviews_user_book
  ON public.book_reviews (user_id, book_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_book_reviews_updated_at ON public.book_reviews;
CREATE TRIGGER trg_book_reviews_updated_at
  BEFORE UPDATE ON public.book_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Tags, Shelves & Reader Study Pins
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#b24327',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS public.book_tags (
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (book_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_book_tags_book ON public.book_tags (book_id);
CREATE INDEX IF NOT EXISTS idx_book_tags_tag ON public.book_tags (tag_id);

CREATE TABLE IF NOT EXISTS public.shelves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS public.shelf_books (
  shelf_id UUID NOT NULL REFERENCES public.shelves(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (shelf_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_shelf_books_shelf ON public.shelf_books (shelf_id);
CREATE INDEX IF NOT EXISTS idx_shelf_books_book ON public.shelf_books (book_id);

CREATE TABLE IF NOT EXISTS public.profile_pinned_books (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  position SMALLINT NOT NULL CHECK (position BETWEEN 1 AND 5),
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS public.profile_pinned_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  book_id UUID REFERENCES public.books(id) ON DELETE SET NULL,
  quote_text TEXT NOT NULL,
  book_title TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profile_pinned_quotes_user
  ON public.profile_pinned_quotes (user_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 5. Book Clubs & Buddy Reads
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.reading_clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  book_title TEXT NOT NULL,
  book_author TEXT NOT NULL DEFAULT '',
  linked_book_id UUID REFERENCES public.books(id) ON DELETE SET NULL,
  total_chapters INT NOT NULL DEFAULT 12 CHECK (total_chapters BETWEEN 1 AND 200),
  pace_label TEXT NOT NULL DEFAULT 'Self-paced',
  next_session_at TEXT NOT NULL DEFAULT 'Open schedule',
  is_public BOOLEAN NOT NULL DEFAULT true,
  invite_code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reading_clubs_public_updated
  ON public.reading_clubs (is_public, updated_at DESC);

DROP TRIGGER IF EXISTS trg_reading_clubs_updated_at ON public.reading_clubs;
CREATE TRIGGER trg_reading_clubs_updated_at
  BEFORE UPDATE ON public.reading_clubs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.club_members (
  club_id UUID NOT NULL REFERENCES public.reading_clubs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'moderator', 'member')),
  current_chapter INT NOT NULL DEFAULT 0 CHECK (current_chapter >= 0),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (club_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_club_members_user ON public.club_members (user_id);

CREATE TABLE IF NOT EXISTS public.club_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.reading_clubs(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  chapter_range TEXT NOT NULL DEFAULT '',
  target_date TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_club_milestones_club ON public.club_milestones (club_id, sort_order);

CREATE TABLE IF NOT EXISTS public.club_milestone_progress (
  milestone_id UUID NOT NULL REFERENCES public.club_milestones(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (milestone_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.club_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.reading_clubs(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  title TEXT NOT NULL,
  chapter_number INT NOT NULL DEFAULT 1 CHECK (chapter_number >= 0),
  page_number INT CHECK (page_number IS NULL OR page_number >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_club_threads_club_created
  ON public.club_threads (club_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.club_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES public.club_threads(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_handle TEXT NOT NULL DEFAULT '',
  chapter_number INT NOT NULL DEFAULT 1 CHECK (chapter_number >= 0),
  page_number INT CHECK (page_number IS NULL OR page_number >= 0),
  has_spoiler BOOLEAN NOT NULL DEFAULT false,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_club_comments_thread_created
  ON public.club_comments (thread_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.club_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID REFERENCES public.reading_clubs(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_name TEXT NOT NULL,
  actor_handle TEXT NOT NULL DEFAULT '',
  action_type TEXT NOT NULL CHECK (action_type IN ('finished', 'reviewed', 'milestone', 'quoted')),
  book_title TEXT NOT NULL,
  book_author TEXT NOT NULL DEFAULT '',
  rating SMALLINT CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
  chapter_label TEXT,
  has_spoiler BOOLEAN NOT NULL DEFAULT false,
  excerpt TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_club_activities_created
  ON public.club_activities (created_at DESC);

CREATE TABLE IF NOT EXISTS public.club_activity_likes (
  activity_id UUID NOT NULL REFERENCES public.club_activities(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (activity_id, user_id)
);

-- Non-recursive membership check and invite-code RPC
CREATE OR REPLACE FUNCTION public.is_club_member(p_club_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.club_members
    WHERE club_id = p_club_id AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.join_club_by_invite_code(p_invite_code TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_club_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT id INTO v_club_id
  FROM public.reading_clubs
  WHERE UPPER(invite_code) = UPPER(TRIM(p_invite_code))
  LIMIT 1;

  IF v_club_id IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.club_members (club_id, user_id, role)
  VALUES (v_club_id, auth.uid(), 'member')
  ON CONFLICT (club_id, user_id) DO NOTHING;

  RETURN v_club_id;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. Row-Level Security Policies
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.highlights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shelves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shelf_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_pinned_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_pinned_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_milestone_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_activity_likes ENABLE ROW LEVEL SECURITY;

-- Personal tables: strict auth.uid() ownership
CREATE POLICY "profiles_own_select" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_own_insert" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_own_update" ON public.profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "books_own_all" ON public.books FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "user_books_own_all" ON public.user_books FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "reading_sessions_own_all" ON public.reading_sessions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "highlights_own_all" ON public.highlights FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "bookmarks_own_all" ON public.bookmarks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "book_reviews_own_all" ON public.book_reviews FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "tags_own_all" ON public.tags FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "book_tags_own_all" ON public.book_tags FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "shelves_own_all" ON public.shelves FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "shelf_books_own_all" ON public.shelf_books FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pinned_books_own_all" ON public.profile_pinned_books FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pinned_quotes_own_all" ON public.profile_pinned_quotes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Club policies (non-recursive)
CREATE POLICY "clubs_select" ON public.reading_clubs FOR SELECT
  USING (is_public = true OR owner_id = auth.uid() OR public.is_club_member(id));
CREATE POLICY "clubs_insert" ON public.reading_clubs FOR INSERT
  WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "clubs_update" ON public.reading_clubs FOR UPDATE
  USING (auth.uid() = owner_id);
CREATE POLICY "clubs_delete" ON public.reading_clubs FOR DELETE
  USING (auth.uid() = owner_id);

CREATE POLICY "club_members_select" ON public.club_members FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND (rc.is_public = true OR rc.owner_id = auth.uid())
    )
  );
CREATE POLICY "club_members_insert" ON public.club_members FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND (rc.is_public = true OR rc.owner_id = auth.uid())
    )
  );
CREATE POLICY "club_members_delete" ON public.club_members FOR DELETE
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND rc.owner_id = auth.uid()
    )
  );

CREATE POLICY "club_milestones_select" ON public.club_milestones FOR SELECT
  USING (
    public.is_club_member(club_id)
    OR EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND (rc.is_public = true OR rc.owner_id = auth.uid())
    )
  );
CREATE POLICY "club_milestones_manage" ON public.club_milestones FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND rc.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND rc.owner_id = auth.uid()
    )
  );

CREATE POLICY "club_milestone_progress_own_all" ON public.club_milestone_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "club_threads_select" ON public.club_threads FOR SELECT
  USING (
    public.is_club_member(club_id)
    OR EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND (rc.is_public = true OR rc.owner_id = auth.uid())
    )
  );
CREATE POLICY "club_threads_insert" ON public.club_threads FOR INSERT
  WITH CHECK (
    auth.uid() = author_id
    AND (
      public.is_club_member(club_id)
      OR EXISTS (
        SELECT 1 FROM public.reading_clubs rc
        WHERE rc.id = club_id AND rc.owner_id = auth.uid()
      )
    )
  );
CREATE POLICY "club_threads_update_delete" ON public.club_threads FOR ALL
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

CREATE POLICY "club_comments_select" ON public.club_comments FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.club_threads t
      JOIN public.reading_clubs rc ON rc.id = t.club_id
      WHERE t.id = thread_id
        AND (rc.is_public = true OR rc.owner_id = auth.uid() OR public.is_club_member(rc.id))
    )
  );
CREATE POLICY "club_comments_insert" ON public.club_comments FOR INSERT
  WITH CHECK (
    auth.uid() = author_id
    AND EXISTS (
      SELECT 1
      FROM public.club_threads t
      JOIN public.reading_clubs rc ON rc.id = t.club_id
      WHERE t.id = thread_id
        AND (rc.owner_id = auth.uid() OR public.is_club_member(rc.id))
    )
  );
CREATE POLICY "club_comments_delete" ON public.club_comments FOR DELETE
  USING (auth.uid() = author_id);

CREATE POLICY "club_activities_select" ON public.club_activities FOR SELECT
  USING (
    actor_id = auth.uid()
    OR (
      club_id IS NOT NULL
      AND (
        public.is_club_member(club_id)
        OR EXISTS (
          SELECT 1 FROM public.reading_clubs rc
          WHERE rc.id = club_id AND rc.is_public = true
        )
      )
    )
  );
CREATE POLICY "club_activities_own_write" ON public.club_activities FOR ALL
  USING (auth.uid() = actor_id)
  WITH CHECK (auth.uid() = actor_id);

CREATE POLICY "club_activity_likes_select" ON public.club_activity_likes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.club_activities a
      WHERE a.id = activity_id
        AND (
          a.actor_id = auth.uid()
          OR (
            a.club_id IS NOT NULL
            AND (
              public.is_club_member(a.club_id)
              OR EXISTS (
                SELECT 1 FROM public.reading_clubs rc
                WHERE rc.id = a.club_id AND rc.is_public = true
              )
            )
          )
        )
    )
  );
CREATE POLICY "club_activity_likes_own_write" ON public.club_activity_likes FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 7. Storage Buckets & Object Policies
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('epubs', 'epubs', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('covers', 'covers', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users can upload own epubs" ON storage.objects;
DROP POLICY IF EXISTS "Users can read own epubs" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own epubs" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own epubs" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload own covers" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view covers" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own covers" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own covers" ON storage.objects;

CREATE POLICY "Users can upload own epubs" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'epubs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can read own epubs" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'epubs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can update own epubs" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'epubs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can delete own epubs" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'epubs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can upload own covers" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'covers' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Anyone can view covers" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'covers');

CREATE POLICY "Users can update own covers" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'covers' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can delete own covers" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'covers' AND (storage.foldername(name))[1] = auth.uid()::text);
