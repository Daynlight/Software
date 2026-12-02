import { PromotorRequestStatus } from "../../lib/promotors-client";

const badges: Record<PromotorRequestStatus, { label: string; className: string }> = {
  PENDING: { label: "Oczekuje", className: "bg-alt" },
  ACCEPTED_BY_PROMOTOR: {
    label: "Zaakceptowane przez promotora",
    className: "border border-primary text-primary",
  },
  ACCEPTED: {
    label: "Zaakceptowane",
    className: "bg-primary text-primary-foreground",
  },
  REJECTED: { label: "Odrzucone", className: "border border-foreground" },
};

export default function RequestStatusBadge({
  status,
}: {
  status: PromotorRequestStatus;
}) {
  return (
    <span
      className={`inline-block px-2 py-[3px] text-[13px] font-medium leading-[17px] ${badges[status].className}`}
    >
      {badges[status].label}
    </span>
  );
}
