export type DateKey = string;

export interface Task {
  id: string;
  title: string;
  notes: string;
  date: DateKey | null;
  estimate: number | null;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
}

export interface AppState {
  version: 1;
  tasks: Task[];
}
