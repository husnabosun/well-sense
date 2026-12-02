import InfoTip, { TIPS } from './InfoTip';

/** Boron is never measured; it is an estimate from the cheap sensors. */
export default function VirtualTag() {
  return (
    <>
      <span className="ml-1.5 inline-block whitespace-nowrap rounded-md bg-[#E8F0FE] px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-[#1D4ED8]">sanal sensör</span>
      <InfoTip text={TIPS.boron} />
    </>
  );
}
