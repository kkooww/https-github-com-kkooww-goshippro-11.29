import AdminOnly from "@/components/AdminOnly";
import { PageHeader, Panel } from "@/components/PageHeader";
import ApprovalsTable from "@/components/access/ApprovalsTable";
import InvitesPanel from "@/components/access/InvitesPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { navItemForPath } from "@/lib/labels";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";

export default function AccessPage() {
  const nav = navItemForPath("/access");
  const { identity } = useInternetIdentity();
  const selfPrincipal = identity ? identity.getPrincipal().toString() : null;

  return (
    <div data-ocid="access.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />
      <AdminOnly>
        <Panel>
          <Tabs defaultValue="members" data-ocid="access.tab">
            <div className="border-b px-4 pt-3">
              <TabsList>
                <TabsTrigger value="members" data-ocid="access.members_tab">
                  登录申请与用户
                </TabsTrigger>
                <TabsTrigger value="invites" data-ocid="access.invites_tab">
                  邀请链接
                </TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="members" className="mt-0">
              <ApprovalsTable selfPrincipal={selfPrincipal} />
            </TabsContent>
            <TabsContent value="invites" className="mt-0">
              <InvitesPanel />
            </TabsContent>
          </Tabs>
        </Panel>
      </AdminOnly>
    </div>
  );
}
