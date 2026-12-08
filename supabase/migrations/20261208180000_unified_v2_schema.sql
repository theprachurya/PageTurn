-- =============================================================================
-- Migration: 20261208180000_unified_v2_schema.sql
-- Safely upgrades an existing PageTurn v1 database to the unified v2 schema.
-- Non-destructive and idempotent: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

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
-- 1. Upgrade profiles
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS display_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS handle TEXT,
  ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS favorite_genre TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS daily_goal_minutes INT NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS yearly_book_goal INT NOT NULL DEFAULT 24,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_handle_unique
  ON public.profiles (LOWER(handle))
  WHERE handle IS NOT NULL AND handle <> '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_yearly_book_goal_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_yearly_book_goal_check
      CHECK (yearly_book_goal BETWEEN 1 AND 365);
  END IF;
END
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Upgrade books & user_books (convert legacy ENUM status -> CHECK text + dnf)
-- -----------------------------------------------------------------------------

ALTER TABLE public.books
  ADD COLUMN IF NOT EXISTS publisher TEXT,
  ADD COLUMN IF NOT EXISTS published_year TEXT,
  ADD COLUMN IF NOT EXISTS isbn TEXT,
  ADD COLUMN IF NOT EXISTS genre TEXT,
  ADD COLUMN IF NOT EXISTS pages_total INT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_books_user_created
  ON public.books (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_books_updated_at ON public.books;
CREATE TRIGGER trg_books_updated_at
  BEFORE UPDATE ON public.books
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Convert legacy book_status enum column to TEXT with CHECK constraint supporting 'dnf'
DO $$
DECLARE
  v_data_type TEXT;
BEGIN
  SELECT udt_name INTO v_data_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'user_books'
    AND column_name = 'status';

  IF v_data_type = 'book_status' THEN
    ALTER TABLE public.user_books ALTER COLUMN status DROP DEFAULT;
    ALTER TABLE public.user_books
      ALTER COLUMN status TYPE TEXT USING status::text;
    ALTER TABLE public.user_books ALTER COLUMN status SET DEFAULT 'reading';
    DROP TYPE IF EXISTS public.book_status;
  END IF;
END
$$;

ALTER TABLE public.user_books
  ADD COLUMN IF NOT EXISTS current_page INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating SMALLINT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_books_status_check'
  ) THEN
    ALTER TABLE public.user_books
      ADD CONSTRAINT user_books_status_check
      CHECK (status IN ('reading', 'completed', 'plan_to_read', 'dnf'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_books_rating_check'
  ) THEN
    ALTER TABLE public.user_books
      ADD CONSTRAINT user_books_rating_check
      CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_user_books_user_book
  ON public.user_books (user_id, book_id);

DROP TRIGGER IF EXISTS trg_user_books_updated_at ON public.user_books;
CREATE TRIGGER trg_user_books_updated_at
  BEFORE UPDATE ON public.user_books
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Ensure older upgrades also have highlight text and words_read
ALTER TABLE public.highlights ADD COLUMN IF NOT EXISTS text TEXT;
ALTER TABLE public.reading_sessions ADD COLUMN IF NOT EXISTS words_read INT DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_sessions_user_book ON public.reading_sessions (user_id, book_id);

-- -----------------------------------------------------------------------------
-- 3. New Reviews & Study Pin Tables
-- -----------------------------------------------------------------------------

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
-- 4. Book Clubs & Buddy Reads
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

CREATE INDEX IF NOT EXISTS idx_club_milestones_club
  ON public.club_milestones (club_id, sort_order);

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
-- 5. Enable RLS & Ensure Policies on New Tables
-- -----------------------------------------------------------------------------

ALTER TABLE public.book_reviews ENABLE ROW LEVEL SECURITY;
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

DROP POLICY IF EXISTS "book_reviews_own_all" ON public.book_reviews;
CREATE POLICY "book_reviews_own_all" ON public.book_reviews FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "pinned_books_own_all" ON public.profile_pinned_books;
CREATE POLICY "pinned_books_own_all" ON public.profile_pinned_books FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "pinned_quotes_own_all" ON public.profile_pinned_quotes;
CREATE POLICY "pinned_quotes_own_all" ON public.profile_pinned_quotes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "clubs_select" ON public.reading_clubs;
CREATE POLICY "clubs_select" ON public.reading_clubs FOR SELECT
  USING (is_public = true OR owner_id = auth.uid() OR public.is_club_member(id));

DROP POLICY IF EXISTS "clubs_insert" ON public.reading_clubs;
CREATE POLICY "clubs_insert" ON public.reading_clubs FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "clubs_update" ON public.reading_clubs;
CREATE POLICY "clubs_update" ON public.reading_clubs FOR UPDATE
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "clubs_delete" ON public.reading_clubs;
CREATE POLICY "clubs_delete" ON public.reading_clubs FOR DELETE
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "club_members_select" ON public.club_members;
CREATE POLICY "club_members_select" ON public.club_members FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND (rc.is_public = true OR rc.owner_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "club_members_insert" ON public.club_members;
CREATE POLICY "club_members_insert" ON public.club_members FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND (rc.is_public = true OR rc.owner_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "club_members_delete" ON public.club_members;
CREATE POLICY "club_members_delete" ON public.club_members FOR DELETE
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND rc.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "club_milestones_select" ON public.club_milestones;
CREATE POLICY "club_milestones_select" ON public.club_milestones FOR SELECT
  USING (
    public.is_club_member(club_id)
    OR EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND (rc.is_public = true OR rc.owner_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "club_milestones_manage" ON public.club_milestones;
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

DROP POLICY IF EXISTS "club_milestone_progress_own_all" ON public.club_milestone_progress;
CREATE POLICY "club_milestone_progress_own_all" ON public.club_milestone_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "club_threads_select" ON public.club_threads;
CREATE POLICY "club_threads_select" ON public.club_threads FOR SELECT
  USING (
    public.is_club_member(club_id)
    OR EXISTS (
      SELECT 1 FROM public.reading_clubs rc
      WHERE rc.id = club_id AND (rc.is_public = true OR rc.owner_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "club_threads_insert" ON public.club_threads;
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

DROP POLICY IF EXISTS "club_threads_update_delete" ON public.club_threads;
CREATE POLICY "club_threads_update_delete" ON public.club_threads FOR ALL
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "club_comments_select" ON public.club_comments;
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

DROP POLICY IF EXISTS "club_comments_insert" ON public.club_comments;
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

DROP POLICY IF EXISTS "club_comments_delete" ON public.club_comments;
CREATE POLICY "club_comments_delete" ON public.club_comments FOR DELETE
  USING (auth.uid() = author_id);

DROP POLICY IF EXISTS "club_activities_select" ON public.club_activities;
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

DROP POLICY IF EXISTS "club_activities_own_write" ON public.club_activities;
CREATE POLICY "club_activities_own_write" ON public.club_activities FOR ALL
  USING (auth.uid() = actor_id)
  WITH CHECK (auth.uid() = actor_id);

DROP POLICY IF EXISTS "club_activity_likes_select" ON public.club_activity_likes;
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

DROP POLICY IF EXISTS "club_activity_likes_own_write" ON public.club_activity_likes;
CREATE POLICY "club_activity_likes_own_write" ON public.club_activity_likes FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
