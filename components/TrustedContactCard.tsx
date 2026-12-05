"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, PhoneCall, Trash2, UserCheck, Users } from "lucide-react";
import {
  buildTelHref,
  clearTrustedContact,
  saveTrustedContact,
  validateTrustedContact,
  type TrustedContact,
} from "@/lib/trusted-contact";

interface TrustedContactCardProps {
  contact: TrustedContact | null;
  onContactChange: (next: TrustedContact | null) => void;
}

export function TrustedContactCard({
  contact,
  onContactChange,
}: TrustedContactCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [nameInput, setNameInput] = useState(contact?.name ?? "");
  const [phoneInput, setPhoneInput] = useState(contact?.phone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  const handleToggle = () => {
    const nextOpen = !isOpen;
    if (nextOpen && contact) {
      setNameInput(contact.name);
      setPhoneInput(contact.phone);
    }
    setError(null);
    setSavedBanner(false);
    setIsOpen(nextOpen);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateTrustedContact(nameInput, phoneInput);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    saveTrustedContact(validated.contact);
    onContactChange(validated.contact);
    setNameInput(validated.contact.name);
    setPhoneInput(validated.contact.phone);
    setError(null);
    setSavedBanner(true);
    setIsOpen(false);
  };

  const handleRemove = () => {
    clearTrustedContact();
    onContactChange(null);
    setNameInput("");
    setPhoneInput("");
    setError(null);
    setSavedBanner(false);
  };

  return (
    <div
      id="trusted-contact"
      className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-800">
            {contact ? (
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Users className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              Trusted-Contact &ldquo;Break the Isolation&rdquo; Mode
            </h2>
            <p className="text-xs text-slate-600">
              {contact
                ? `Saved on this device: ${contact.name} (${contact.phone}). Available for one-tap call or alert.`
                : "Optional: Save a family member or trusted friend on this device for one-tap calling if pressured."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {contact && (
            <a
              href={buildTelHref(contact.phone)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Call {contact.name}</span>
            </a>
          )}
          <button
            type="button"
            onClick={handleToggle}
            aria-expanded={isOpen}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <span>{contact ? "Edit" : "Set up contact"}</span>
            {isOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {savedBanner && contact && (
        <p
          role="status"
          className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-950"
        >
          Saved {contact.name} in this browser only. One-tap call &amp;
          WhatsApp alert buttons will appear directly on scam results.
        </p>
      )}

      {isOpen && (
        <form
          onSubmit={handleSave}
          className="mt-4 space-y-3 border-t border-slate-200 pt-4"
          noValidate
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="trusted-contact-name"
                className="block text-xs font-semibold text-slate-800"
              >
                Trusted person&apos;s name
              </label>
              <input
                id="trusted-contact-name"
                type="text"
                maxLength={40}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., Ananya (Daughter) or Rohan"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="trusted-contact-phone"
                className="block text-xs font-semibold text-slate-800"
              >
                Phone number
              </label>
              <input
                id="trusted-contact-phone"
                type="tel"
                maxLength={20}
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., 9876543210 or +919876543210"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Save on this device
              </button>
              {contact && (
                <button
                  type="button"
                  onClick={handleRemove}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <p className="text-xs text-slate-600">
              Optional. Saved only in this browser — never sent to our server or
              AI. Scam descriptions are never saved.
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
