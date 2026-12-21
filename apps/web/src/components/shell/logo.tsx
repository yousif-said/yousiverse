export function Logo({ large = false }: { large?: boolean }) {
  const size = large ? 104 : 40;
  return (
    // biome-ignore lint/performance/noImgElement: static brand mark
    <img
      src="/logo.png"
      alt=""
      width={size}
      height={size}
      className={large ? "logo logo--large" : "logo"}
      aria-hidden
    />
  );
}
