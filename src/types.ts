export type DateKey = string;

export interface Task {
  id: string;
  title: string;
  date: DateKey | null;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
}

export interface AppState {
  version: 1;
  tasks: Task[];
}
