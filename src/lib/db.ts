import * as SQLite from 'expo-sqlite';

/**
 * Kalıcı yerel hafıza (SQLite). Veriler yalnızca cihazda tutulur.
 */
let db: SQLite.SQLiteDatabase | null = null;

const SCHEMA_VERSION = 1;

export function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync('jarvis.db');
    migrate(db);
  }
  return db;
}

function migrate(d: SQLite.SQLiteDatabase) {
  d.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = d.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const v = row?.user_version ?? 0;
  if (v < 1) {
    d.execSync(`
      CREATE TABLE IF NOT EXISTS conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL DEFAULT 'Yeni sohbet',
        summary TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, id);
      CREATE TABLE IF NOT EXISTS memories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL DEFAULT 'fact',
        content TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        due_at INTEGER,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS reminders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        fire_at INTEGER NOT NULL,
        notification_id TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS model_state (
        model_id TEXT PRIMARY KEY,
        path TEXT NOT NULL,
        bytes INTEGER NOT NULL,
        sha256 TEXT,
        verified INTEGER NOT NULL DEFAULT 0,
        last_load_ok INTEGER,
        last_load_error TEXT,
        updated_at INTEGER NOT NULL
      );
    `);
  }
  d.execSync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

const now = () => Date.now();

// ---------- Ayarlar ----------
export interface Settings {
  systemPrompt: string;
  userName: string;
  speakReplies: boolean;
  ttsSpeed: number;
  sttModelId: string;
  ttsModelId: string;
  llmModelId: string | null;
  contextLength: number;
  useGpu: boolean;
  showThinking: boolean;
  memoryEnabled: boolean;
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  systemPrompt:
    'Sen JARVIS adında, kullanıcının telefonunda tamamen çevrimdışı çalışan yardımsever bir kişisel asistansın. Her zaman Türkçe, kısa ve net yanıt ver. Bilmediğin şeyi uydurma.',
  userName: '',
  speakReplies: true,
  ttsSpeed: 1.0,
  sttModelId: 'whisper-base-q5_1',
  ttsModelId: 'piper-tr-dfki-medium',
  llmModelId: null,
  contextLength: 4096,
  useGpu: true,
  showThinking: false,
  memoryEnabled: true,
  onboarded: false,
};

export function getSettings(): Settings {
  const rows = getDb().getAllSync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const s: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key in s) {
      try {
        (s as unknown as Record<string, unknown>)[r.key] = JSON.parse(r.value);
      } catch {
        /* bozuk değer: varsayılan kullanılır */
      }
    }
  }
  return s;
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  getDb().runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(value));
}

// ---------- Sohbetler ----------
export interface Conversation {
  id: number;
  title: string;
  summary: string | null;
  created_at: number;
  updated_at: number;
}
export interface Message {
  id: number;
  conversation_id: number;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  created_at: number;
}

export function createConversation(title = 'Yeni sohbet'): number {
  const r = getDb().runSync('INSERT INTO conversations (title, created_at, updated_at) VALUES (?, ?, ?)', title, now(), now());
  return Number(r.lastInsertRowId);
}
export function listConversations(): Conversation[] {
  return getDb().getAllSync<Conversation>('SELECT * FROM conversations ORDER BY updated_at DESC LIMIT 200');
}
export function renameConversation(id: number, title: string) {
  getDb().runSync('UPDATE conversations SET title = ? WHERE id = ?', title, id);
}
export function setConversationSummary(id: number, summary: string) {
  getDb().runSync('UPDATE conversations SET summary = ? WHERE id = ?', summary, id);
}
export function deleteConversation(id: number) {
  getDb().runSync('DELETE FROM conversations WHERE id = ?', id);
}
export function getMessages(conversationId: number): Message[] {
  return getDb().getAllSync<Message>('SELECT * FROM messages WHERE conversation_id = ? ORDER BY id', conversationId);
}
export function addMessage(conversationId: number, role: Message['role'], content: string): number {
  const d = getDb();
  const r = d.runSync('INSERT INTO messages (conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)', conversationId, role, content, now());
  d.runSync('UPDATE conversations SET updated_at = ? WHERE id = ?', now(), conversationId);
  return Number(r.lastInsertRowId);
}
export function updateMessage(id: number, content: string) {
  getDb().runSync('UPDATE messages SET content = ? WHERE id = ?', content, id);
}
/** Geçmiş sohbetlerde anahtar kelime araması (alakalı bağlam için). */
export function searchMessages(terms: string[], excludeConversation: number, limit = 6): Message[] {
  if (!terms.length) return [];
  const where = terms.map(() => 'LOWER(content) LIKE ?').join(' OR ');
  return getDb().getAllSync<Message>(
    `SELECT * FROM messages WHERE conversation_id != ? AND role IN ('user','assistant') AND (${where}) ORDER BY id DESC LIMIT ?`,
    excludeConversation,
    ...terms.map((t) => `%${t}%`),
    limit,
  );
}

