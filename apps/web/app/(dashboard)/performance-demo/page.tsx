'use client';

import { memo, useCallback, useMemo, useState } from 'react';

type Task = {
  id: number;
  title: string;
};

const ROW_HEIGHT = 52;
const CONTAINER_HEIGHT = 600;
const OVERSCAN = 5;

const TaskRow = memo(function TaskRow({
  task,
  selected,
  onSelect,
}: {
  task: Task;
  selected: boolean;
  onSelect: (id: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(task.id)}
      aria-pressed={selected}
      className={`flex w-full items-center border-b px-3 text-left cursor-pointer ${
        selected ? 'bg-blue-100' : 'bg-white'
      }`}
      style={{ height: ROW_HEIGHT }}
    >
      {task.title}
      {selected && ' — Selected'}
    </button>
  );
});

export default function PerformanceDemoPage() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);

  const tasks = useMemo(
    () =>
      Array.from({ length: 5000 }, (_, index) => ({
        id: index + 1,
        title: `Task ${index + 1}`,
      })),
    [],
  );

  const handleSelect = useCallback((id: number) => {
    setSelectedId(id);
  }, []);

  const visibleCount = Math.ceil(CONTAINER_HEIGHT / ROW_HEIGHT);

  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);

  const endIndex = Math.min(
    tasks.length,
    startIndex + visibleCount + OVERSCAN * 2,
  );

  const visibleTasks = tasks.slice(startIndex, endIndex);

  return (
    <div className="space-y-4 p-6">
      <h1 className="text-2xl font-bold">React Performance Demo</h1>

      <p>Total tasks: {tasks.length}</p>

      <p>Selected task: {selectedId ?? 'None'}</p>

      <p>Currently rendered rows: {visibleTasks.length}</p>

      <div
        className="overflow-y-auto border"
        style={{ height: CONTAINER_HEIGHT }}
        onScroll={(event) => {
          setScrollTop(event.currentTarget.scrollTop);
        }}
      >
        <div
          style={{
            height: startIndex * ROW_HEIGHT,
          }}
        />

        {visibleTasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            selected={selectedId === task.id}
            onSelect={handleSelect}
          />
        ))}

        <div
          style={{
            height: (tasks.length - endIndex) * ROW_HEIGHT,
          }}
        />
      </div>
    </div>
  );
}
