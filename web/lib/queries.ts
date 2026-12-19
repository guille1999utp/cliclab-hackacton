"use client";

import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/toast";
import { api, errorText } from "./api";
import type {
  Bank, Business, Dashboard, Insights, DevNoticeResult, Device, Me, Member, NoticePage, PairingCode, PaymentDetail, PaymentPage, ReceivingAccount, SuspiciousAttempt, SuspiciousPage,
} from "./types";

const LIVE = 5_000;
const SLOW = 30_000;

export const meQuery = queryOptions({ queryKey: ["me"], queryFn: () => api.get<Me>("/me") });
export const useMe = () => useQuery({ ...meQuery, refetchInterval: SLOW });
export const useBanks = () => useQuery({ queryKey: ["banks"], queryFn: () => api.get<Bank[]>("/banks"), staleTime: Infinity });
export const useDashboard = (date: string) => useQuery({ queryKey: ["dashboard", date], queryFn: () => api.get<Dashboard>(`/dashboard?date=${date}`), refetchInterval: LIVE });
export const useInsights = () => useQuery({ queryKey: ["dashboard", "insights"], queryFn: () => api.get<Insights>("/dashboard/insights"), refetchInterval: SLOW });

export const usePayments = (query: string, enabled = true) =>
  useQuery({ queryKey: ["payments", query], queryFn: () => api.get<PaymentPage>(`/payments?${query}`), enabled, refetchInterval: LIVE, placeholderData: keepPreviousData });

export const usePayment = (id: string | null) =>
  useQuery({ queryKey: ["payment", id], queryFn: () => api.get<PaymentDetail>(`/payments/${encodeURIComponent(id!)}`), enabled: Boolean(id), refetchInterval: LIVE });

export const useSuspicious = (query: string) =>
  useQuery({ queryKey: ["suspicious", query], queryFn: () => api.get<SuspiciousPage>(`/suspicious?${query}`), refetchInterval: LIVE, placeholderData: keepPreviousData });

export const useNotices = (query: string) =>
  useQuery({ queryKey: ["notices", query], queryFn: () => api.get<NoticePage>(`/notices?${query}`), refetchInterval: SLOW, placeholderData: keepPreviousData });

export const useDevices = (every = SLOW) => useQuery({ queryKey: ["devices"], queryFn: () => api.get<Device[]>("/devices"), refetchInterval: every });
export const useAccounts = () => useQuery({ queryKey: ["accounts"], queryFn: () => api.get<ReceivingAccount[]>("/accounts") });
export const useMembers = () => useQuery({ queryKey: ["members"], queryFn: () => api.get<Member[]>("/members") });

/** Mutación que al terminar refresca lo que tocó y, si falla, muestra el mensaje del API. */
function useAction<TInput, TResult>(run: (input: TInput) => Promise<TResult>, refresh: string[], { silent = false } = {}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => Promise.all(refresh.map((key) => client.invalidateQueries({ queryKey: [key] }))),
    onError: (err) => {
      if (!silent) toast(errorText(err), "error");
    },
  });
}

export interface OnboardingInput {
  ownerName: string;
  businessName: string;
  whatsapp: string;
  accounts: { bankKey: string; last4: string | null }[];
}

/** Todo lo que cambia cuando se mueve plata. */
export const MONEY = ["dashboard", "payments", "payment", "suspicious", "notices"];

export const useOnboarding = () => useAction((input: OnboardingInput) => api.post<{ business: Business }>("/onboarding", input), [], { silent: true });
export const useApprove = () => useAction((id: string) => api.post(`/payments/${id}/approve`), MONEY);
export const useResolve = () =>
  useAction(({ id, ...body }: { id: string; status: "RESOLVED" | "DISMISSED"; note?: string }) => api.post<SuspiciousAttempt>(`/suspicious/${id}/resolve`, body), MONEY);
export const useGmailSync = () => useAction<void, unknown>(() => api.post("/gmail/sync"), ["me", ...MONEY]);
export const useDevNotice = () =>
  useAction((input: { amount: number; payerName?: string; bankKey?: string }) => api.post<DevNoticeResult>("/dev/notice", input), MONEY);

export const useUpdateBusiness = () => useAction((input: { name: string; holderName: string | null }) => api.patch("/business", input), ["me"]);
export const usePairingCode = () => useAction<void, PairingCode>(() => api.post<PairingCode>("/devices/pairing-code"), []);
export const useRemoveDevice = () => useAction((id: string) => api.delete(`/devices/${id}`), ["devices", "dashboard"]);
export const useAddAccount = () => useAction((input: { bankKey: string; last4: string | null; label: string | null }) => api.post("/accounts", input), ["accounts"]);
export const useRemoveAccount = () => useAction((id: string) => api.delete(`/accounts/${id}`), ["accounts"]);
export const useAddMember = () => useAction((input: { name: string; phone: string; role: "CASHIER" }) => api.post("/members", input), ["members"], { silent: true });
export const useToggleMember = () => useAction(({ id, active }: { id: string; active: boolean }) => api.patch(`/members/${id}`, { active }), ["members"]);
