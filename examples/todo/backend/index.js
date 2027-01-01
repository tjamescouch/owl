import { ApolloServer } from '@apollo/server';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { expressMiddleware } from '@apollo/server/express4';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { compareDueDates, isOverdue } from './dates.js';

const DATA_DIR = process.env.TODO_DATA_DIR || path.join(os.homedir(), '.todo');
const DATA_FILE = path.join(DATA_DIR, 'data.json');
const PRIORITIES = new Set(['LOW', 'MEDIUM', 'HIGH']);
const DEFAULT_DATA = { todos: [], tags: ['personal', 'work', 'urgent'], nextId: 1 };

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function normalizeLoaded(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DATA, tags: [...DEFAULT_DATA.tags] };
  const todos = Array.isArray(raw.todos) ? raw.todos.filter(isStoredTodo) : [];
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string') : [...DEFAULT_DATA.tags];
  const maxId = todos.reduce((max, todo) => Math.max(max, Number(todo.id) || 0), 0);
  const nextId = Number.isInteger(raw.nextId) && raw.nextId > maxId ? raw.nextId : maxId + 1;
  return { todos, tags, nextId };
}

function isStoredTodo(todo) {
  return todo && typeof todo === 'object' && typeof todo.id === 'string' && typeof todo.title === 'string';
}

function load() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return normalizeLoaded(JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')));
    }
  } catch (e) {
    console.error('Failed to load data:', e.message);
  }
  return { todos: [], tags: [...DEFAULT_DATA.tags], nextId: 1 };
}

function save() {
  const payload = JSON.stringify({ todos, tags: allTags, nextId }, null, 2);
  const tmp = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmp, payload);
  fs.renameSync(tmp, DATA_FILE);
}

let { todos, tags: allTags, nextId } = load();
console.log(`Loaded ${todos.length} todos from ${DATA_FILE}`);

const typeDefs = `
  enum Priority {
    LOW
    MEDIUM
    HIGH
  }

  enum FilterStatus {
    ALL
    ACTIVE
    COMPLETED
  }

  enum SortBy {
    CREATED_AT
    DUE_DATE
    PRIORITY
    TITLE
  }

  type Todo {
    id: ID!
    title: String!
    description: String
    completed: Boolean!
    priority: Priority!
    dueDate: String
    tags: [String!]!
    createdAt: String!
  }

  type Query {
    todos(filter: FilterStatus, sortBy: SortBy, tag: String): [Todo!]!
    todo(id: ID!): Todo
    stats: TodoStats!
    allTags: [String!]!
    exportData: ExportData!
  }

  type ExportData {
    todos: [Todo!]!
    tags: [String!]!
    exportedAt: String!
  }

  type TodoStats {
    total: Int!
    active: Int!
    completed: Int!
    overdue: Int!
    completionPercent: Float!
    byPriority: PriorityStats!
  }

  type PriorityStats {
    high: Int!
    medium: Int!
    low: Int!
  }

  type Mutation {
    addTodo(title: String!, description: String, priority: Priority, dueDate: String, tags: [String!]): Todo!
    restoreTodo(id: ID!, title: String!, description: String, completed: Boolean!, priority: Priority!, dueDate: String, tags: [String!]!, createdAt: String!): Todo!
    updateTodo(id: ID!, title: String, description: String, priority: Priority, dueDate: String, tags: [String!]): Todo
    toggleTodo(id: ID!): Todo
    deleteTodo(id: ID!): Boolean!
    clearCompleted: Int!
    toggleAll(completed: Boolean!): Int!
    addTag(name: String!): [String!]!
    importData(data: String!): ImportResult!
  }

  type ImportResult {
    success: Boolean!
    imported: Int!
    message: String
  }
`;

const priorityOrder = { HIGH: 0, MEDIUM: 1, LOW: 2 };

function requireTitle(title) {
  if (typeof title !== 'string' || !title.trim()) {
    throw new Error('Title is required');
  }
  return title.trim();
}

function normalizePriority(priority, fallback = 'MEDIUM') {
  const value = (priority || fallback).toString().toUpperCase();
  if (!PRIORITIES.has(value)) {
    throw new Error(`Invalid priority: ${priority}`);
  }
  return value;
}

function normalizeTags(tags) {
  if (tags == null) return [];
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) {
    throw new Error('Tags must be an array of strings');
  }
  return tags;
}

function rememberTags(tags) {
  tags.forEach((tag) => {
    if (!allTags.includes(tag)) allTags.push(tag);
  });
}

function parseImportTodo(todo) {
  if (!todo || typeof todo !== 'object') {
    throw new Error('Each imported todo must be an object');
  }
  const title = typeof todo.title === 'string' && todo.title.trim() ? todo.title.trim() : null;
  if (!title) throw new Error('Each imported todo needs a title');
  return {
    title,
    description: typeof todo.description === 'string' ? todo.description : '',
    completed: !!todo.completed,
    priority: normalizePriority(todo.priority, 'MEDIUM'),
    dueDate: todo.dueDate || null,
    tags: normalizeTags(todo.tags),
    createdAt: typeof todo.createdAt === 'string' ? todo.createdAt : new Date().toISOString(),
  };
}

