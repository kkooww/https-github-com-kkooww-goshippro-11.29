import { PageHeader } from "@/components/PageHeader";
import { EscalateTopicsTab } from "@/components/exceptions/EscalateTopicsTab";
import { ExceptionsTab } from "@/components/exceptions/ExceptionsTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { navItemForPath } from "@/lib/labels";

export default function ExceptionsPage() {
  const nav = navItemForPath("/exceptions");
  return (
    <div data-ocid="exceptions.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />
      <Tabs defaultValue="exceptions" className="gap-3">
        <TabsList>
          <TabsTrigger value="exceptions" data-ocid="exceptions.tab">
            冲突与缺失
          </TabsTrigger>
          <TabsTrigger value="escalate" data-ocid="exceptions.escalate_tab">
            必须转人工
          </TabsTrigger>
        </TabsList>
        <TabsContent value="exceptions">
          <ExceptionsTab />
        </TabsContent>
        <TabsContent value="escalate">
          <EscalateTopicsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
