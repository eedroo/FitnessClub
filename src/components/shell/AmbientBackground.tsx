/**
 * Fundo dos ecrãs: brilho azul-aço fixo que desce do topo (`mg-glow`, design system 2026-12) até `--system-bg`.
 * Substitui as orbes desfocadas em movimento; parado, por isso nada a desligar com "Reduzir movimento".
 */
export function AmbientBackground() {
  return <div className="mg-ambient mg-glow" aria-hidden="true" />;
}
