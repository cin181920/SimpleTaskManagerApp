import { database } from './database';
import { Task } from './task';

class SyncService {
  private isSyncing = false;
  private pendingChanges: Task[] = [];


  async syncToServer(tasks: Task[]): Promise<boolean> {
    try {
      
      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      console.log('Synced tasks to server:', tasks.length);
      return true;
    } catch (error) {
      console.error('Sync failed:', error);
      return false;
    }
  }

  // Sync local database with server
  async performSync(): Promise<boolean> {
    if (this.isSyncing) {
      console.log('Sync already in progress');
      return false;
    }

    try {
      this.isSyncing = true;
      
      // Get all tasks from local database
      const localTasks = await database.getAllTasks();
      
      // Sync to server
      const success = await this.syncToServer(localTasks);
      
      if (success) {
        this.pendingChanges = [];
      }
      
      return success;
    } catch (error) {
      console.error('Sync error:', error);
      return false;
    } finally {
      this.isSyncing = false;
    }
  }

  // Add task to pending changes
  addPendingChange(task: Task) {
    this.pendingChanges.push(task);
  }

  // Get pending changes count
  getPendingChangesCount(): number {
    return this.pendingChanges.length;
  }

  // Check if syncing
  getIsSyncing(): boolean {
    return this.isSyncing;
  }
}

export const syncService = new SyncService();

