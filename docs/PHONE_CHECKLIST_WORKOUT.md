# Phone Test Checklist — Workout Screen (Phase C / Workout v2)

No native rebuild or APK install is required (JavaScript-only Metro reload).

## 0. Connect & Reload on Phone

1. Ensure your phone and PC share the same Wi-Fi network.
2. Open the installed **Calopace** dev-client APK, connect to the LAN Metro server on port **`8082`**, and tap **Reload** if updating an active session.
3. Open the **Train** tab.

---

## 1. Pre-Workout Screen, History-Driven Suggestion & Units

- [ ] **`kg / lb` toggle:** Tap **kg** / **lb** in the top-right header. Verify weights re-render cleanly (`2.5 kg` vs `5 lb` plate steps) and stay saved across an app reload.
- [ ] **History suggestion (never locked):** Verify **Suggested Next** highlights the workout type trained least recently (e.g., `Pull Day` if `Push` was trained yesterday), while every chip (`Push`, `Pull`, `Legs`, `Upper`, `Lower`, `Full Body`, `Empty`) starts in 1 tap.
- [ ] **My Routines & Workout History:** Confirm saved routines show a **Start** button and past sessions show **Copy** and **Edit** buttons.

---

## 2. Repeat Workout & First-Ever Search Flow

### A. `"Repeat last Pull"` (Target <= 18 taps)

1. Tap **Repeat last Pull** (`Tap 1`) → verify all 5 exercises load immediately with 3 pre-filled sets from the previous Pull session and the live elapsed timer starts ticking.
2. Check off each of the 15 pre-filled sets (`Taps 2–16`):
   - [ ] Confirm phone vibrates lightly on check.
   - [ ] Confirm sticky **Rest Timer** bar starts automatically and displays **-15s / +15s / Skip**.
   - [ ] Turn the phone screen off for ~10 seconds and wake it back up → verify both elapsed workout timer and rest timer count accurately from timestamps with zero drift. _(If notifications were already enabled in Android Settings, a local "Rest complete" notification fires at countdown end.)_
3. Tap **Finish** (`Tap 17`) → verify Summary displays Duration, Working Sets (`15`), Total Volume, and any PRs (`Heaviest Weight`, `Most Reps @ Weight`, `Est 1RM (Epley)`).
4. Optionally tap **Save Routine**, then tap **Done** (`Tap 18`).

### B. First-Ever Pull Day via `"Add Exercise"` (Target <= 35 taps)

1. Tap **Pull** (`Tap 1`) → tap **Add Exercise** (`Tap 2`).
2. Confirm **Exercise search input** is the **ONLY search bar** on the Workout screen.
3. Check filtering:
   - [ ] Confirm stretching/cardio items are hidden during normal strength search unless **+ Cardio / Stretching** is toggled OR you explicitly type e.g. `hamstring stretch` or `treadmill running`.
   - [ ] Search `rdl` → verify `Romanian Deadlift (RDL)` ranks #1 cleanly.
   - [ ] Search a movement with variants (`bench press`) → tap **`+N`** badge to inspect collapsed near-duplicates.
   - [ ] Search a nonsense string → tap **`+ Create ...`** to verify private custom exercise creation.
4. Pick 5 Pull exercises (each tap adds 3 pre-filled sets immediately while keeping the sheet open) → tap **Done (5)** → check off your sets → **Finish** → **Done**.

---

## 3. Set Types, Warm-Up Toggle, Progression Chip, Past Session & Cardio

- [ ] **Try progression chip:** When an exercise shows **`Try X kg — ...`**, tap it to fill working sets (verify never forced).
- [ ] **Warm-up toggle & PR exclusion:** Tap set number `1` to turn it into **`W` (Warm-up)**, set a heavy weight on that warm-up, log a lighter working set, tap **Finish** → confirm summary excludes the warm-up from Working Sets, Total Volume, and PRs.
- [ ] **Set types:** Add **Push-Ups** (`bodyweight`), **Plank** (`timed` in seconds), and **Assisted Pull-Up** (`assisted`, negative assistance `-20 kg`) and verify all check off cleanly; switch set type via the card's Set Type pill (`Weighted / Bodyweight / +Weight BW / Assisted (-) / Timed / Dist/Time`).
- [ ] **Edit, Delete & Copy past session:** Open any past session via **Edit**, rename it, edit a set weight/rep directly, test **Copy Session**, or **Delete** → tap **Undo** on the bottom toast to restore.
- [ ] **Cardio & Blocked/Sensitive check:** Log cardio (`Running`, `30` min, `5` km) and verify `(not added to food budget)` appears; toggle Sensitive/Blocked mode and verify zero calorie burn numbers appear anywhere on Train.
