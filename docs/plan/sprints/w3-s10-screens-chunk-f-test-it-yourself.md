> **Copy. Do not edit here.** The source of truth is Arnav's `master-plan/sprints/w3-s10-screens-chunk-f-test-it-yourself.md`. Change the source first, then run `pnpm docs:mirror-plan`.

# S10 chunk F · Save, versions and history: test it yourself

Back to [S10's page](S10-scenarios-and-financial-memory.md). Written 2 Dec 2026 by the `w3-s10-screens` stream.

Start the app (`pnpm dev` in `stratiqai-v1-s10f`), and leave Nova's live model switched off. Nothing here is charged. **A save is permanent:** a saved version and its history entry are never changed or deleted. So run steps 6–13 on a test company (Sandbox Co), not a real founder's.

**On the practice tour** (no sign-in needed):

1. Open <http://localhost:3000/design/app/lab>. Under Nova's read, the save box is greyed. It says "Practice tour: saving is off.", and its button can't be pressed.
2. Below it, **Saved versions** says "Practice tour: nothing is saved, so there are no versions."
3. Open **Memory** (<http://localhost:3000/design/app/memory>). **Your decisions** is at the top, with the filters All, What-ifs saved, Alerts dismissed and Bank accounts. It says "Practice tour: nothing is saved…". The practice memories and the track record are still below it.

**Signed in as a member or view-only person:**

4. Open **Decision Lab**. The save box is greyed with "Only the owner and admins can save a what-if.". You can still try any what-if.
5. **Memory** shows **Your decisions** with your company's history. Members and viewers can read it.

**Signed in as the owner or an admin, on Sandbox Co:**

6. Open **Decision Lab**. Try a hire, type a reason of **2 characters**, and press **Save this what-if**. A red line says "A reason of 3 to 500 characters is needed." Nothing is saved.
7. Type a proper reason ("Hiring two engineers if the seed closes") and save. Within a few seconds it says **"Saved as version 1."**, followed by Nova's prediction ("Nova said the money lasts until …").
8. **Saved versions** now lists version 1, marked **In use**, with your name, today's date, your reason and Nova's prediction.
9. Without changing anything, save again with another reason. A red line says **"Nothing has changed since version 1."**
10. Change revenue growth and save as version 2. Tick versions 1 and 2. **Version 1 and version 2, side by side** shows each input, each reason, who saved it and when, and Nova's prediction that day.
11. Press **Open in the editor** on version 1. The editor and chart go back to version 1's choices. It's a try only, and nothing is saved.
12. Reload the page. The editor opens on **version 2**, the one in use.
13. Open **Memory**. **Your decisions** lists "Saved what-if version 2" and "Saved what-if version 1", newest first, each with who, when, why, "Changed …" and Nova's prediction. "What-ifs saved" shows the same two, and "Alerts dismissed" says "No alerts dismissed yet."
14. Open **Command Center**. Every card is the same as before the saves. Custom shows on the what-if chart only.
