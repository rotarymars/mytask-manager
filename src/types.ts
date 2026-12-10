export type DateKey = string;

export interface Tag {
  id: string;
  name: string;
  color: string;
  updatedAt: number;
}

export interface Session {
  start: number;
  end: number;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  tagIds: string[];
  date: DateKey | null;
  start: number | null;
  end: number | null;
  estimate: number | null;
  done: boolean;
  doneAt: number | null;
  sessions: Session[];
  routineId: string | null;
  routineDate: DateKey | null;
  createdAt: number;
  updatedAt: number;
  virtual?: boolean;
}

export type Repeat =
  | { type: 'daily'; interval: number }
  | { type: 'weekly'; interval: number; days: number[] }
  | { type: 'monthly'; day: number };

export interface Routine {
  id: string;
  title: string;
  notes: string;
  tagIds: string[];
  repeat: Repeat;
  startDate: DateKey;
  start: number | null;
  end: number | null;
  estimate: number | null;
  active: boolean;
  skips: DateKey[];
  createdAt: number;
  updatedAt: number;
}

export interface Timer {
  taskId: string;
  start: number;
}

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  weekStart: 0 | 1;
  dayStart: number;
  dayEnd: number;
  theme: Theme;
  askDuration: boolean;
}

export interface AppState {
  version: 1;
  tasks: Task[];
  tags: Tag[];
  routines: Routine[];
  timer: Timer | null;
  deleted: Record<string, number>;
  settings: Settings;
}
