# PageTurn

PageTurn is a personal EPUB reader, digital bookshelf, and reading habit tracker designed for focused reading on desktop and mobile. Upload DRM-free EPUB books, customize the page surface and typography, save highlights and notes, and continue reading even when you are offline.

## What You Can Do

- **Custom Reader**: Switch between Daylight, Paper, E-Ink, and Dark page surfaces; choose Serif, Sans, or OpenDyslexic typefaces; adjust font size, line spacing, page width, two-page spread view, reading ruler, or full-screen Zen Mode.
- **Notes & Lookup**: Highlight passages in five colors, attach notes, save bookmarks, look up word definitions inline, search inside books, listen with Read Aloud, and export notes to Markdown.
- **Bookshelf & Collections**: Browse books in interactive carousels, grid view, or list view; organize your library with custom shelves and color tags; and edit book covers or details anytime.
- **Offline Support**: Keep reading without an internet connection. Recent books, reading progress, highlights, and bookmarks stay available locally and sync once you reconnect.
- **Reading Habits**: Track daily reading goals, reading streaks, sessions, and backups through settings export.
- **Quick Search**: Press `Cmd+K` (`Ctrl+K` on Windows/Linux) anywhere to jump between pages, adjust reader settings, or open a book.

## Getting Started

### Requirements

- Node.js 20 or newer
- A Supabase project (with Google authentication enabled)

### 1. Install Dependencies

```bash
git clone https://github.com/theprachurya/PageTurn.git
cd PageTurn
npm install
```

### 2. Add Environment Variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
```

### 3. Set Up the Database

Open the SQL Editor in your Supabase dashboard and run these files in order:

1. `supabase/migration.sql`
2. `supabase/phase1.sql`
3. `supabase/phase2.sql`
4. `supabase/phase3.sql`
5. `supabase/migrations/20260811151900_add_highlight_text.sql`
6. `supabase/migrations/20260811153000_analytics_wpm.sql`

### 4. Run or Build

Start the local development server:

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

Other useful commands:

```bash
npm run build   # Build the app for production
npm start       # Start the production server after building
npm test        # Run tests
npm run lint    # Run code checks
```

## License

MIT License
