## 1. 架构设计

```mermaid
graph TD
    subgraph "前端 (端口3353)"
        A["React 18 + TypeScript"]
        B["Vite 构建工具"]
        C["TailwindCSS 样式"]
        D["Zustand 状态管理"]
        E["Canvas 渲染层"]
        F["WebSocket 客户端"]
        G["React Router 路由"]
    end
    
    subgraph "后端 (端口8353)"
        H["Node.js + Express"]
        I["WebSocket 服务器 (ws库)"]
        J["内存数据存储"]
        K["协作同步引擎"]
    end
    
    subgraph "协议层"
        L["JSON 消息格式"]
        M["CRDT 同步算法"]
    end
    
    A --> B
    A --> C
    A --> D
    A --> E
    A --> F
    A --> G
    
    F <--> L
    F <--> M
    L <--> I
    M <--> K
    I --> H
    K --> H
    H --> J
```

## 2. 技术描述

- **前端**: React 18 + TypeScript + Vite + TailwindCSS 3 + Zustand + Canvas API
- **后端**: Node.js + Express 4 + ws (WebSocket库)
- **通信协议**: WebSocket + JSON + 操作转换(OT)同步
- **数据存储**: 内存存储（开发环境），支持后续扩展到Redis/PostgreSQL
- **构建工具**: Vite 5.x
- **图标库**: lucide-react
- **Markdown渲染**: marked

## 3. 路由定义

| 路由 | 用途 |
|-------|---------|
| / | 白板管理首页 |
| /board/:boardId | 白板编辑页 |

## 4. API 定义

### 4.1 REST API

```typescript
// 白板相关
interface Board {
  id: string;
  name: string;
  thumbnail: string;
  createdAt: number;
  updatedAt: number;
  elements: CanvasElement[];
}

// 获取白板列表
GET /api/boards → Response: Board[]

// 创建白板
POST /api/boards → Request: { name: string } → Response: Board

// 更新白板
PUT /api/boards/:id → Request: Partial<Board> → Response: Board

// 删除白板
DELETE /api/boards/:id → Response: { success: boolean }

// 复制白板
POST /api/boards/:id/copy → Response: Board
```

### 4.2 WebSocket 消息定义

```typescript
// 消息类型枚举
enum MessageType {
  JOIN = 'join',
  LEAVE = 'leave',
  CURSOR_UPDATE = 'cursor_update',
  ELEMENT_ADD = 'element_add',
  ELEMENT_UPDATE = 'element_update',
  ELEMENT_DELETE = 'element_delete',
  SYNC_STATE = 'sync_state',
  USER_LIST = 'user_list',
}

// 用户信息
interface User {
  id: string;
  name: string;
  color: string;
  cursor: { x: number; y: number };
}

// 画布元素基础类型
interface CanvasElement {
  id: string;
  type: 'pen' | 'line' | 'rectangle' | 'ellipse' | 'arrow' | 'text' | 'sticky';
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
  points?: { x: number; y: number }[];
  text?: string;
}

// WebSocket消息
interface WSMessage<T = any> {
  type: MessageType;
  userId: string;
  boardId: string;
  data: T;
  timestamp: number;
}
```

## 5. 服务器架构

```mermaid
graph LR
    A["Express HTTP 服务器"] --> B["REST API 路由"]
    A --> C["静态文件服务"]
    D["WebSocket 服务器"] --> E["连接管理"]
    D --> F["房间管理"]
    D --> G["消息广播"]
    H["协作管理器"] --> I["操作队列"]
    H --> J["冲突解决"]
    H --> K["状态同步"]
    L["白板管理器"] --> M["CRUD操作"]
    L --> N["缩略图生成"]
    B --> L
    E --> H
    G --> H
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    BOARD ||--o{ ELEMENT : contains
    BOARD ||--o{ USER : "active users"
    
    BOARD {
        string id PK
        string name
        string thumbnail
        number createdAt
        number updatedAt
    }
    
    ELEMENT {
        string id PK
        string boardId FK
        string type
        number x
        number y
        number width
        number height
        number rotation
        number zIndex
        json properties
    }
    
    USER {
        string id PK
        string name
        string color
        string boardId FK
        number cursorX
        number cursorY
        number lastActive
    }
```

### 6.2 目录结构

```
hwj-00353/
├── frontend/                    # 前端项目
│   ├── src/
│   │   ├── components/         # 组件
│   │   │   ├── BoardList/     # 白板列表组件
│   │   │   ├── Canvas/        # 画布相关组件
│   │   │   ├── Toolbar/       # 工具栏组件
│   │   │   ├── LayerPanel/    # 图层面板
│   │   │   └── StickyNote/    # 便利贴组件
│   │   ├── hooks/             # React Hooks
│   │   │   ├── useCanvas.ts
│   │   │   ├── useWebSocket.ts
│   │   │   └── useTools.ts
│   │   ├── store/             # Zustand 状态管理
│   │   │   ├── useBoardStore.ts
│   │   │   └── useUserStore.ts
│   │   ├── pages/             # 页面
│   │   │   ├── Home.tsx
│   │   │   └── Board.tsx
│   │   ├── utils/             # 工具函数
│   │   │   ├── canvas.ts
│   │   │   ├── export.ts
│   │   │   └── math.ts
│   │   ├── types/             # 类型定义
│   │   │   └── index.ts
│   │   └── App.tsx
│   ├── package.json
│   └── vite.config.ts
├── backend/                    # 后端项目
│   ├── src/
│   │   ├── server.ts          # 服务器入口
│   │   ├── websocket/         # WebSocket处理
│   │   │   ├── server.ts
│   │   │   └── handlers.ts
│   │   ├── routes/            # API路由
│   │   │   └── boards.ts
│   │   ├── store/             # 数据存储
│   │   │   └── memory.ts
│   │   └── types/             # 类型定义
│   │       └── index.ts
│   ├── package.json
│   └── tsconfig.json
└── shared/                     # 共享类型
    └── types.ts
```
