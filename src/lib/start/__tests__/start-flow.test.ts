import { describe, expect, it } from "vitest";
import {
  carriedRoleTitle,
  companyFromEmail,
  companyGuessFromEmail,
  corporateDomainOf,
  emailDomainOf,
  intakeGoesToStart,
  newRolePath,
  START_REVIEW_LINE,
  START_TERMS_LINE,
  websiteFromEmail,
} from "../start-flow";
import {
  DEPLOY_LABEL,
  DEPLOY_PROGRESS,
  NEW_ROLE_RADAR_LINE,
  REVIEW_LINE,
} from "@/lib/client/intake-v2";
import { experienceStateFrom } from "@/hooks/use-client-experience-v2";

describe("/start: company from the work email", () => {
  it("reads the domain, lower case, trimmed", () => {
    expect(emailDomainOf("  Jane@Northwind.com ")).toBe("northwind.com");
    expect(emailDomainOf("not-an-email")).toBeNull();
  });

  it("free mail has no corporate domain and no suggested company", () => {
    expect(corporateDomainOf("jane@gmail.com")).toBeNull();
    expect(companyFromEmail("jane@gmail.com")).toBe("");
    expect(websiteFromEmail("jane@outlook.com")).toBeNull();
  });

  it("turns the domain into a readable company name", () => {
    expect(corporateDomainOf("jane@northwind.com")).toBe("northwind.com");
    expect(companyFromEmail("jane@northwind.com")).toBe("Northwind");
    expect(companyFromEmail("jane@northwind-health.co.uk")).toBe("Northwind Health");
    expect(websiteFromEmail("jane@northwind.com")).toBe("https://northwind.com");
  });

  it("splits hyphens and underscores, drops subdomains", () => {
    expect(companyFromEmail("jane@acme-corp.com")).toBe("Acme Corp");
    expect(companyFromEmail("jane@acme--corp.com")).toBe("Acme Corp");
    expect(companyFromEmail("jane@mail.acme.com")).toBe("Acme");
    expect(companyFromEmail("jane@acme.com.br")).toBe("Acme");
  });

  it("flags a long joined label for a second look, still prefilled", () => {
    expect(companyGuessFromEmail("test@flowgroupventures.com")).toEqual({
      name: "Flowgroupventures",
      needsCheck: true,
    });
    // 12 letters or fewer reads as one word: no flag.
    expect(companyGuessFromEmail("jane@northwindhlt.com").needsCheck).toBe(false);
    expect(companyGuessFromEmail("jane@abcdefghijkl.com").needsCheck).toBe(false);
    expect(companyGuessFromEmail("jane@abcdefghijklm.com").needsCheck).toBe(true);
    // Separators mean the words are already split.
    expect(companyGuessFromEmail("jane@flow-group-ventures.com")).toEqual({
      name: "Flow Group Ventures",
      needsCheck: false,
    });
    expect(companyGuessFromEmail("jane@gmail.com")).toEqual({ name: "", needsCheck: false });
  });
});

describe("/start: the role carried to New role", () => {
  it("trims, collapses spaces, caps at 200, ignores non-strings", () => {
    expect(carriedRoleTitle("  Senior   IP  Attorney ")).toBe("Senior IP Attorney");
    expect(carriedRoleTitle("x".repeat(300))).toHaveLength(200);
    expect(carriedRoleTitle(undefined)).toBe("");
    expect(carriedRoleTitle(42)).toBe("");
  });

  it("goes to /client/positions/new with ?title= only when there is one", () => {
    expect(newRolePath("Controller")).toEqual({
      to: "/client/positions/new",
      search: { title: "Controller" },
    });
    expect(newRolePath("  ")).toEqual({ to: "/client/positions/new", search: {} });
  });
});

describe("/intake → /start redirect (signed out)", () => {
  it("sends a fresh visit (with or without ?role=) to /start", () => {
    expect(intakeGoesToStart({})).toBe(true);
    expect(intakeGoesToStart({ role: "Controller" })).toBe(true);
    expect(intakeGoesToStart({ look: "v2" })).toBe(true);
  });

  it.each(["resume", "draft", "token", "intakeId", "prefill", "carry", "duplicate"])(
    "keeps an in-flight intake (%s) on /intake",
    (key) => {
      expect(intakeGoesToStart({ [key]: "1" })).toBe(false);
      expect(intakeGoesToStart({ [key]: "" })).toBe(true);
    },
  );
});

describe("first-time flow copy", () => {
  it("states the terms, the review promise and the deploy steps", () => {
    expect(START_TERMS_LINE).toBe("I accept the Terms and Privacy policy.");
    expect(START_REVIEW_LINE).toBe(
      "We review every new role within 1 business day, then the agents start.",
    );
    expect(REVIEW_LINE).toBe(START_REVIEW_LINE);
    expect(NEW_ROLE_RADAR_LINE).toBe("Paste the job description below and I'll fill in the rest.");
    expect(DEPLOY_LABEL).toBe("Deploy sourcing agents");
    expect(DEPLOY_PROGRESS).toEqual({
      saving: "Saving your role…",
      deploying: "Deploying… sending your brief to Deep Search Radar",
    });
  });
});

describe("client experience switch: loading-aware state (F-16)", () => {
  it("is loading only while the first read runs with no remembered answer", () => {
    expect(experienceStateFrom({ enabled: true, data: undefined, isPending: true })).toEqual({
      v2: false,
      loading: true,
    });
  });
  it("a remembered answer shows at once", () => {
    expect(experienceStateFrom({ enabled: true, data: { v2: true }, isPending: false })).toEqual({
      v2: true,
      loading: false,
    });
    expect(experienceStateFrom({ enabled: true, data: { v2: false }, isPending: false })).toEqual({
      v2: false,
      loading: false,
    });
  });
  it("no workspace or a failed read is not loading and is off", () => {
    expect(experienceStateFrom({ enabled: false, data: undefined, isPending: true })).toEqual({
      v2: false,
      loading: false,
    });
    expect(experienceStateFrom({ enabled: true, data: undefined, isPending: false })).toEqual({
      v2: false,
      loading: false,
    });
  });
});