const resolvers = {
  Query: {
    todos: (_, { filter, sortBy, tag }) => {
      let result = [...todos];

      if (filter === 'ACTIVE') {
        result = result.filter(t => !t.completed);
      } else if (filter === 'COMPLETED') {
        result = result.filter(t => t.completed);
      }

      if (tag) {
        result = result.filter(t => t.tags.includes(tag));
      }

      if (sortBy === 'PRIORITY') {
        result.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
      } else if (sortBy === 'DUE_DATE') {
        result.sort((a, b) => {
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return compareDueDates(a.dueDate, b.dueDate);
        });
      } else if (sortBy === 'TITLE') {
        result.sort((a, b) => a.title.localeCompare(b.title));
      } else {
        result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      }

      return result;
    },
    todo: (_, { id }) => todos.find(t => t.id === id),
    stats: () => {
      const overdue = todos.filter(t => !t.completed && isOverdue(t.dueDate)).length;
      const total = todos.length;
      const completed = todos.filter(t => t.completed).length;
      return {
        total,
        active: todos.filter(t => !t.completed).length,
        completed,
        overdue,
        completionPercent: total > 0 ? Math.round((completed / total) * 1000) / 10 : 0,
        byPriority: {
          high: todos.filter(t => t.priority === 'HIGH').length,
          medium: todos.filter(t => t.priority === 'MEDIUM').length,
          low: todos.filter(t => t.priority === 'LOW').length,
        },
      };
    },
    allTags: () => allTags,
    exportData: () => ({
      todos: todos,
      tags: allTags,
      exportedAt: new Date().toISOString(),
    }),
  },
  Mutation: {
    addTodo: (_, { title, description = '', priority = 'MEDIUM', dueDate = null, tags = [] }) => {
      const todo = {
        id: String(nextId++),
        title: requireTitle(title),
        description: description || '',
        completed: false,
        priority: normalizePriority(priority),
        dueDate,
        tags: normalizeTags(tags),
        createdAt: new Date().toISOString(),
      };
      todos.push(todo);
      rememberTags(todo.tags);
      save();
      return todo;
    },
    restoreTodo: (_, { id, title, description = '', completed, priority, dueDate = null, tags, createdAt }) => {
      if (todos.some((t) => t.id === id)) {
        throw new Error('Todo id already exists');
      }
      const todo = {
        id,
        title: requireTitle(title),
        description: description || '',
        completed: !!completed,
        priority: normalizePriority(priority),
        dueDate,
        tags: normalizeTags(tags),
        createdAt,
      };
      todos.push(todo);
      const numericId = Number(id);
      if (Number.isInteger(numericId) && numericId >= nextId) nextId = numericId + 1;
      rememberTags(todo.tags);
      save();
      return todo;
    },
    updateTodo: (_, { id, title, description, priority, dueDate, tags }) => {
      const todo = todos.find(t => t.id === id);
      if (todo) {
        if (title !== undefined) todo.title = requireTitle(title);
        if (description !== undefined) todo.description = description;
        if (priority !== undefined) todo.priority = normalizePriority(priority);
        if (dueDate !== undefined) todo.dueDate = dueDate;
        if (tags !== undefined) {
          todo.tags = normalizeTags(tags);
          rememberTags(todo.tags);
        }
        save();
      }
      return todo;
    },
    toggleTodo: (_, { id }) => {
      const todo = todos.find(t => t.id === id);
      if (todo) {
        todo.completed = !todo.completed;
        save();
      }
      return todo;
    },
    deleteTodo: (_, { id }) => {
      const index = todos.findIndex(t => t.id === id);
      if (index > -1) {
        todos.splice(index, 1);
        save();
        return true;
      }
      return false;
    },
    clearCompleted: () => {
      const count = todos.filter(t => t.completed).length;
      todos = todos.filter(t => !t.completed);
      if (count > 0) save();
      return count;
    },
    toggleAll: (_, { completed }) => {
      let count = 0;
      todos.forEach(todo => {
        if (todo.completed !== completed) {
          todo.completed = completed;
          count++;
        }
      });
      if (count > 0) save();
      return count;
    },
    addTag: (_, { name }) => {
      if (!allTags.includes(name)) {
        allTags.push(name);
        save();
      }
      return allTags;
    },
    importData: (_, { data }) => {
      try {
        const parsed = JSON.parse(data);
        if (!parsed.todos || !Array.isArray(parsed.todos)) {
          return { success: false, imported: 0, message: 'Invalid data format' };
        }
        const incoming = parsed.todos.map(parseImportTodo);
        const extraTags = parsed.tags && Array.isArray(parsed.tags)
          ? parsed.tags.filter((tag) => typeof tag === 'string')
          : [];
        for (const item of incoming) {
          const newTodo = { id: String(nextId++), ...item };
          todos.push(newTodo);
          rememberTags(newTodo.tags);
        }
        extraTags.forEach((tag) => {
          if (!allTags.includes(tag)) allTags.push(tag);
        });
        if (incoming.length > 0 || extraTags.length > 0) save();
        return { success: true, imported: incoming.length, message: `Imported ${incoming.length} todos` };
      } catch (e) {
        return { success: false, imported: 0, message: 'Failed to import: ' + e.message };
      }
    },
  },
};

const PORT = process.env.TODO_PORT || 4005;
const app = express();
const server = new ApolloServer({
  typeDefs,
  resolvers,
  plugins: [ApolloServerPluginLandingPageLocalDefault({ footer: false })],
});

await server.start();

app.use('/graphql', cors(), express.json(), expressMiddleware(server));

const httpServer = app.listen(PORT, () => {
  console.log(`todo-server listening on :${PORT}`);
  console.log(`data: ${DATA_FILE}`);
});

process.on('SIGINT', () => {
  console.log('\nShutting down...');
  save();
  httpServer.close(() => process.exit(0));
});

process.on('SIGTERM', () => {
  save();
  httpServer.close(() => process.exit(0));
});
