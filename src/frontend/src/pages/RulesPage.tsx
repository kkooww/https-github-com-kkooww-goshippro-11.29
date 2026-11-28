import { PageHeader } from "@/components/PageHeader";
import { KnowledgeSearch } from "@/components/rules/KnowledgeSearch";
import { RulesTab } from "@/components/rules/RulesTab";
import { TemplatesTab } from "@/components/rules/TemplatesTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrentRole } from "@/hooks/useAccess";
import { navItemForPath } from "@/lib/labels";

export default function RulesPage() {
  const nav = navItemForPath("/rules");
  const { isAdmin } = useCurrentRole();
  return (
    <div data-ocid="rules.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />
      <KnowledgeSearch />
      <Tabs defaultValue="rules">
        <TabsList data-ocid="rules.tab">
          <TabsTrigger value="rules" data-ocid="rules.rules_tab">
            规则
          </TabsTrigger>
          <TabsTrigger value="templates" data-ocid="rules.templates_tab">
            回复模板
          </TabsTrigger>
        </TabsList>
        <TabsContent value="rules">
          <RulesTab isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesTab isAdmin={isAdmin} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
