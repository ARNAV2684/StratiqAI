/**
 * The orb's still stand-in (S2.2.3): shown while the 3D orb loads, and wherever a page wants Nova without
 * WebGL. A soft disc in Nova's blue, drawn from tokens.
 */
export function OrbStill({ size, className }: { size: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{
        display: 'block',
        width: size,
        height: size,
        borderRadius: '50%',
        background:
          'radial-gradient(circle at 38% 34%, var(--color-nova-light, var(--color-paper-2)) 0%, var(--color-nova) 34%, var(--color-nova-shade) 68%, var(--color-nova-edge) 100%)',
        boxShadow: '0 0 0 1px var(--color-rule)',
      }}
    />
  );
}
