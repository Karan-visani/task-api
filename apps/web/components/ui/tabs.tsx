'use client';

import {
  createContext,
  useContext,
  useId,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

type TabsContextValue<T extends string> = {
  value: T;
  setValue: (value: T) => void;
  id: string;
};

export function createTabs<T extends string>() {
  const TabsContext = createContext<TabsContextValue<T> | null>(null);

  function useTabsContext() {
    const context = useContext(TabsContext);

    if (!context) {
      throw new Error('Tabs components must be used inside Tabs.Root');
    }

    return context;
  }

  function Root({
    defaultValue,
    children,
  }: {
    defaultValue: T;
    children: ReactNode;
  }) {
    const [value, setValue] = useState<T>(defaultValue);
    const id = useId();

    return (
      <TabsContext.Provider value={{ value, setValue, id }}>
        {children}
      </TabsContext.Provider>
    );
  }

  function List({ children, ...props }: HTMLAttributes<HTMLDivElement>) {
    return (
      <div role="tablist" aria-label="Content tabs" {...props}>
        {children}
      </div>
    );
  }

  function Trigger({
    value,
    children,
    ...props
  }: {
    value: T;
    children: ReactNode;
  } & Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    'value' | 'children'
  >) {
    const context = useTabsContext();
    const selected = context.value === value;

    function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      const tabList = event.currentTarget.closest('[role="tablist"]');

      if (!tabList) return;

      const tabs = Array.from(
        tabList.querySelectorAll<HTMLButtonElement>(
          '[role="tab"]:not(:disabled)',
        ),
      );

      const currentIndex = tabs.indexOf(event.currentTarget);
      let nextIndex: number;

      switch (event.key) {
        case 'ArrowRight':
          nextIndex = (currentIndex + 1) % tabs.length;
          break;
        case 'ArrowLeft':
          nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
          break;
        case 'Home':
          nextIndex = 0;
          break;
        case 'End':
          nextIndex = tabs.length - 1;
          break;
        default:
          return;
      }

      event.preventDefault();
      tabs[nextIndex]?.focus();
      tabs[nextIndex]?.click();
    }

    return (
      <button
        {...props}
        type="button"
        role="tab"
        id={`${context.id}-tab-${value}`}
        aria-selected={selected}
        aria-controls={`${context.id}-panel-${value}`}
        tabIndex={selected ? 0 : -1}
        onClick={() => context.setValue(value)}
        onKeyDown={handleKeyDown}
      >
        {children}
      </button>
    );
  }

  function Content({
    value,
    children,
    ...props
  }: {
    value: T;
    children: ReactNode;
  } & HTMLAttributes<HTMLDivElement>) {
    const context = useTabsContext();
    const selected = context.value === value;

    return (
      <div
        {...props}
        role="tabpanel"
        id={`${context.id}-panel-${value}`}
        aria-labelledby={`${context.id}-tab-${value}`}
        hidden={!selected}
        tabIndex={0}
      >
        {children}
      </div>
    );
  }

  return {
    Root,
    List,
    Trigger,
    Content,
  };
}
