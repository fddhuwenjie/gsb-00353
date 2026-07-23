import { v4 as uuidv4 } from 'uuid';
import type { Board, CanvasElement, User, BoardMetadata, Template, VersionSnapshot, Comment, ShareLink } from '../types/index.js';
import { db } from '../database/db.js';

interface UserStore {
  [boardId: string]: {
    [userId: string]: User;
  };
}

class SQLiteStore {
  private users: UserStore = {};
  private maxUsersPerBoard = 10;

  createBoard(name: string): Board {
    const id = uuidv4();
    const now = Date.now();
    
    const stmt = db.prepare(`
      INSERT INTO boards (id, name, thumbnail, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(id, name, '', now, now);

    return {
      id,
      name,
      thumbnail: '',
      createdAt: now,
      updatedAt: now,
      elements: [],
    };
  }

  getBoard(id: string): Board | undefined {
    const stmt = db.prepare('SELECT * FROM boards WHERE id = ?');
    const boardRow = stmt.get(id) as {
      id: string;
      name: string;
      thumbnail: string;
      created_at: number;
      updated_at: number;
    } | undefined;

    if (!boardRow) return undefined;

    const elements = this.getElements(id);

    return {
      id: boardRow.id,
      name: boardRow.name,
      thumbnail: boardRow.thumbnail,
      createdAt: boardRow.created_at,
      updatedAt: boardRow.updated_at,
      elements,
    };
  }

  getBoardMetadata(id: string): BoardMetadata | undefined {
    const stmt = db.prepare(`
      SELECT id, name, thumbnail, created_at, updated_at
      FROM boards WHERE id = ?
    `);
    const row = stmt.get(id) as {
      id: string;
      name: string;
      thumbnail: string;
      created_at: number;
      updated_at: number;
    } | undefined;

    if (!row) return undefined;

    return {
      id: row.id,
      name: row.name,
      thumbnail: row.thumbnail,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  getAllBoards(): BoardMetadata[] {
    const stmt = db.prepare(`
      SELECT id, name, thumbnail, created_at, updated_at
      FROM boards ORDER BY updated_at DESC
    `);
    const rows = stmt.all() as Array<{
      id: string;
      name: string;
      thumbnail: string;
      created_at: number;
      updated_at: number;
    }>;

    return rows.map(row => ({
      id: row.id,
      name: row.name,
      thumbnail: row.thumbnail,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  updateBoard(id: string, updates: Partial<Board>): Board | undefined {
    const current = this.getBoard(id);
    if (!current) return undefined;

    const now = Date.now();
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.thumbnail !== undefined) {
      fields.push('thumbnail = ?');
      values.push(updates.thumbnail);
    }

    if (fields.length === 0) return current;

    fields.push('updated_at = ?');
    values.push(now);
    values.push(id);

    const stmt = db.prepare(`
      UPDATE boards SET ${fields.join(', ')} WHERE id = ?
    `);
    stmt.run(...values);

    return this.getBoard(id);
  }

  deleteBoard(id: string): boolean {
    const stmt = db.prepare('DELETE FROM boards WHERE id = ?');
    const result = stmt.run(id);
    delete this.users[id];
    return result.changes > 0;
  }

  copyBoard(id: string): Board | undefined {
    const original = this.getBoard(id);
    if (!original) return undefined;

    const newId = uuidv4();
    const now = Date.now();

    const insertBoard = db.prepare(`
      INSERT INTO boards (id, name, thumbnail, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertBoard.run(newId, `${original.name} (副本)`, original.thumbnail, now, now);

    if (original.elements.length > 0) {
      const insertElement = db.prepare(`
        INSERT INTO elements (id, board_id, type, data, z_index, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      original.elements.forEach((el, index) => {
        const newElementId = uuidv4();
        insertElement.run(
          newElementId,
          newId,
          el.type,
          JSON.stringify(el),
          index,
          now,
          now
        );
      });
    }

    return this.getBoard(newId);
  }

  addElement(boardId: string, element: CanvasElement): boolean {
    const board = this.getBoard(boardId);
    if (!board) return false;

    const now = Date.now();
    const zIndex = board.elements.length;

    const stmt = db.prepare(`
      INSERT INTO elements (id, board_id, type, data, z_index, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      element.id,
      boardId,
      element.type,
      JSON.stringify(element),
      zIndex,
      now,
      now
    );

    this.updateBoardTimestamp(boardId);
    return true;
  }

  updateElement(boardId: string, elementId: string, updates: Partial<CanvasElement>): boolean {
    const stmt = db.prepare('SELECT * FROM elements WHERE id = ? AND board_id = ?');
    const row = stmt.get(elementId, boardId) as {
      id: string;
      board_id: string;
      type: string;
      data: string;
      z_index: number;
      created_at: number;
      updated_at: number;
    } | undefined;

    if (!row) return false;

    const existingElement = JSON.parse(row.data) as CanvasElement;
    const updatedElement = { ...existingElement, ...updates };

    const updateStmt = db.prepare(`
      UPDATE elements SET data = ?, updated_at = ? WHERE id = ?
    `);
    updateStmt.run(JSON.stringify(updatedElement), Date.now(), elementId);

    this.updateBoardTimestamp(boardId);
    return true;
  }

  deleteElement(boardId: string, elementId: string): boolean {
    const stmt = db.prepare('DELETE FROM elements WHERE id = ? AND board_id = ?');
    const result = stmt.run(elementId, boardId);

    if (result.changes > 0) {
      this.updateBoardTimestamp(boardId);
      return true;
    }
    return false;
  }

  getElements(boardId: string): CanvasElement[] {
    const stmt = db.prepare(`
      SELECT data FROM elements WHERE board_id = ? ORDER BY z_index ASC
    `);
    const rows = stmt.all(boardId) as Array<{ data: string }>;

    return rows.map(row => JSON.parse(row.data) as CanvasElement);
  }

  private updateBoardTimestamp(boardId: string): void {
    const stmt = db.prepare('UPDATE boards SET updated_at = ? WHERE id = ?');
    stmt.run(Date.now(), boardId);
  }

  addUser(boardId: string, user: User): boolean {
    if (!this.getBoard(boardId)) return false;
    if (!this.users[boardId]) {
      this.users[boardId] = {};
    }
    if (Object.keys(this.users[boardId]).length >= this.maxUsersPerBoard) {
      return false;
    }
    this.users[boardId][user.id] = user;
    return true;
  }

  removeUser(boardId: string, userId: string): void {
    if (this.users[boardId]) {
      delete this.users[boardId][userId];
    }
  }

  updateUserCursor(boardId: string, userId: string, cursor: { x: number; y: number }): void {
    if (this.users[boardId]?.[userId]) {
      this.users[boardId][userId].cursor = cursor;
    }
  }

  getUsers(boardId: string): User[] {
    return Object.values(this.users[boardId] || {});
  }

  getUserCount(boardId: string): number {
    return Object.keys(this.users[boardId] || {}).length;
  }

  createTemplate(name: string, description: string, category: 'preset' | 'custom', elements: CanvasElement[], createdBy?: string): Template {
    const id = uuidv4();
    const now = Date.now();
    const stmt = db.prepare(`
      INSERT INTO templates (id, name, description, category, thumbnail, elements, created_at, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, name, description, category, '', JSON.stringify(elements), now, createdBy ?? null);
    return {
      id,
      name,
      description,
      category,
      thumbnail: '',
      elements,
      createdAt: now,
      createdBy,
    };
  }

  getTemplate(id: string): Template | undefined {
    const stmt = db.prepare('SELECT * FROM templates WHERE id = ?');
    const row = stmt.get(id) as {
      id: string;
      name: string;
      description: string;
      category: string;
      thumbnail: string;
      elements: string;
      created_at: number;
      created_by: string | null;
    } | undefined;
    if (!row) return undefined;
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      category: row.category as 'preset' | 'custom',
      thumbnail: row.thumbnail,
      elements: JSON.parse(row.elements),
      createdAt: row.created_at,
      createdBy: row.created_by ?? undefined,
    };
  }

  getAllTemplates(): Template[] {
    const stmt = db.prepare('SELECT * FROM templates ORDER BY created_at DESC');
    const rows = stmt.all() as Array<{
      id: string;
      name: string;
      description: string;
      category: string;
      thumbnail: string;
      elements: string;
      created_at: number;
      created_by: string | null;
    }>;
    return rows.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description,
      category: row.category as 'preset' | 'custom',
      thumbnail: row.thumbnail,
      elements: JSON.parse(row.elements),
      createdAt: row.created_at,
      createdBy: row.created_by ?? undefined,
    }));
  }

  deleteTemplate(id: string): boolean {
    const stmt = db.prepare('DELETE FROM templates WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  createVersionSnapshot(boardId: string, description?: string): VersionSnapshot | undefined {
    const board = this.getBoard(boardId);
    if (!board) return undefined;

    const countStmt = db.prepare('SELECT COUNT(*) as count FROM version_snapshots WHERE board_id = ?');
    const countResult = countStmt.get(boardId) as { count: number };

    if (countResult.count >= 30) {
      const oldestStmt = db.prepare('SELECT id FROM version_snapshots WHERE board_id = ? ORDER BY created_at ASC LIMIT 1');
      const oldest = oldestStmt.get(boardId) as { id: string } | undefined;
      if (oldest) {
        db.prepare('DELETE FROM version_snapshots WHERE id = ?').run(oldest.id);
      }
    }

    const id = uuidv4();
    const now = Date.now();
    const stmt = db.prepare(`
      INSERT INTO version_snapshots (id, board_id, elements, thumbnail, created_at, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, boardId, JSON.stringify(board.elements), board.thumbnail, now, description ?? '');

    return {
      id,
      boardId,
      elements: board.elements,
      thumbnail: board.thumbnail,
      createdAt: now,
      description: description ?? '',
    };
  }

  getVersionSnapshots(boardId: string): VersionSnapshot[] {
    const stmt = db.prepare('SELECT * FROM version_snapshots WHERE board_id = ? ORDER BY created_at DESC');
    const rows = stmt.all(boardId) as Array<{
      id: string;
      board_id: string;
      elements: string;
      thumbnail: string;
      created_at: number;
      description: string;
    }>;
    return rows.map(row => ({
      id: row.id,
      boardId: row.board_id,
      elements: JSON.parse(row.elements),
      thumbnail: row.thumbnail,
      createdAt: row.created_at,
      description: row.description,
    }));
  }

  getVersionSnapshot(id: string): VersionSnapshot | undefined {
    const stmt = db.prepare('SELECT * FROM version_snapshots WHERE id = ?');
    const row = stmt.get(id) as {
      id: string;
      board_id: string;
      elements: string;
      thumbnail: string;
      created_at: number;
      description: string;
    } | undefined;
    if (!row) return undefined;
    return {
      id: row.id,
      boardId: row.board_id,
      elements: JSON.parse(row.elements),
      thumbnail: row.thumbnail,
      createdAt: row.created_at,
      description: row.description,
    };
  }

  rollbackToVersion(boardId: string, snapshotId: string): Board | undefined {
    const snapshot = this.getVersionSnapshot(snapshotId);
    if (!snapshot || snapshot.boardId !== boardId) return undefined;

    db.prepare('DELETE FROM elements WHERE board_id = ?').run(boardId);

    const insertElement = db.prepare(`
      INSERT INTO elements (id, board_id, type, data, z_index, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const now = Date.now();
    snapshot.elements.forEach((el, index) => {
      insertElement.run(el.id, boardId, el.type, JSON.stringify(el), index, now, now);
    });

    return this.getBoard(boardId);
  }

  addComment(boardId: string, userId: string, userName: string, userColor: string, x: number, y: number, text: string, mentions: string[], parentId?: string, clientId?: string): Comment | null {
    const id = clientId || uuidv4();

    const existing = db.prepare('SELECT id FROM comments WHERE id = ?').get(id);
    if (existing) {
      return null;
    }

    const now = Date.now();
    const stmt = db.prepare(`
      INSERT INTO comments (id, board_id, user_id, user_name, user_color, x, y, text, mentions, parent_id, created_at, resolved)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, boardId, userId, userName, userColor, x, y, text, JSON.stringify(mentions), parentId ?? null, now, 0);
    return {
      id,
      boardId,
      userId,
      userName,
      userColor,
      x,
      y,
      text,
      mentions,
      parentId: parentId ?? null,
      replies: [],
      createdAt: now,
      resolved: false,
    };
  }

  getComments(boardId: string): Comment[] {
    const stmt = db.prepare('SELECT * FROM comments WHERE board_id = ? ORDER BY created_at ASC');
    const rows = stmt.all(boardId) as Array<{
      id: string;
      board_id: string;
      user_id: string;
      user_name: string;
      user_color: string;
      x: number;
      y: number;
      text: string;
      mentions: string;
      parent_id: string | null;
      created_at: number;
      resolved: number;
    }>;

    const allComments: Comment[] = rows.map(row => ({
      id: row.id,
      boardId: row.board_id,
      userId: row.user_id,
      userName: row.user_name,
      userColor: row.user_color,
      x: row.x,
      y: row.y,
      text: row.text,
      mentions: JSON.parse(row.mentions),
      parentId: row.parent_id,
      replies: [],
      createdAt: row.created_at,
      resolved: row.resolved === 1,
    }));

    const roots: Comment[] = [];
    const replyMap = new Map<string, Comment[]>();

    for (const comment of allComments) {
      if (comment.parentId) {
        if (!replyMap.has(comment.parentId)) {
          replyMap.set(comment.parentId, []);
        }
        replyMap.get(comment.parentId)!.push(comment);
      } else {
        roots.push(comment);
      }
    }

    for (const root of roots) {
      root.replies = replyMap.get(root.id) || [];
    }

    return roots;
  }

  deleteComment(id: string): boolean {
    const stmt = db.prepare('DELETE FROM comments WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  resolveComment(id: string): boolean {
    const stmt = db.prepare('UPDATE comments SET resolved = 1 WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  addReply(commentId: string, userId: string, userName: string, userColor: string, text: string, mentions: string[], expectedBoardId?: string, clientId?: string): Comment | undefined {
    const parentStmt = db.prepare('SELECT * FROM comments WHERE id = ?');
    const parent = parentStmt.get(commentId) as {
      id: string;
      board_id: string;
    } | undefined;
    if (!parent) return undefined;
    if (expectedBoardId && parent.board_id !== expectedBoardId) return undefined;

    return this.addComment(parent.board_id, userId, userName, userColor, 0, 0, text, mentions, commentId, clientId) ?? undefined;
  }

  createShareLink(boardId: string, permission: 'read' | 'edit', expiresAt?: number): ShareLink {
    const id = uuidv4();
    const token = uuidv4();
    const now = Date.now();
    const stmt = db.prepare(`
      INSERT INTO share_links (id, board_id, token, permission, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, boardId, token, permission, now, expiresAt ?? null);
    return {
      id,
      boardId,
      token,
      permission,
      createdAt: now,
      expiresAt: expiresAt ?? null,
    };
  }

  getShareLink(token: string): ShareLink | undefined {
    const stmt = db.prepare('SELECT * FROM share_links WHERE token = ?');
    const row = stmt.get(token) as {
      id: string;
      board_id: string;
      token: string;
      permission: string;
      created_at: number;
      expires_at: number | null;
    } | undefined;
    if (!row) return undefined;
    return {
      id: row.id,
      boardId: row.board_id,
      token: row.token,
      permission: row.permission as 'read' | 'edit',
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    };
  }

  getShareLinks(boardId: string): ShareLink[] {
    const stmt = db.prepare('SELECT * FROM share_links WHERE board_id = ? ORDER BY created_at DESC');
    const rows = stmt.all(boardId) as Array<{
      id: string;
      board_id: string;
      token: string;
      permission: string;
      created_at: number;
      expires_at: number | null;
    }>;
    return rows.map(row => ({
      id: row.id,
      boardId: row.board_id,
      token: row.token,
      permission: row.permission as 'read' | 'edit',
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    }));
  }

  deleteShareLink(id: string): boolean {
    const stmt = db.prepare('DELETE FROM share_links WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  lockElement(boardId: string, elementId: string, userId: string): boolean {
    return this.updateElement(boardId, elementId, { lockedBy: userId });
  }

  unlockElement(boardId: string, elementId: string): boolean {
    return this.updateElement(boardId, elementId, { lockedBy: null });
  }
}

export const store = new SQLiteStore();
