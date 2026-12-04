export interface PurchaseOrderInvokeClient {
  auth: { getSession: () => Promise<{ data: { session: { access_token: string } | null }; error: unknown | null }> };
  functions: { invoke: (name: string, options: { body: Record<string, unknown>; headers: Record<string, string> }) => Promise<{ data: unknown; error: unknown | null }> };
}
export type PurchaseOrderInvokeResult<T> = { success: true; data: T } | { success: false; error: unknown };
/** Every P5 command is routed through a caller-JWT Edge Function, never direct table writes. */
export async function invokePurchaseOrderFunction<T>(client: PurchaseOrderInvokeClient, name: string, body: Record<string, unknown>): Promise<PurchaseOrderInvokeResult<T>> {
  const current = await client.auth.getSession();
  if (current.error || !current.data.session?.access_token) return { success: false, error: current.error ?? new Error('UNAUTHENTICATED') };
  const response = await client.functions.invoke(name, { body, headers: { Authorization: 'Bearer ' + current.data.session.access_token } });
  if (response.error) return { success: false, error: response.error };
  return { success: true, data: response.data as T };
}
