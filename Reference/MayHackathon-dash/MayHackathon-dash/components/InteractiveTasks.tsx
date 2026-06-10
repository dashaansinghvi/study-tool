'use client';

import { useState } from 'react';

type Task = {
  id: string;
  text: string;
  done: boolean;
  due_date?: string | null;
  priority?: 'low' | 'medium' | 'high' | null;
};

type Props = {
  noteId: string;
  initialTasks: Task[];
};

export default function InteractiveTasks({ noteId, initialTasks }: Props) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newText, setNewText] = useState('');

  const saveTasks = async (updatedTasks: Task[]) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/notes/${noteId}/tasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tasks: updatedTasks }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message ?? 'Failed to update tasks');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = (id: string) => {
    const updated = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    setTasks(updated);
    saveTasks(updated);
  };

  const handleDelete = (id: string) => {
    const updated = tasks.filter((t) => t.id !== id);
    setTasks(updated);
    saveTasks(updated);
  };

  const handleAddTask = () => {
    const newTask: Task = {
      id: `task-${Date.now()}`,
      text: '',
      done: false,
    };
    const updated = [...tasks, newTask];
    setTasks(updated);
    setEditingId(newTask.id);
    setNewText('');
  };

  const handleSaveText = (id: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      // If it's an empty new task, just filter it out
      const updated = tasks.filter((t) => t.id !== id);
      setTasks(updated);
      saveTasks(updated);
      setEditingId(null);
      return;
    }
    const updated = tasks.map((t) => (t.id === id ? { ...t, text: trimmed } : t));
    setTasks(updated);
    saveTasks(updated);
    setEditingId(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <div className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-xs text-text-primary">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between border-b border-border-default/40 pb-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted font-mono">
          Tasks Checklist
        </h3>
        <span className="text-[10px] text-text-muted flex items-center gap-1.5 font-mono">
          {saving ? (
            <span className="flex items-center gap-1 text-accent">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
              Saving...
            </span>
          ) : (
            <span className="text-text-muted/60">Saved</span>
          )}
        </span>
      </div>

      {tasks.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {tasks.map((task) => {
            const isEditing = editingId === task.id;
            return (
              <li
                key={task.id}
                className="group flex items-center justify-between gap-3 rounded-lg border border-border-default bg-bg-elevated/40 hover:bg-bg-elevated px-3 py-2 transition-all"
              >
                <div className="flex flex-1 items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => handleToggle(task.id)}
                    className="h-4.5 w-4.5 cursor-pointer rounded border-border-default bg-bg-subtle text-accent focus:ring-accent/40 focus:ring-offset-0 accent-accent"
                  />
                  {isEditing ? (
                    <input
                      type="text"
                      value={newText}
                      onChange={(e) => setNewText(e.target.value)}
                      onBlur={() => handleSaveText(task.id, newText)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveText(task.id, newText);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      className="w-full bg-transparent text-sm text-text-primary focus:outline-none border-b border-accent/40 py-0.5"
                    />
                  ) : (
                    <span
                      onDoubleClick={() => {
                        setEditingId(task.id);
                        setNewText(task.text);
                      }}
                      className={`cursor-pointer text-sm transition-all duration-300 truncate select-none ${
                        task.done
                          ? 'line-through text-text-muted/70 decoration-accent/40 opacity-60'
                          : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {task.text || <span className="italic text-text-muted/40">Double-click to edit</span>}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(task.id);
                      setNewText(task.text);
                    }}
                    className="rounded p-1 text-text-muted hover:bg-bg-subtle hover:text-text-primary transition-all"
                    title="Edit Task"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(task.id)}
                    className="rounded p-1 text-text-muted hover:bg-bg-subtle hover:text-error transition-all"
                    title="Delete Task"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-col items-center justify-center py-6 text-center border border-dashed border-border-default/45 rounded-xl bg-bg-elevated/20">
          <svg className="h-6 w-6 text-text-muted/30 mb-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
          <p className="text-xs text-text-muted">No tasks detected or added.</p>
        </div>
      )}

      <button
        type="button"
        onClick={handleAddTask}
        className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-default bg-transparent py-1.5 text-xs font-semibold text-text-secondary transition-colors hover:border-accent hover:bg-bg-subtle/25 hover:text-text-primary font-mono"
      >
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        ADD TASK ITEM
      </button>
    </div>
  );
}
