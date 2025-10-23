export interface Task {
  id: string;
  title: string;
  description: string;
  completed: boolean | number;
  createdAt: string;
  updatedAt: string;
}

export type SortOption = 'date-asc' | 'date-desc' | 'status' | 'title';

export interface TaskFormData {
  title: string;
  description: string;
}

export interface TaskFormErrors {
  title?: string;
  description?: string;
}

// 🔹 React Navigation Types
export type RootStackParamList = {
  Home: undefined;
  Create: undefined;
  Detail: {
    id: string;
    title: string;
    description: string;
    completed: string;
    createdAt: string;
    updatedAt: string;
  };
  Edit: {
    id: string;
    title: string;
    description: string;
    completed: string;
  };
};

