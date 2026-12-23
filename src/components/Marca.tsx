import "./marca.css";

/** O ícone do painel (o mesmo desenho de `app/icon.svg`) e o nome, que levam ao começo. O ícone é enfeite: o nome já diz o que é. */
export function Marca() {
  return (
    <strong>
      <a className="marca" href="/">
        <svg className="marca-icone" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <g transform="rotate(-30 14 15)">
            <rect x="4" y="11" width="20" height="8" rx="2" />
            <path d="M19 11V19" />
          </g>
          <path d="M15 19V23.5M15 23.5 8.5 29.5M15 23.5 21.5 29.5" />
          <path className="estrela" d="M27 2.3 28.2 5 31 6 28.2 7 27 9.7 25.8 7 23 6 25.8 5Z" />
        </svg>
        <span className="marca-nome">Agent Observatory</span>
      </a>
    </strong>
  );
}
