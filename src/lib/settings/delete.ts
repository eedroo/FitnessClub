/** R82 — Apagar a conta: o botão só acende com a palavra-passe e a palavra certa (como o servidor a compara). Puro. */
export function deleteReady(password: string, confirmText: string, word: string): boolean {
  return password.length > 0 && confirmText.trim().toLocaleUpperCase() === word;
}
