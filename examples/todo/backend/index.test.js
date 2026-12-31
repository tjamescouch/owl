import { describe, it } from 'node:test';
import assert from 'node:assert';

const API_URL = process.env.TODO_API_URL || 'http://localhost:4005/graphql';

async function gql(query, variables = {}) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}

describe('todo api', () => {
  it('fetches todos', async () => {
    const { data } = await gql('{ todos { id title completed } }');
    assert(Array.isArray(data.todos));
  });

  it('fetches stats', async () => {
    const { data } = await gql('{ stats { total active completed } }');
    assert(typeof data.stats.total === 'number');
    assert(typeof data.stats.active === 'number');
    assert(typeof data.stats.completed === 'number');
  });

  it('adds a todo', async () => {
    const title = `Test todo ${Date.now()}`;
    const { data } = await gql(
      `mutation($title: String!) { addTodo(title: $title) { id title completed } }`,
      { title }
    );
    assert.strictEqual(data.addTodo.title, title);
    assert.strictEqual(data.addTodo.completed, false);
  });

  it('rejects an empty title', async () => {
    const result = await gql(`mutation { addTodo(title: "   ") { id } }`);
    assert(result.errors);
    assert.match(result.errors[0].message, /Title is required/);
  });

  it('toggles a todo', async () => {
    const { data: addData } = await gql(
      `mutation { addTodo(title: "Toggle test") { id completed } }`
    );
    const id = addData.addTodo.id;
    assert.strictEqual(addData.addTodo.completed, false);

    const { data: toggleData } = await gql(
      `mutation($id: ID!) { toggleTodo(id: $id) { id completed } }`,
      { id }
    );
    assert.strictEqual(toggleData.toggleTodo.completed, true);
  });

  it('deletes a todo', async () => {
    const { data: addData } = await gql(
      `mutation { addTodo(title: "Delete test") { id } }`
    );
    const id = addData.addTodo.id;

    const { data: deleteData } = await gql(
      `mutation($id: ID!) { deleteTodo(id: $id) }`,
      { id }
    );
    assert.strictEqual(deleteData.deleteTodo, true);

    const { data: fetchData } = await gql(
      `query($id: ID!) { todo(id: $id) { id } }`,
      { id }
    );
    assert.strictEqual(fetchData.todo, null);
  });

  it('filters by status', async () => {
    const { data: activeData } = await gql(
      '{ todos(filter: ACTIVE) { id completed } }'
    );
    assert(activeData.todos.every(t => !t.completed));

    const { data: completedData } = await gql(
      '{ todos(filter: COMPLETED) { id completed } }'
    );
    assert(completedData.todos.every(t => t.completed));
  });

  it('exports data', async () => {
    const { data } = await gql('{ exportData { todos { id } tags exportedAt } }');
    assert(Array.isArray(data.exportData.todos));
    assert(Array.isArray(data.exportData.tags));
    assert(typeof data.exportData.exportedAt === 'string');
  });

  it('round-trips description through export and import', async () => {
    const added = await gql(
      `mutation { addTodo(title: "Import source", description: "keep me", priority: HIGH) { id title description } }`
    );
    const exported = await gql('{ exportData { todos { title description completed priority dueDate tags createdAt } tags } }');
    const src = exported.data.exportData.todos.find((t) => t.title === 'Import source' && t.description === 'keep me');
    assert(src);
    const payload = JSON.stringify({ todos: [src], tags: exported.data.exportData.tags });
    const imported = await gql(
      `mutation($data: String!) { importData(data: $data) { success imported } }`,
      { data: payload }
    );
    assert.strictEqual(imported.data.importData.success, true);
    const todos = await gql('{ todos { title description } }');
    const copies = todos.data.todos.filter((t) => t.title === 'Import source' && t.description === 'keep me');
    assert(copies.length >= 2);
    await gql(`mutation($id: ID!) { deleteTodo(id: $id) }`, { id: added.data.addTodo.id });
  });

  it('rejects an invalid imported priority without bricking the list', async () => {
    const before = await gql('{ todos { id } }');
    const payload = JSON.stringify({ todos: [{ title: 'badpri', priority: 'URGENT', tags: [] }] });
    const imported = await gql(
      `mutation($data: String!) { importData(data: $data) { success imported message } }`,
      { data: payload }
    );
    assert.strictEqual(imported.data.importData.success, false);
    const after = await gql('{ todos { id title priority } }');
    assert.strictEqual(after.data.todos.length, before.data.todos.length);
    assert(!after.errors);
  });

  it('does not treat a date-only due date of today as overdue', async () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const dueDate = `${yyyy}-${mm}-${dd}`;
    const before = await gql('{ stats { overdue } }');
    const { data } = await gql(
      `mutation($dueDate: String) { addTodo(title: "due today", dueDate: $dueDate) { id } }`,
      { dueDate }
    );
    const todos = await gql('{ todos(filter: ACTIVE) { id title dueDate } }');
    const created = todos.data.todos.find((t) => t.id === data.addTodo.id);
    assert.equal(created.dueDate, dueDate);
    const afterAdd = await gql('{ stats { overdue } }');
    assert.equal(afterAdd.data.stats.overdue, before.data.stats.overdue);
    await gql(`mutation($id: ID!) { deleteTodo(id: $id) }`, { id: data.addTodo.id });
  });

  it('restores a deleted todo with its original id and completion', async () => {
    const added = await gql(
      `mutation { addTodo(title: "Undo me", description: "notes") { id createdAt } }`
    );
    const id = added.data.addTodo.id;
    await gql(`mutation($id: ID!) { toggleTodo(id: $id) { id } }`, { id });
    await gql(`mutation($id: ID!) { deleteTodo(id: $id) }`, { id });
    const restored = await gql(
      `mutation($id: ID!, $createdAt: String!) {
        restoreTodo(id: $id, title: "Undo me", description: "notes", completed: true, priority: MEDIUM, tags: [], createdAt: $createdAt) {
          id completed description createdAt
        }
      }`,
      { id, createdAt: added.data.addTodo.createdAt }
    );
    assert.strictEqual(restored.data.restoreTodo.id, id);
    assert.strictEqual(restored.data.restoreTodo.completed, true);
    assert.strictEqual(restored.data.restoreTodo.description, 'notes');
  });
});
