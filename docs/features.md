# Features

## Shipped

- **Home, Catálogo, and shell polish** — `/` is live without mock fixtures in a hero + two-column desktop layout, displaying real IRA + empirical campus standing (when available), persisted `localStorage` tracked disciplines (toggled from `/catalogo/[id]`), recent published materials, featured catalog disciplines, and a working global search bar aligned in the `AppShell` header. Unfinished routes (`/calendario`, `/fluxograma`, `/perfil`) are hidden from navigation while gated behind `UnderConstruction`.
- **Opiniões (course/professor feedback), wired end-to-end** — `/opinioes` (search + browse by discipline/professor), `/opinioes/professor/[disciplineId]` (combined cross-semester professor view with on-demand offering creation via `POST /offerings`), and `/opinioes/[offeringId]` (stats, anonymous comments, submission form), backed by the real API (`offerings` + `feedback` modules). Feedback is scoped to a discipline+professor+semester offering with a cryptographically anonymous voter hash — see `docs/vision.md` → Resolved decisions. Catálogo detail's "Opiniões por professor" section is wired to the same API.
- **Opiniões display fixes** — dropped the aggregated "overall rating" star (violated the no-professor-rating policy) in favor of unlabeled per-topic bars (`MiniBars`) plus a plain-language summary (`summarizeProfessor`), reused across the Opiniões list, the professor+discipline general view, and Catálogo detail. `/opinioes` and `/catalogo` now sort by engagement (opinion/material count) instead of alphabetically, and both share the same grid/hover/accent-bar treatment.
- **Opiniões writing-flow fixes** — the unauthenticated-submit prompt now shows proactively when the dialog opens (not just after a failed submit), with a direct login link; `FeedbackForm` pre-fills with the user's own previous answers via `GET /feedback/offering/:id/mine`; a user can delete their own submitted opinion (`DELETE /feedback/offering/:id/mine`); and the professor general view's "Dar minha opinião" no longer defaults to the most-recent semester — a student can type any semester, and `POST /offerings` finds or creates that discipline+professor+semester offering on the spot.
- **Materiais + admin moderation queue, wired end-to-end** — `/materiais` (search + filter by type + sort by helpfulness), `/materiais/[id]` (detail, authenticated download, idempotent "Isso me ajudou" voting), `/materiais/enviar` (multipart upload into pending queue with optional anonymity), and `/admin/moderacao` (admin queue with download, approve, and reject), backed by `materials` routes and local disk storage.
- **Calculadora de IRA, analytics, and What-If simulator** — `/ira` supports manual entry, SIGAA PDF transcript parsing, empirical campus histogram/KDE comparisons and Top 5/10 rankings served privately via `/api/ira/campus`, multi-semester scenario simulation, and discipline-level analytics.
- **Cardápio do RU (Quixadá)** — `/cardapio` shows the week's menu (Mon–Fri, almoço/jantar, plus desjejum when the RU fills it in) with week navigation, allergen chips and an "evitar glúten/lactose" filter; Home has a "Hoje no RU" card. Data is scraped on demand from the UFC RU site by the backend `menu` module and cached in memory (no database) — see `docs/architecture.md`.

## Backlog — Core (build first)

- **Wire remaining frontend screens to the backend API** — Home, Catálogo, Opiniões, and Materiais are wired (see Shipped); Calendário, Perfil/session header, and Fluxograma still run on mock/local data.

## Backlog — Later phases

- **Degree flowchart simulator** — visualize the degree plan, simulate skipping/adding prerequisites and electives, see the effect on graduation timeline.
- **GPA/IRA tracking with percentile ranking** — track GPA and see standing relative to peers in the same program.
- **In-app document viewer** — highlight, annotate, and generate summaries/practice questions from uploaded materials.
- **Professor contact directory** — contact info prioritized by each professor's preferred channel (institutional email, Discord, Telegram).
- **Forum + study rooms** — structured Q&A, virtual study room scheduling, monitoria organization.

## Decisions carried from the prior iteration (Academy)

- **Professor/teacher ratings were previously rejected** — reputational-abuse and relationship-friction risk from publicly rating identifiable staff. Revisited and resolved for QuixHub's Opiniões feature by scoping to structured workload/logistics fields only (no rating of the professor as a person) plus a cryptographic voter-anonymity hash — see `docs/vision.md` → Resolved decisions.
- **Grade privacy** — grade-related data should stay local-first by default with opt-in sync, not required auth, per the prior privacy model.

## if the historic not have a grade, it will placeholder
## when up another historic, exclude the existente
## normal curve, percentil 
