"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Check,
  Upload,
  FileText,
  X,
  Loader2,
  Building2,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

interface Plan {
  id: string;
  name: string;
  price: string;
  billingCycle: string;
  features: string[];
  description: string | null;
}

export function SubscribeSection() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");

  const [hotelName, setHotelName] = useState("");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [applicantName, setApplicantName] = useState("");
  const [applicantEmail, setApplicantEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessLicenseNumber, setBusinessLicenseNumber] = useState("");
  const [licenseFile, setLicenseFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedHotel, setSubmittedHotel] = useState<{
    name: string;
    plan: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/public/plans")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Plan[]) => {
        if (Array.isArray(data) && data.length > 0) {
          setPlans(data);
          setSelectedPlanId(data[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setPlansLoading(false));
  }, []);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || null;

  const handleSelectPlan = (planId: string) => {
    setSelectedPlanId(planId);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Business license file must be under 10 MB");
      return;
    }
    setError(null);
    setLicenseFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!licenseFile) {
      setError("Please upload a photo or PDF of your business license");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("hotelName", hotelName.trim());
      formData.append("location", location.trim());
      formData.append("phone", phone.trim());
      formData.append("applicantName", applicantName.trim());
      formData.append("applicantEmail", applicantEmail.trim());
      formData.append("password", password);
      formData.append("businessLicenseNumber", businessLicenseNumber.trim());
      formData.append("businessLicenseFile", licenseFile);
      if (selectedPlanId) {
        formData.append("subscriptionPlanId", selectedPlanId);
      }

      const res = await fetch("/api/public/hotel-applications", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not submit your request");
      }

      setSubmittedHotel({
        name: data.hotel?.name || hotelName,
        plan: data.hotel?.subscriptionPlan || selectedPlan?.name || "Standard",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedHotel(null);
    setHotelName("");
    setLocation("");
    setPhone("");
    setApplicantName("");
    setApplicantEmail("");
    setPassword("");
    setBusinessLicenseNumber("");
    setLicenseFile(null);
    setError(null);
  };

  return (
    <section id="subscribe" className="bg-white py-20 sm:py-28 px-5 sm:px-8 border-b border-stone-200/80">
      <div className="max-w-6xl mx-auto space-y-14">
        <div className="max-w-2xl space-y-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#ea580c]">
            Add your hotel
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-stone-950 leading-tight">
            Pick a plan and send your hotel details.
          </h2>
          <p className="text-base text-stone-600 leading-relaxed">
            Choose the subscription plan that fits your place, upload your
            business license, and we will review and turn on your account.
          </p>
        </div>

        {/* Subscription Plans */}
        {plansLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-64 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 animate-pulse"
              />
            ))}
          </div>
        ) : plans.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => {
              const isSelected = plan.id === selectedPlanId;
              const features = Array.isArray(plan.features) ? plan.features : [];
              return (
                <div
                  key={plan.id}
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`cursor-pointer rounded-2xl p-7 flex flex-col justify-between transition-all border ${
                    isSelected
                      ? "bg-[#FAF8F5] border-[#ea580c] ring-2 ring-[#ea580c]/20 shadow-sm"
                      : "bg-[#FAF8F5] border-stone-200/80 hover:border-stone-400"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-stone-950">
                        {plan.name}
                      </h3>
                      {isSelected && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#ea580c] text-white text-[11px] font-bold">
                          Selected
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold tracking-tight text-stone-950">
                        ETB {Number(plan.price).toLocaleString()}
                      </span>
                      <span className="text-xs font-medium text-stone-500">
                        / {plan.billingCycle === "yearly" ? "year" : "month"}
                      </span>
                    </div>

                    {plan.description && (
                      <p className="text-sm text-stone-600 leading-relaxed">
                        {plan.description}
                      </p>
                    )}

                    {features.length > 0 && (
                      <ul className="space-y-2 pt-2 border-t border-stone-200/80">
                        {features.map((feat, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-sm text-stone-700"
                          >
                            <Check className="w-4 h-4 text-[#ea580c] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectPlan(plan.id);
                    }}
                    className={`mt-6 w-full py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors ${
                      isSelected
                        ? "bg-stone-950 text-white"
                        : "bg-white border border-stone-300 text-stone-900 hover:border-stone-950"
                    }`}
                  >
                    {isSelected ? "Plan Selected" : "Choose Plan"}
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Application Form */}
        <div
          ref={formRef}
          className="rounded-2xl bg-[#FAF8F5] border border-stone-200/80 p-6 sm:p-10"
        >
          {submittedHotel ? (
            <div className="max-w-lg mx-auto text-center py-8 space-y-5">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-stone-950">
                  Request sent for {submittedHotel.name}
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  We received your application for the{" "}
                  <span className="font-semibold text-stone-900">
                    {submittedHotel.plan}
                  </span>{" "}
                  plan along with your business license. Once an admin reviews
                  and approves it, you can sign in with your email and password.
                </p>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-stone-300 text-xs font-bold uppercase tracking-wider text-stone-800 hover:border-stone-950 transition-colors"
              >
                Submit another hotel
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-stone-200/80">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white border border-stone-200 text-[#ea580c] flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-stone-950">
                      Hotel application
                    </h3>
                    <p className="text-xs text-stone-500">
                      Fill in your hotel info and attach your business license.
                    </p>
                  </div>
                </div>
                {selectedPlan && (
                  <div className="text-xs font-semibold text-stone-700 bg-white border border-stone-200 px-3.5 py-2 rounded-lg">
                    Plan:{" "}
                    <span className="text-[#ea580c] font-bold">
                      {selectedPlan.name}
                    </span>{" "}
                    (ETB {Number(selectedPlan.price).toLocaleString()}/
                    {selectedPlan.billingCycle === "yearly" ? "yr" : "mo"})
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {plans.length > 0 && (
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                      Subscription Plan *
                    </label>
                    <select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      required
                      className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-950 focus:outline-none focus:border-[#ea580c]"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — ETB {Number(p.price).toLocaleString()} /{" "}
                          {p.billingCycle === "yearly" ? "year" : "month"}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Hotel Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={hotelName}
                    onChange={(e) => setHotelName(e.target.value)}
                    placeholder="e.g. Skylight Hotel"
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-950 placeholder:text-stone-400 focus:outline-none focus:border-[#ea580c]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Location / City
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Bole, Addis Ababa"
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-950 placeholder:text-stone-400 focus:outline-none focus:border-[#ea580c]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+251 911 000 000"
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-950 placeholder:text-stone-400 focus:outline-none focus:border-[#ea580c]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Business License Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={businessLicenseNumber}
                    onChange={(e) => setBusinessLicenseNumber(e.target.value)}
                    placeholder="e.g. BL-2026-004812"
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-950 placeholder:text-stone-400 focus:outline-none focus:border-[#ea580c]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Owner / Manager Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="Full name"
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-950 placeholder:text-stone-400 focus:outline-none focus:border-[#ea580c]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={applicantEmail}
                    onChange={(e) => setApplicantEmail(e.target.value)}
                    placeholder="owner@yourhotel.com"
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-950 placeholder:text-stone-400 focus:outline-none focus:border-[#ea580c]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Account Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-950 placeholder:text-stone-400 focus:outline-none focus:border-[#ea580c]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Business License File (Image or PDF) *
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  {licenseFile ? (
                    <div className="flex items-center justify-between gap-3 bg-white border border-stone-200 rounded-xl px-4 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-[#ea580c] shrink-0" />
                        <span className="text-sm text-stone-800 truncate">
                          {licenseFile.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLicenseFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="p-1 text-stone-400 hover:text-stone-800"
                        aria-label="Remove file"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center justify-center gap-2 bg-white border border-dashed border-stone-300 hover:border-[#ea580c] rounded-xl px-4 py-3 text-sm font-medium text-stone-600 hover:text-stone-950 transition-colors"
                    >
                      <Upload className="w-4 h-4 text-[#ea580c]" />
                      Upload business license
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-stone-500">
                  Your hotel will be reviewed by our admin team before going live.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      Submit Hotel Request
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
