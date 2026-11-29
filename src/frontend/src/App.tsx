import AccessGate from "@/components/AccessGate";
import AdminOnly from "@/components/AdminOnly";
import { RequireSignIn } from "@/components/InternetIdentity";
import Layout from "@/components/Layout";
import SignInScreen from "@/components/SignInScreen";
import { EmptyState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import AccessPage from "@/pages/AccessPage";
import ApprovalsPage from "@/pages/ApprovalsPage";
import CasesPage from "@/pages/CasesPage";
import EvalPage from "@/pages/EvalPage";
import ExceptionsPage from "@/pages/ExceptionsPage";
import ExportPage from "@/pages/ExportPage";
import FeedbackPage from "@/pages/FeedbackPage";
import GroupMapPage from "@/pages/GroupMapPage";
import ManualPage from "@/pages/ManualPage";
import OverviewPage from "@/pages/OverviewPage";
import PlanCenterPage from "@/pages/PlanCenterPage";
import PluginPage from "@/pages/PluginPage";
import ProjectPlanPage from "@/pages/ProjectPlanPage";
import ReadStandardPage from "@/pages/ReadStandardPage";
import RulesPage from "@/pages/RulesPage";
import ShadowPage from "@/pages/ShadowPage";
import SuggestPage from "@/pages/SuggestPage";
import UploadPage from "@/pages/UploadPage";
import {
  Link,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

import type { ReactElement } from "react";

const rootRoute = createRootRoute({
  component: Layout,
  notFoundComponent: () => (
    <EmptyState
      title="页面不存在"
      description="该地址没有对应的页面,请从左侧导航进入。"
      action={
        <Button asChild size="sm" variant="outline">
          <Link to="/" data-ocid="notfound.home_link">
            返回总览
          </Link>
        </Button>
      }
    />
  ),
});

function AdminAccessPage() {
  return (
    <AdminOnly>
      <AccessPage />
    </AdminOnly>
  );
}

const pageRoutes: Array<[string, () => ReactElement]> = [
  ["/", OverviewPage],
  ["/upload", UploadPage],
  ["/read-standard", ReadStandardPage],
  ["/cases", CasesPage],
  ["/rules", RulesPage],
  ["/groups", GroupMapPage],
  ["/approvals", ApprovalsPage],
  ["/plugin", PluginPage],
  ["/suggest", SuggestPage],
  ["/feedback", FeedbackPage],
  ["/exceptions", ExceptionsPage],
  ["/shadow", ShadowPage],
  ["/eval", EvalPage],
  ["/export", ExportPage],
  ["/project-plan", ProjectPlanPage],
  ["/manual", ManualPage],
  ["/access", AdminAccessPage],
];

export type PlansSearch = {
  q?: string;
  topic?: string;
  scope?: string;
};

function optionalString(value: unknown): string | undefined {
  if (typeof value === "string") return value === "" ? undefined : value;
  if (typeof value === "number") return String(value);
  return undefined;
}

const plansRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/plans",
  component: PlanCenterPage,
  validateSearch: (search: Record<string, unknown>): PlansSearch => ({
    q: optionalString(search.q),
    topic: optionalString(search.topic),
    scope: optionalString(search.scope),
  }),
});

const routeTree = rootRoute.addChildren([
  ...pageRoutes.map(([path, component]) =>
    createRoute({ getParentRoute: () => rootRoute, path, component }),
  ),
  plansRoute,
]);

const router = createRouter({ routeTree });

export default function App() {
  return (
    <>
      <RequireSignIn fallback={<SignInScreen />}>
        <AccessGate>
          <RouterProvider router={router} />
        </AccessGate>
      </RequireSignIn>
      <Toaster position="top-right" />
    </>
  );
}
