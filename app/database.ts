import * as SQLite from 'expo-sqlite';
import { Task } from './task';

class Database {
  private db: SQLite.SQLiteDatabase | null = null;

  // 🔹 Inisialisasi Database
  async init(): Promise<void> {
    try {
      // Open database
      this.db = await SQLite.openDatabaseAsync('tasks.db');
      
      console.log('📦 Database opened successfully');

      // Create table jika belum ada
      await this.db.execAsync(`
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          completed INTEGER NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        );
      `);

      console.log('✅ Database initialized successfully');
    } catch (error) {
      console.error('❌ Database initialization error:', error);
      throw error;
    }
  }

  // 🔹 Helper: Pastikan database sudah init
  private ensureDbInitialized(): SQLite.SQLiteDatabase {
    if (!this.db) {
      throw new Error('Database not initialized. Call init() first.');
    }
    return this.db;
  }

  // 🔹 Create Task
  async createTask(task: Task): Promise<boolean> {
    try {
      const db = this.ensureDbInitialized();
      
      const result = await db.runAsync(
        `INSERT INTO tasks (id, title, description, completed, createdAt, updatedAt) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          task.id,
          task.title,
          task.description,
          task.completed ? 1 : 0,
          task.createdAt,
          task.updatedAt,
        ]
      );

      console.log('✅ Task created:', task.id, result);
      return true;
    } catch (error) {
      console.error('❌ Error creating task:', error);
      return false;
    }
  }

  // 🔹 Get All Tasks
  async getAllTasks(): Promise<Task[]> {
    try {
      const db = this.ensureDbInitialized();
      
      const rows = await db.getAllAsync<Task>(
        'SELECT * FROM tasks ORDER BY createdAt DESC'
      );

      // Convert completed dari INTEGER (0/1) ke BOOLEAN
      return rows.map((row) => ({
        ...row,
        completed: row.completed === 1,
      }));
    } catch (error) {
      console.error('❌ Error getting all tasks:', error);
      return [];
    }
  }

  // 🔹 Get Task By ID
  async getTaskById(id: string): Promise<Task | null> {
    try {
      const db = this.ensureDbInitialized();
      
      const row = await db.getFirstAsync<Task>(
        'SELECT * FROM tasks WHERE id = ?',
        [id]
      );

      if (!row) {
        console.log('⚠️ Task not found:', id);
        return null;
      }

      // Convert completed dari INTEGER ke BOOLEAN
      return {
        ...row,
        completed: row.completed === 1,
      };
    } catch (error) {
      console.error('❌ Error getting task by id:', error);
      return null;
    }
  }

  // 🔹 Update Task
  async updateTask(task: Task): Promise<boolean> {
    try {
      const db = this.ensureDbInitialized();
      
      console.log('📝 Updating task:', task.id, task);

      const result = await db.runAsync(
        `UPDATE tasks 
         SET title = ?, 
             description = ?, 
             completed = ?, 
             updatedAt = ? 
         WHERE id = ?`,
        [
          task.title,
          task.description,
          task.completed ? 1 : 0,
          task.updatedAt,
          task.id,
        ]
      );

      console.log('✅ Task updated:', task.id, result);
      return result.changes > 0;
    } catch (error) {
      console.error('❌ Error updating task:', error);
      return false;
    }
  }

  // 🔹 Delete Task
  async deleteTask(id: string): Promise<boolean> {
    try {
      const db = this.ensureDbInitialized();
      
      const result = await db.runAsync(
        'DELETE FROM tasks WHERE id = ?',
        [id]
      );

      console.log('✅ Task deleted:', id, result);
      return result.changes > 0;
    } catch (error) {
      console.error('❌ Error deleting task:', error);
      return false;
    }
  }

  // 🔹 Search Tasks
  async searchTasks(query: string): Promise<Task[]> {
    try {
      const db = this.ensureDbInitialized();
      
      const searchPattern = `%${query}%`;
      const rows = await db.getAllAsync<Task>(
        `SELECT * FROM tasks 
         WHERE title LIKE ? OR description LIKE ? 
         ORDER BY createdAt DESC`,
        [searchPattern, searchPattern]
      );

      return rows.map((row) => ({
        ...row,
        completed: row.completed === 1,
      }));
    } catch (error) {
      console.error('❌ Error searching tasks:', error);
      return [];
    }
  }

  // 🔹 Get Task Count
  async getTaskCount(): Promise<{ total: number; completed: number; pending: number }> {
    try {
      const db = this.ensureDbInitialized();
      
      const totalRow = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) as count FROM tasks'
      );
      const completedRow = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) as count FROM tasks WHERE completed = 1'
      );

      const total = totalRow?.count || 0;
      const completed = completedRow?.count || 0;
      const pending = total - completed;

      return { total, completed, pending };
    } catch (error) {
      console.error('❌ Error getting task count:', error);
      return { total: 0, completed: 0, pending: 0 };
    }
  }

  // 🔹 Clear All Tasks (for testing)
  async clearAllTasks(): Promise<boolean> {
    try {
      const db = this.ensureDbInitialized();
      
      await db.runAsync('DELETE FROM tasks');
      console.log('✅ All tasks cleared');
      return true;
    } catch (error) {
      console.error('❌ Error clearing tasks:', error);
      return false;
    }
  }

  // 🔹 Close Database
  async close(): Promise<void> {
    try {
      if (this.db) {
        await this.db.closeAsync();
        this.db = null;
        console.log('📦 Database closed');
      }
    } catch (error) {
      console.error('❌ Error closing database:', error);
    }
  }
}

// Export singleton instance
export const database = new Database();