/** Mapa desenhado (ruas, um parque, o rio e o pino) para mostrar os treinos marcados sem carregar um mapa verdadeiro. */
export function MapSketch() {
  return (
    <div className="mg-map-sketch" aria-hidden="true">
      <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
        <path className="mg-map-sketch__water" d="M0 150c60-26 110 6 170-10s100-30 150-18v58H0z" />
        <rect className="mg-map-sketch__park" x="188" y="18" width="92" height="62" rx="14" />
        <path className="mg-map-sketch__road" d="M-10 52h340M-10 104 330 88M62-10v150M150-10l10 160M300-10l-14 140" />
        <path className="mg-map-sketch__path" d="M62 104 150 98 158 52 224 52" />
      </svg>
      <span className="mg-map-sketch__pin" />
    </div>
  );
}
