/** An on/off switch's picture: the button around it carries `role="switch"` and the name. */
export function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative h-[18px] w-[32px] shrink-0 rounded-full transition-colors duration-short ${on ? 'bg-[var(--royal)]' : 'bg-rule-2'}`}
    >
      <span
        className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-[left] duration-short ${on ? 'left-[16px]' : 'left-[2px]'}`}
      />
    </span>
  );
}
