export type CartLine = {
  key: string;
  name: string;
  price: number;
  qty: number;
  note?: string;
};

export type CartInput = {
  key: string;
  name: string;
  price: number;
  note?: string;
};

const CART_KEY = 'aminjon-oil-servis:cart:v1';

export function loadCart(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (line): line is Record<string, unknown> =>
          Boolean(line) && typeof line === 'object' && typeof (line as CartLine).name === 'string',
      )
      .map((line) => ({
        key: String(line.key ?? line.name),
        name: String(line.name),
        price: Number(line.price) || 0,
        qty: Math.max(1, Math.floor(Number(line.qty) || 1)),
        note: typeof line.note === 'string' && line.note ? line.note : undefined,
      }));
  } catch {
    return [];
  }
}

export function saveCart(lines: CartLine[]): void {
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify(lines));
  } catch {
    /* xotira to'lgan bo'lsa ham savat ishlashda davom etadi */
  }
}

export function addToCart(current: CartLine[], inputs: CartInput[]): CartLine[] {
  const next = current.map((line) => ({ ...line }));
  inputs.forEach((input) => {
    const found = next.find((line) => line.key === input.key);
    if (found) {
      found.qty += 1;
      return;
    }
    next.push({
      key: input.key,
      name: input.name,
      price: input.price,
      qty: 1,
      note: input.note,
    });
  });
  return next;
}

export const cartTotal = (lines: CartLine[]): number =>
  lines.reduce((sum, line) => sum + line.price * line.qty, 0);

export const cartCount = (lines: CartLine[]): number =>
  lines.reduce((sum, line) => sum + line.qty, 0);
