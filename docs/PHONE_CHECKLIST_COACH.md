# Phone Checklist — Coach & Live AI Wiring

Run these checks on your Android phone while Metro is running (reload after pulling `coach-ai-live-wiring`).

1. **Title-only header in Coach**
   - Open **Ask AI Coach**.
   - Expected: Header shows only the back button and **"Ask AI Coach"** (no subtitle or extra badge).

2. **Greeting gets a normal reply, never a log card**
   - Send `"Hello"`.
   - Expected: Friendly text reply, **zero** confirmation/log cards.

3. **Contextual quick replies**
   - Tap **"What should I eat?"**.
   - Expected: Up to 3 verified catalog foods fitting remaining macros (no calorie numbers shown if sensitive/blocked mode is on).
   - Tap **"Why did my target change?"**.
   - Expected: Explains target change using the engine's reason (or notes no recent change).

4. **Log confirmation — nothing saved until Confirm**
   - Send `"2 rotis and a katori dal for dinner"`.
   - Expected: A confirmation card appears with database-computed nutrition. Leaving without tapping **Confirm** saves nothing.

5. **Unresolved food actions**
   - Send an unknown dish name (e.g., `"1 bowl alien soup"`).
   - Expected: Shows `"I couldn't find..."` with **Search**, **Create food**, and **Build from ingredients** buttons.

6. **Food tab Quick text log AI fallback**
   - Open **Food**, type a meal sentence into the search bar, and tap **Quick text log**.
   - Expected: Matches into Tray for review (never auto-saves). Works offline using local parser.
