
interface EscudoProps {
  className?: string;
  relleno?: boolean;
}

export function Escudo({
  className = 'w-40 h-25',
  relleno = true,
}: EscudoProps) {
  return (
    <img
      src="/escudo.png"
      alt="Escudo de la Universidad Nacional de San Agustín de Arequipa"
      className={`${className} object-contain`}
      style={{
        opacity: relleno ? 1 : 0.65,
      }}
      aria-hidden="true"
    />
  );
}