// ---------- Hafıza ----------
export interface Memory {
  id: number;
  kind: 'fact' | 'preference';
  content: string;
  created_at: number;
  updated_at: number;
}
export function listMemories(): Memory[] {
  return getDb().getAllSync<Memory>('SELECT * FROM memories ORDER BY updated_at DESC');
}
export function addMemory(content: string, kind: Memory['kind'] = 'fact'): number {
  const r = getDb().runSync('INSERT INTO memories (kind, content, created_at, updated_at) VALUES (?, ?, ?, ?)', kind, content.trim(), now(), now());
  return Number(r.lastInsertRowId);
}
export function updateMemory(id: number, content: string) {
  getDb().runSync('UPDATE memories SET content = ?, updated_at = ? WHERE id = ?', content.trim(), now(), id);
}
export function deleteMemory(id: number) {
  getDb().runSync('DELETE FROM memories WHERE id = ?', id);
}
export function wipeAllMemory() {
  getDb().execSync('DELETE FROM memories; DELETE FROM messages; DELETE FROM conversations;');
}

// ---------- Notlar / görevler / hatırlatıcılar ----------
export interface Note { id: number; title: string; body: string; created_at: number; updated_at: number }
export interface Task { id: number; title: string; done: number; due_at: number | null; created_at: number }
export interface Reminder { id: number; title: string; fire_at: number; notification_id: string | null; created_at: number }

export function listNotes(): Note[] {
  return getDb().getAllSync<Note>('SELECT * FROM notes ORDER BY updated_at DESC');
}
export function addNote(title: string, body = ''): number {
  return Number(getDb().runSync('INSERT INTO notes (title, body, created_at, updated_at) VALUES (?, ?, ?, ?)', title, body, now(), now()).lastInsertRowId);
}
export function updateNote(id: number, title: string, body: string) {
  getDb().runSync('UPDATE notes SET title = ?, body = ?, updated_at = ? WHERE id = ?', title, body, now(), id);
}
export function deleteNote(id: number) {
  getDb().runSync('DELETE FROM notes WHERE id = ?', id);
}
export function listTasks(): Task[] {
  return getDb().getAllSync<Task>('SELECT * FROM tasks ORDER BY done, COALESCE(due_at, 9e15), id DESC');
}
export function addTask(title: string, dueAt: number | null = null): number {
  return Number(getDb().runSync('INSERT INTO tasks (title, due_at, created_at) VALUES (?, ?, ?)', title, dueAt, now()).lastInsertRowId);
}
export function setTaskDone(id: number, done: boolean) {
  getDb().runSync('UPDATE tasks SET done = ? WHERE id = ?', done ? 1 : 0, id);
}
export function deleteTask(id: number) {
  getDb().runSync('DELETE FROM tasks WHERE id = ?', id);
}
export function listReminders(): Reminder[] {
  return getDb().getAllSync<Reminder>('SELECT * FROM reminders ORDER BY fire_at');
}
export function addReminder(title: string, fireAt: number, notificationId: string | null): number {
  return Number(getDb().runSync('INSERT INTO reminders (title, fire_at, notification_id, created_at) VALUES (?, ?, ?, ?)', title, fireAt, notificationId, now()).lastInsertRowId);
}
export function deleteReminder(id: number) {
  getDb().runSync('DELETE FROM reminders WHERE id = ?', id);
}

// ---------- Model durumu ----------
export interface ModelState {
  model_id: string;
  path: string;
  bytes: number;
  sha256: string | null;
  verified: number;
  last_load_ok: number | null;
  last_load_error: string | null;
  updated_at: number;
}
export function getModelStates(): ModelState[] {
  return getDb().getAllSync<ModelState>('SELECT * FROM model_state');
}
export function getModelState(id: string): ModelState | null {
  return getDb().getFirstSync<ModelState>('SELECT * FROM model_state WHERE model_id = ?', id);
}
export function saveModelState(s: Omit<ModelState, 'updated_at' | 'last_load_ok' | 'last_load_error'>) {
  getDb().runSync(
    'INSERT OR REPLACE INTO model_state (model_id, path, bytes, sha256, verified, last_load_ok, last_load_error, updated_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)',
    s.model_id, s.path, s.bytes, s.sha256, s.verified, now(),
  );
}
export function recordLoadResult(id: string, ok: boolean, error: string | null) {
  getDb().runSync('UPDATE model_state SET last_load_ok = ?, last_load_error = ?, updated_at = ? WHERE model_id = ?', ok ? 1 : 0, error, now(), id);
}
export function deleteModelState(id: string) {
  getDb().runSync('DELETE FROM model_state WHERE model_id = ?', id);
}
