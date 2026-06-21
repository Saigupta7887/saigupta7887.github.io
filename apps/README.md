# AP School Apps

Two free, low-cost web apps for Andhra Pradesh schools, built to run on cheap
Android phones and weak networks.

1. **📸 Photo Attendance** — take one photo of the class, faces are matched
   automatically against enrolled students, and absent students' parents get a
   one-tap WhatsApp message.
2. **📝 Homework Canvas** — teachers post homework, students submit a photo of
   their work, teachers review. Telugu + English.

> Live (once GitHub Pages is on): `https://saigupta7887.github.io/apps/`

---

## Why it's built this way (cheapest possible for a solo founder)

| Need | Choice | Cost |
|------|--------|------|
| Face recognition | **face-api.js in the browser** (runs on the phone) | ₹0 — no GPU/server |
| Storage (demo) | **localStorage** in the browser | ₹0 |
| WhatsApp (MVP) | **`wa.me` click-to-send links** | ₹0 — teacher taps to send |
| Hosting | **GitHub Pages** | ₹0 |
| Backend (when you scale) | **Supabase free tier** | ₹0 to start |
| WhatsApp (automated) | **Meta WhatsApp Cloud API** | 1,000 free convos/month |

No accounts, servers, or API keys are needed to run the current demo — open it
and it works offline after the first load.

---

## How the attendance face-matching works
1. **Enroll** each student once: the webcam captures a face and face-api.js turns
   it into a 128-number "fingerprint" (a *descriptor*). Only the numbers are
   stored — **the photo never leaves the device.**
2. **Take attendance:** one class photo → all faces detected → each face matched
   to the nearest enrolled fingerprint (Euclidean distance, threshold ~0.55).
   Matched = present, everyone else = absent.
3. **Notify:** each absent student shows a green "WhatsApp parent" button that
   opens WhatsApp with a pre-filled message to that parent.

**Accuracy reality check:** group-photo recognition is imperfect (lighting, small
or turned faces, kids moving). Always let the teacher review/correct before
sending. Good enrollment photos and a well-lit class photo help a lot.

---

## Roadmap

### Attendance
- [x] In-browser enrollment + class-photo matching (this demo)
- [x] WhatsApp links for absentees (`wa.me`)
- [ ] Teacher confirm/override screen before marking final
- [ ] Move enrolled students + daily records to Supabase (multi-device, backup)
- [ ] Automated WhatsApp via Meta Cloud API + approved templates (Supabase Edge Function)
- [ ] Attendance history, monthly reports, per-class registers

### Homework Canvas
- [x] Teacher posts homework, student submits photo (this demo)
- [x] Telugu / English UI
- [ ] Real accounts & roles (teacher/student/parent/admin) via Supabase Auth
- [ ] Teacher grading + feedback + marks
- [ ] Per-class/section/subject organization, due-date reminders
- [ ] Installable PWA + offline submit queue (sync when network returns)

---

## ⚠️ Important: privacy & consent (do this before any real rollout)
Face data and children's data are **highly sensitive** under India's **DPDP Act
2023**, which requires **verifiable parental consent** for processing a minor's
data. Before using with real students:
- Get written parental consent for face enrollment and WhatsApp messaging.
- Keep face fingerprints on-device / in your own secured Supabase project; don't
  share them.
- Get district/school administration approval.

---

## Going live later — upgrade path
1. **Supabase (free):** create a project, add `students`, `attendance`,
   `assignments`, `submissions` tables. Replace the `load()`/`save()` localStorage
   functions in each `app.js` with Supabase queries.
2. **Automated WhatsApp:** create a Meta WhatsApp Cloud API app, get a number,
   submit message templates for approval, and send from a Supabase Edge Function
   (keeps your token secret). Swap the `wa.me` link for an API call.
3. **PWA:** add a `manifest.json` + service worker so it installs like an app and
   works offline.

---

## Move this into its own repo (when you want separation)
These apps currently live inside the `saigupta7887.github.io` Pages site because
that's where the build access was. To give them a dedicated home:
1. On GitHub click **New repository** → name it e.g. `ap-school-apps` → Public.
2. On your computer:
   ```bash
   git clone https://github.com/Saigupta7887/saigupta7887.github.io.git tmp
   cp -r tmp/apps/* my-new-folder/        # grab just the apps
   cd my-new-folder && git init
   git remote add origin https://github.com/Saigupta7887/ap-school-apps.git
   git add . && git commit -m "Initial import" && git push -u origin main
   ```
3. In the new repo: **Settings → Pages → Deploy from branch → main** to host it.

---

## Run locally
Any static server works, e.g.:
```bash
python3 -m http.server 8000
# then open http://localhost:8000/apps/
```
(The camera requires `https://` or `localhost`.)
