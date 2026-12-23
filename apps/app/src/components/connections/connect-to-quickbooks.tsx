import Image from 'next/image';

const CONNECT_URL = '/api/connect/quickbooks/start';

/** Intuit's button, unchanged: its size and both of its states (base and hover). */
export function ConnectToQuickBooks({ demo = false }: { demo?: boolean }) {
  return (
    <a
      href={demo ? undefined : CONNECT_URL}
      aria-disabled={demo || undefined}
      className="group inline-block rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <Image
        src="/intuit/C2QB_green_btn_med_default.svg"
        alt="Connect to QuickBooks"
        width={223}
        height={36}
        unoptimized
        className="block group-hover:hidden group-focus-visible:hidden"
      />
      <Image
        src="/intuit/C2QB_green_btn_med_hover.svg"
        alt=""
        aria-hidden="true"
        width={223}
        height={36}
        unoptimized
        className="hidden group-hover:block group-focus-visible:block"
      />
    </a>
  );
}
