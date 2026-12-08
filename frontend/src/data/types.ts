export interface Discipline {
  id: string;
  code: string;
  name: string;
  workload: number;
  semester: string;
  description: string;
  prerequisites: string[];
  materialsCount: number;
  ratingLevel: 1 | 2 | 3 | 4 | 5;
  rating: number;
  responses: number;
  tracked: boolean;
  accent: 'accent' | 'accent2' | 'accent3' | 'accent4';
}

export interface Offering {
  id: string;
  disciplineId: string;
  professor: string;
  semester: string;
}

export interface OfferingSearchResult extends Offering {
  disciplineName: string;
  disciplineCode: string;
  disciplineAccent: Discipline['accent'];
}

export interface OfferingWithDiscipline extends Offering {
  discipline: { id: string; name: string; code: string };
}

export interface OfferingStats {
  materialQuality: number;
  examDifficulty: number;
  workDifficulty: number;
  attendance: string;
  groupWork: string;
  totalReviews: number;
}

export type CommentStatus = 'published' | 'pending' | 'rejected';

export interface FeedbackComment {
  comment: string;
  createdAt: string;
}

export interface PendingComment {
  id: string;
  offeringId: string;
  disciplineId: string;
  disciplineName: string;
  disciplineCode: string;
  professor: string;
  semester: string;
  comment: string;
  moderationReason: string | null;
  createdAt: string;
}

export interface MyFeedback {
  materialQuality: number | null;
  examDifficulty: number | null;
  workDifficulty: number | null;
  attendance: string | null;
  groupWork: string | null;
  comment: string | null;
  commentStatus?: CommentStatus;
  moderationReason?: string | null;
}

export interface MyFeedbackItem extends MyFeedback {
  offeringId: string;
  disciplineId: string;
  disciplineName: string;
  disciplineCode: string;
  professor: string;
  semester: string;
  commentStatus: CommentStatus;
  moderationReason: string | null;
  createdAt: string;
}

export interface DisciplineProfessorStats {
  professor: string;
  stats: OfferingStats;
  semesters: string[];
}

export type MaterialType = 'prova' | 'resumo' | 'codigo' | 'trabalho';

export interface Material {
  id: string;
  disciplineId: string;
  disciplineName?: string;
  disciplineCode?: string;
  type: MaterialType;
  title: string;
  fileKind: string;
  note?: string | null;
  helpfulCount: number;
  hasVoted?: boolean;
  addedAt: string;
  anonymous: boolean;
  uploader?: string;
  status: 'published' | 'pending' | 'rejected';
  moderationReason?: string | null;
}

export interface CalendarEvent {
  id: string;
  disciplineId: string;
  disciplineName?: string;
  disciplineCode?: string;
  disciplineAccent?: Discipline['accent'];
  title: string;
  date: string;
  kind: 'prova' | 'entrega' | 'seminario';
  confirmations: number;
  confirmed: boolean;
  linkedMaterialId?: string;
  linkedMaterialTitle?: string;
  isOwner?: boolean;
}

export interface IraEntry {
  id: string;
  disciplineName: string;
  disciplineId?: string;
  disciplineCode?: string;
  grade: number;
  workload: number;
  situacao?: 'aprovado' | 'reprovado' | 'em_andamento' | 'trancado' | 'outro';
  source: 'manual' | 'pdf';
  /** Academic period the discipline was taken in (e.g. "2025.1" from a PDF
   * import, or the catalog's semester label for a manual entry). Entries
   * without one are grouped under "Outros" in the UI. */
  semester?: string;
}

export interface IraState {
  entries: IraEntry[];
  updatedAt: string;
}

export interface FluxogramaNode {
  id: string;
  kind: 'catalog' | 'custom';
  disciplineId?: string;
  label: string;
  position: { x: number; y: number };
}

export interface FluxogramaEdge {
  id: string;
  source: string;
  target: string;
  origin: 'catalog' | 'manual';
}

export interface FluxogramaState {
  nodes: FluxogramaNode[];
  edges: FluxogramaEdge[];
  updatedAt: string;
}

// RU menu — mirrors backend/src/modules/menu (scraped from the UFC site).
export type MealKind = 'desjejum' | 'almoco' | 'jantar';

export interface MenuItem {
  name: string;
  /** Allergen keys from the source, e.g. `lactose`, `gluten`. */
  allergens: string[];
}

export interface MenuCategory {
  /** Stable key, e.g. `principal`, `vegetariano`, `guarnicao`. */
  key: string;
  label: string;
  items: MenuItem[];
}

export interface Meal {
  kind: MealKind;
  label: string;
  categories: MenuCategory[];
}

export interface DayMenu {
  date: string;
  status: 'published' | 'not_published' | 'error';
  meals: Meal[];
  sourceUrl: string;
}

export interface WeekMenu {
  restaurant: { id: number; name: string; url: string };
  weekStart: string;
  weekEnd: string;
  today: string;
  prevWeek: string | null;
  nextWeek: string | null;
  days: DayMenu[];
}
