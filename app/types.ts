// types.ts
import { Task } from './task';

export type RootStackParamList = {
  SplashScreen: undefined;
  Home: undefined;
  Create: undefined;
  Detail: { task: Task };
  Edit: { task: Task };
};
