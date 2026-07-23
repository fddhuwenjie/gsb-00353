export enum MessageType {
  JOIN = 'join',
  LEAVE = 'leave',
  CURSOR_UPDATE = 'cursor_update',
  ELEMENT_ADD = 'element_add',
  ELEMENT_UPDATE = 'element_update',
  ELEMENT_DELETE = 'element_delete',
  ELEMENTS_BATCH_UPDATE = 'elements_batch_update',
  SYNC_STATE = 'sync_state',
  USER_LIST = 'user_list',
  ELEMENT_LOCK = 'element_lock',
  ELEMENT_UNLOCK = 'element_unlock',
  COMMENT_ADD = 'comment_add',
  COMMENT_REPLY = 'comment_reply',
}

export type ElementType = 'pen' | 'line' | 'rectangle' | 'ellipse' | 'arrow' | 'text' | 'sticky' | 'eraser';

export interface Point {
  x: number;
  y: number;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  strokeColor?: string;
  strokeWidth?: number;
  fillColor?: string;
  opacity?: number;
  points?: Point[];
  text?: string;
  fontSize?: number;
  stickyColor?: string;
  lockedBy?: string | null;
}

export interface User {
  id: string;
  name: string;
  color: string;
  cursor: Point;
  boardId: string;
}

export interface WSMessage<T = unknown> {
  type: MessageType;
  userId: string;
  boardId: string;
  data: T;
  timestamp: number;
}

export interface Board {
  id: string;
  name: string;
  thumbnail: string;
  createdAt: number;
  updatedAt: number;
  elements: CanvasElement[];
}

export interface BoardMetadata {
  id: string;
  name: string;
  thumbnail: string;
  createdAt: number;
  updatedAt: number;
}

export type ToolType = 'select' | 'pen' | 'line' | 'rectangle' | 'ellipse' | 'arrow' | 'text' | 'eraser' | 'sticky';

export interface ToolState {
  currentTool: ToolType;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string;
  opacity: number;
  fontSize: number;
  stickyColor: string;
}

export interface ViewportState {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export interface SelectionState {
  selectedElementId: string | null;
  selectionBox: { x: number; y: number; width: number; height: number } | null;
  selectedElementIds: string[];
}

export interface Template {
  id: string;
  name: string;
  description: string;
  category: 'preset' | 'custom';
  thumbnail: string;
  elements: CanvasElement[];
  createdAt: number;
  createdBy?: string;
}

export interface VersionSnapshot {
  id: string;
  boardId: string;
  elements: CanvasElement[];
  thumbnail: string;
  createdAt: number;
  description: string;
}

export interface Comment {
  id: string;
  boardId: string;
  userId: string;
  userName: string;
  userColor: string;
  x: number;
  y: number;
  text: string;
  mentions: string[];
  parentId: string | null;
  replies: Comment[];
  createdAt: number;
  resolved: boolean;
}

export interface ShareLink {
  id: string;
  boardId: string;
  token: string;
  permission: 'read' | 'edit';
  createdAt: number;
  expiresAt: number | null;
}

export interface AlignmentGuide {
  type: 'horizontal' | 'vertical';
  position: number;
  start: number;
  end: number;
}
