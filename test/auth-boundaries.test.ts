import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getValidSession: vi.fn(),
  getActiveTenantId: vi.fn(),
  findConversation: vi.fn(),
  findUser: vi.fn(),
  sendMail: vi.fn(),
  makeRecoveryToken: vi.fn(),
  headers: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getValidSession: mocks.getValidSession,
  getActiveTenantId: mocks.getActiveTenantId,
}));

vi.mock("@/lib/tenant-db", () => ({
  tenantDb: vi.fn(() => ({
    waConversation: { findFirst: mocks.findConversation },
  })),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    tenant: { findUnique: vi.fn() },
    user: { findUnique: mocks.findUser },
  },
}));

vi.mock("@/lib/bot/engine", () => ({
  handleIncomingMessage: vi.fn(),
}));

vi.mock("@/lib/ratelimit", () => ({
  rateLimit: vi.fn(() => ({ ok: true })),
}));

vi.mock("@/lib/recover", () => ({
  makeRecoveryToken: mocks.makeRecoveryToken,
  completeRecovery: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendMail: mocks.sendMail,
}));

vi.mock("next/headers", () => ({
  headers: mocks.headers,
}));

import { GET as getSimulator } from "@/app/api/sim/route";
import { requestPasswordRecovery } from "@/app/login/recuperar/actions";

describe("fronteras de autorización del simulador", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getActiveTenantId.mockResolvedValue("tenant-1");
    mocks.findConversation.mockResolvedValue(null);
  });

  it("impide que un barber lea conversaciones por teléfono", async () => {
    mocks.getValidSession.mockResolvedValue({
      role: "barber",
      tenantId: "tenant-1",
    });

    const response = await getSimulator(
      new Request("https://ruby.recepzia.com/api/sim?phone=+34698765432")
    );

    expect(response.status).toBe(403);
    expect(mocks.getActiveTenantId).not.toHaveBeenCalled();
    expect(mocks.findConversation).not.toHaveBeenCalled();
  });

  it("mantiene el acceso de owner al simulador de su tenant", async () => {
    mocks.getValidSession.mockResolvedValue({
      role: "owner",
      tenantId: "tenant-1",
    });

    const response = await getSimulator(
      new Request("https://ruby.recepzia.com/api/sim?phone=+34698765432")
    );

    expect(response.status).toBe(200);
    expect(mocks.getActiveTenantId).toHaveBeenCalledOnce();
    expect(mocks.findConversation).toHaveBeenCalledOnce();
  });
});

describe("origen de los enlaces de recuperación", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.PUBLIC_BASE_URL;
    mocks.headers.mockResolvedValue(
      new Headers({
        host: "captura-token.example",
        "x-forwarded-for": "203.0.113.10",
      })
    );
    mocks.findUser.mockResolvedValue({
      id: "user-1",
      email: "owner@example.test",
      name: "Owner QA",
      active: true,
      tokenVersion: 3,
    });
    mocks.makeRecoveryToken.mockReturnValue("token-secreto");
    mocks.sendMail.mockResolvedValue({ ok: true, messageId: "test" });
  });

  it("ignora el Host de la petición y usa el origen público confiable", async () => {
    await requestPasswordRecovery("owner@example.test");

    expect(mocks.sendMail).toHaveBeenCalledOnce();
    const mail = mocks.sendMail.mock.calls[0]?.[0] as { html: string };
    expect(mail.html).toContain(
      "https://ruby.recepzia.com/login/reset?token=token-secreto"
    );
    expect(mail.html).not.toContain("captura-token.example");
  });
});
