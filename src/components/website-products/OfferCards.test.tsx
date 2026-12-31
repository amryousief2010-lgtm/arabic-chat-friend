import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OfferOverviewCard } from "./OfferCards";
import type { OfferOverview } from "@/lib/websiteOffers";

afterEach(() => cleanup());

const offer = (extra: Partial<OfferOverview> = {}): OfferOverview => ({
  box: { id: "b3", name: "بوكس التوفير", offer_price: 1080, shipping_cost: 0, is_active: true, items: [] },
  status: "active",
  maps: [{ woo_product_id: 99, woo_variation_id: 0, kind: "offer_box", product_id: null, offer_box_id: "b3" }],
  primary: null,
  linked: true,
  hiddenOnSite: true,
  wooProductId: 99,
  sitePrice: null,
  permalink: null,
  priceMismatch: false,
  ...extra,
});

describe("OfferOverviewCard publish button", () => {
  it("shows «نشر على الموقع» only when the linked offer is hidden on the site", () => {
    const onPublish = vi.fn();
    const { rerender } = render(
      <OfferOverviewCard offer={offer()} onUpdate={vi.fn()} onAdd={vi.fn()} onPublish={onPublish} />,
    );
    expect(screen.getByRole("button", { name: "نشر على الموقع" })).toBeEnabled();

    rerender(
      <OfferOverviewCard offer={offer({ hiddenOnSite: false, sitePrice: 1080 })} onUpdate={vi.fn()} onAdd={vi.fn()} onPublish={onPublish} />,
    );
    expect(screen.queryByRole("button", { name: "نشر على الموقع" })).not.toBeInTheDocument();
  });

  it("disables publish with a reason when the offer is inactive, expired, or not started", () => {
    const { rerender } = render(
      <OfferOverviewCard offer={offer({ status: "inactive", box: { id: "b3", name: "بوكس التوفير", offer_price: 1080, shipping_cost: 0, is_active: false, items: [] } })} onUpdate={vi.fn()} onAdd={vi.fn()} onPublish={vi.fn()} />,
    );
    expect(screen.getByRole("button", { name: "نشر على الموقع" })).toBeDisabled();
    expect(screen.getByText(/فعّله أولاً/)).toBeInTheDocument();

    rerender(<OfferOverviewCard offer={offer({ status: "expired" })} onUpdate={vi.fn()} onAdd={vi.fn()} onPublish={vi.fn()} />);
    expect(screen.getByRole("button", { name: "نشر على الموقع" })).toBeDisabled();
    expect(screen.getByText(/عدّل مدة الصلاحية أولاً/)).toBeInTheDocument();

    rerender(<OfferOverviewCard offer={offer({ status: "scheduled" })} onUpdate={vi.fn()} onAdd={vi.fn()} onPublish={vi.fn()} />);
    expect(screen.getByRole("button", { name: "نشر على الموقع" })).toBeDisabled();
    expect(screen.getByText(/انتظر تاريخ البداية/)).toBeInTheDocument();
  });
});
