import type { DraftOrderResponse } from "../types/customer.types";

const RETURN_KEY_PREFIX = "easyprint_checkout_return_";

export interface SavedCheckoutReturnState {
  shopCode: string;
  draftOrder: DraftOrderResponse;
  uploadSessionToken: string;
  pendingCouponCode?: string;
  returnPath?: string;
}

export function saveCheckoutReturnState(
  state: SavedCheckoutReturnState
): void {
  try {
    sessionStorage.setItem(
      `${RETURN_KEY_PREFIX}${state.shopCode}`,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function loadCheckoutReturnState(
  shopCode: string
): SavedCheckoutReturnState | null {
  try {
    const raw = sessionStorage.getItem(`${RETURN_KEY_PREFIX}${shopCode}`);
    if (!raw) return null;
    return JSON.parse(raw) as SavedCheckoutReturnState;
  } catch {
    return null;
  }
}

export function loadAnyCheckoutReturnState(): SavedCheckoutReturnState | null {
  try {
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(RETURN_KEY_PREFIX)) {
        const raw = sessionStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as SavedCheckoutReturnState;
        if (parsed?.shopCode && parsed?.draftOrder && parsed?.uploadSessionToken) {
          return parsed;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function clearCheckoutReturnState(shopCode: string): void {
  try {
    sessionStorage.removeItem(`${RETURN_KEY_PREFIX}${shopCode}`);
  } catch {
    // Ignore storage errors
  }
}