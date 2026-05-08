"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { getToken } from "../lib/auth";
import { Button, Input, Panel, Textarea } from "./ui/shell";

const initialState = {
  businessName: "",
  businessCategory: "",
  phone: "",
  address: "",
  workingHours: "",
  deliveryInfo: "",
  paymentInfo: "",
  guaranteeInfo:
    "Mahsulot turiga qarab kafolat shartlari oldindan aytiladi. Texnik mahsulotlarda ishga tushirib tekshirish bo'yicha yordam beramiz. Zavod nuqsoni aniqlansa, imkon qadar tez yechim beriladi.",
  returnPolicy:
    "7 kun ichida zavod nuqsoni bo'lsa almashtirish bo'yicha yordam beramiz. Qadoq va holati saqlangan mahsulotlar bo'yicha qayta ko'rib chiqiladi. Har bir holat mahsulot turiga qarab individual tekshiriladi.",
  location: "",
  salesTone: "friendly, confident, premium, concise",
  discounts: "",
  deliveryEnabled: true,
  pickupEnabled: true,
  storeAddress: "",
  storeLocationLat: "",
  storeLocationLng: "",
  deliveryZones: "",
  baseDeliveryFee: "0",
  freeDeliveryThreshold: "",
  estimatedDeliveryTime: "",
  pickupPreparationTime: "",
  telegramBotToken: "",
  welcomeMessage:
    "Assalomu alaykum! Do'konimizga xush kelibsiz. Mahsulot, narx, yetkazib berish yoki buyurtma haqida yozishingiz mumkin.",
};

export function OnboardingForm() {
  const [form, setForm] = useState(initialState);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) {
      return;
    }

    void apiFetch<{
      businessProfile?: Record<string, string | boolean | string[]>;
      botConfig?: Record<string, string>;
    }>("/profile", {}, token).then((data) => {
      setError("");
      const businessProfile = data?.businessProfile;
      if (!businessProfile) {
        return;
      }

      setForm((current) => ({
        ...current,
        ...businessProfile,
        deliveryZones: Array.isArray(businessProfile.deliveryZones)
          ? businessProfile.deliveryZones.join(", ")
          : "",
        storeLocationLat: businessProfile.storeLocationLat ? String(businessProfile.storeLocationLat) : "",
        storeLocationLng: businessProfile.storeLocationLng ? String(businessProfile.storeLocationLng) : "",
        baseDeliveryFee: businessProfile.baseDeliveryFee ? String(businessProfile.baseDeliveryFee) : "0",
        freeDeliveryThreshold: businessProfile.freeDeliveryThreshold
          ? String(businessProfile.freeDeliveryThreshold)
          : "",
        telegramBotToken: data.botConfig?.telegramBotToken || "",
        welcomeMessage: data.botConfig?.welcomeMessage || "",
      }));
    }).catch((loadError) => {
      setError(loadError instanceof Error ? loadError.message : "Failed to load setup");
    });
  }, []);

  async function submit() {
    const token = getToken();
    if (!token) {
      return;
    }

    try {
      setError("");
      await apiFetch("/profile", {
        method: "PUT",
        body: JSON.stringify({
          ...form,
          storeLocationLat: form.storeLocationLat ? Number(form.storeLocationLat) : undefined,
          storeLocationLng: form.storeLocationLng ? Number(form.storeLocationLng) : undefined,
          deliveryZones: form.deliveryZones
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          baseDeliveryFee: Number(form.baseDeliveryFee || 0),
          freeDeliveryThreshold: form.freeDeliveryThreshold ? Number(form.freeDeliveryThreshold) : undefined,
        }),
      }, token);
      setSaved("Setup saved");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to save setup");
      setSaved("");
    }
  }

  return (
    <Panel>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Setup Wizard</h1>
        <p className="mt-2 text-sm text-mist">Configure the business data the sales agent is allowed to use.</p>
        {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[
          ["businessName", "Business name"],
          ["businessCategory", "Business category"],
          ["phone", "Phone"],
          ["address", "Address"],
          ["workingHours", "Working hours"],
          ["location", "Location"],
          ["paymentInfo", "Payment methods"],
          ["guaranteeInfo", "Guarantee info"],
          ["returnPolicy", "Return policy"],
          ["telegramBotToken", "Telegram bot token"],
        ].map(([key, label]) => (
          <Input
            key={key}
            placeholder={label}
            value={String(form[key as keyof typeof form] ?? "")}
            onChange={(e) => setForm((current) => ({ ...current, [key]: e.target.value }))}
          />
        ))}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="flex items-center gap-3 text-sm text-mist">
          <input
            type="checkbox"
            checked={form.deliveryEnabled}
            onChange={(e) => setForm((current) => ({ ...current, deliveryEnabled: e.target.checked }))}
          />
          Delivery enabled
        </label>
        <label className="flex items-center gap-3 text-sm text-mist">
          <input
            type="checkbox"
            checked={form.pickupEnabled}
            onChange={(e) => setForm((current) => ({ ...current, pickupEnabled: e.target.checked }))}
          />
          Pickup enabled
        </label>
        {[
          ["storeAddress", "Store address"],
          ["storeLocationLat", "Store latitude"],
          ["storeLocationLng", "Store longitude"],
          ["deliveryZones", "Delivery zones (comma separated)"],
          ["baseDeliveryFee", "Base delivery fee"],
          ["freeDeliveryThreshold", "Free delivery threshold"],
          ["estimatedDeliveryTime", "Estimated delivery time"],
          ["pickupPreparationTime", "Pickup preparation time"],
        ].map(([key, label]) => (
          <Input
            key={key}
            placeholder={label}
            value={String(form[key as keyof typeof form] ?? "")}
            onChange={(e) => setForm((current) => ({ ...current, [key]: e.target.value }))}
          />
        ))}
      </div>
      <div className="mt-4 grid gap-4">
        <Textarea
          placeholder="Delivery rules"
          value={form.deliveryInfo}
          onChange={(e) => setForm((current) => ({ ...current, deliveryInfo: e.target.value }))}
        />
        <Textarea
          placeholder="Sales tone"
          value={form.salesTone}
          onChange={(e) => setForm((current) => ({ ...current, salesTone: e.target.value }))}
        />
        <Textarea
          placeholder="Guarantee details"
          value={form.guaranteeInfo}
          onChange={(e) => setForm((current) => ({ ...current, guaranteeInfo: e.target.value }))}
        />
        <Textarea
          placeholder="Return / exchange policy"
          value={form.returnPolicy}
          onChange={(e) => setForm((current) => ({ ...current, returnPolicy: e.target.value }))}
        />
        <Textarea
          placeholder="Discount notes"
          value={form.discounts}
          onChange={(e) => setForm((current) => ({ ...current, discounts: e.target.value }))}
        />
        <Textarea
          placeholder="Welcome message"
          value={form.welcomeMessage}
          onChange={(e) => setForm((current) => ({ ...current, welcomeMessage: e.target.value }))}
        />
      </div>
      <div className="mt-6 flex items-center gap-4">
        <Button onClick={submit}>Save Setup</Button>
        {saved ? <span className="text-sm text-glow">{saved}</span> : null}
      </div>
    </Panel>
  );
}
