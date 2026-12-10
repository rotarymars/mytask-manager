export type DateKey = string;

export interface Tag {
  id: string;
  name: string;
  color: string;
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
  createdAt: number;
}

export interface Timer {
  taskId: string;
  start: number;
}

export interface AppState {
  version: 1;
  tasks: Task[];
  tags: Tag[];
  timer: Timer | null;
}
