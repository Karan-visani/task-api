'use client';

import { createTabs } from '@/components/ui/tabs';

type TabValue = 'overview' | 'activity' | 'settings';

const {
  Root: Tabs,
  List: TabsList,
  Trigger: TabsTrigger,
  Content: TabsContent,
} = createTabs<TabValue>();

export default function TabsDemoPage() {
  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-bold">Tabs Component Demo</h1>

      <Tabs defaultValue="overview">
        <TabsList className="flex gap-4 border-b">
          <TabsTrigger value="overview" className="px-4 py-2">
            Overview
          </TabsTrigger>

          <TabsTrigger value="activity" className="px-4 py-2">
            Activity
          </TabsTrigger>

          <TabsTrigger value="settings" className="px-4 py-2">
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="p-4">
          <h2 className="font-semibold">Overview</h2>
          <p>This is the overview content.</p>
        </TabsContent>

        <TabsContent value="activity" className="p-4">
          <h2 className="font-semibold">Activity</h2>
          <p>This is the activity content.</p>
        </TabsContent>

        <TabsContent value="settings" className="p-4">
          <h2 className="font-semibold">Settings</h2>
          <p>This is the settings content.</p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
