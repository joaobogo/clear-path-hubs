/**
 * Renders the client home (today's Overview or the mission control home) from
 * the fixture workspace, with no network: every query is pre-filled with the
 * fixture and server functions refuse to run. Used by the Phase 2 tests.
 *
 * The test file must mock @tanstack/react-start, @tanstack/react-router and
 * (to see inside "More") the collapsible; see mockClientHomeModules.
 */
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as F from "../fixtures/client-overview-fixture";

export type HomeFixture = {
  overview?: unknown;
  spine?: unknown;
  rolesNeedingDetails?: unknown;
  pendingPaymentRoles?: unknown;
};

export function renderClientHome(el: ReactNode, fx: HomeFixture = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(["client-context", null], F.context);
  qc.setQueryData(["client-overview", F.ORG], fx.overview ?? F.overview);
  qc.setQueryData(["client-candidates", F.ORG, "overview-best"], F.candidates);
  qc.setQueryData(["client", "pending-payment-roles", F.ORG], fx.pendingPaymentRoles ?? F.pendingPaymentRoles);
  qc.setQueryData(["client", "roles-needing-details", F.ORG], fx.rolesNeedingDetails ?? F.rolesNeedingDetails);
  if (fx.spine !== null) qc.setQueryData(["outreach-spine", F.ORG], fx.spine ?? F.outreachSpine);
  return renderToStaticMarkup(createElement(QueryClientProvider, { client: qc }, el));
}

/** Visible text only, whitespace collapsed: what a reader sees. */
export function textOf(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
