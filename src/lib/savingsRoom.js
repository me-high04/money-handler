import { api } from './api.js';
import { lei } from './format.js';

// Nu poți pune deoparte mai mult decât ai în soldul curent. Întoarce mesajul de eroare sau null.
export async function savingsRoomError(amount) {
  try {
    const b = await api.balances();
    const avail = Number(b?.current_balance ?? 0);
    if (amount > avail + 0.005) return avail > 0 ? `Ai doar ${lei(avail)} în sold. Nu poți pune deoparte mai mult.` : 'Nu ai bani în sold de pus deoparte.';
  } catch { /* verifică și serverul */ }
  return null;
}
