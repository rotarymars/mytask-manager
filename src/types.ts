export type DateKey = string;

export interface Tag {
  id: string;
  name: string;
  color: string;
  updatedAt: number;
}

export interface TaskType {
  id: string;
  name: string;
  updatedAt: number;
}

export interface TimeMode {
  id: string;
  name: string;
  color: string;
  updatedAt: number;
}

export interface ModeSpan {
  start: number;
  end: number;
  modeId: string;
}

export interface ModeDay {
  id: string;
  spans: ModeSpan[];
  updatedAt: number;
}

export interface Session {
  start: number;
  end: number;
  at?: number;
}

export interface Comment {
  id: string;
  text: string;
  at: number;
}

export interface Task {
  id: string;
  title: string;
  parentId: string | null;
  notes: string;
  tagIds: string[];
  typeId: string | null;
  modeIds: string[];
  date: DateKey | null;
  deadline: DateKey | null;
  start: number | null;
  end: number | null;
  estimate: number | null;
  asPlanned: boolean;
  done: boolean;
  doneAt: number | null;
  sessions: Session[];
  comments: Comment[];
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
  typeId: string | null;
  modeIds: string[];
  repeat: Repeat;
  startDate: DateKey;
  start: number | null;
  end: number | null;
  estimate: number | null;
  asPlanned: boolean;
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
  types: TaskType[];
  modes: TimeMode[];
  modeWeek: ModeDay[];
  modeDays: ModeDay[];
  routines: Routine[];
  timers: Timer[];
  deleted: Record<string, number>;
  settings: Settings;
}
