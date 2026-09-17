import { useState } from "react";
import { saveLead } from "../data/siteData";
import {
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

export default function EnquiryForm() {
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    service: "",
    message: "",
  });

  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);

  /* =========================
     VALIDATION
  ========================= */
  const validate = () => {
    const newErrors = {};

    const name = formData.name.trim();
    const phone = formData.phone.trim();
    const email = formData.email.trim();
    const service = formData.service;
    const message = formData.message.trim();

    /* Name */
    if (!name) {
      newErrors.name = "Name is required.";
    } else if (name.length < 2) {
      newErrors.name = "Name must contain at least 2 characters.";
    } else if (name.length > 50) {
      newErrors.name = "Name must not exceed 50 characters.";
    } else if (!/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(name)) {
      newErrors.name =
        "Name can contain only letters and single spaces.";
    }

    /* Phone */
    if (!phone) {
      newErrors.phone = "Phone number is required.";
    } else if (!/^[6-9]\d{9}$/.test(phone)) {
      newErrors.phone =
        "Enter a valid 10-digit Indian mobile number.";
    }

    /* Email */
    if (!email) {
      newErrors.email = "Email address is required.";
    } else if (
      !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(
        email
      )
    ) {
      newErrors.email = "Enter a valid email address.";
    }

    /* Service */
    if (!service) {
      newErrors.service = "Please select a service.";
    }

    /* Message */
    if (!message) {
      newErrors.message = "Message is required.";
    } else if (message.length < 10) {
      newErrors.message =
        "Message must contain at least 10 characters.";
    } else if (message.length > 500) {
      newErrors.message =
        "Message must not exceed 500 characters.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  /* =========================
     INPUT CHANGE
  ========================= */
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear field error while typing
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }

    // Hide success message if user edits form again
    if (submitted) {
      setSubmitted(false);
    }
  };

  /* =========================
     SUBMIT
  ========================= */
  const submit = async (e) => {
    e.preventDefault();

    if (sending) return;

    const isValid = validate();

    if (!isValid) {
      setSubmitted(false);
      return;
    }

    setSending(true);

    await saveLead({
      ...formData,
      service: formData.service,
      source: "contact-form",
      submittedAt: new Date().toISOString(),
      id: (crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`),
    });

    setSending(false);
    setSubmitted(true);

    // Reset form
    setFormData({
      name: "",
      phone: "",
      email: "",
      service: "",
      message: "",
    });

    setErrors({});
  };

  /* =========================
     INPUT CLASS
  ========================= */
  const inputClass = (field) => `
    w-full
    rounded-md
    border
    bg-white
    px-4
    py-3
    text-sm
    outline-none
    transition
    ${
      errors[field]
        ? "border-red-400 focus:border-red-500"
        : "border-slate-200 focus:border-brand-500"
    }
  `;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#eef5e9] p-7">

      {/* Decorative Circle */}
      <div
        className="
          absolute
          -bottom-16
          -right-10
          h-40
          w-40
          rounded-full
          border-[18px]
          border-white/50
        "
      />

      {/* Heading */}
      <h3
        className="
          relative
          z-10
          text-sm
          font-extrabold
          uppercase
          tracking-wide
          text-brand-700
        "
      >
        Send us an enquiry
      </h3>


      <form
        onSubmit={submit}
        noValidate
        className="
          relative
          z-10
          mt-5
          grid
          gap-4
          sm:grid-cols-2
        "
      >

        {/* =========================
            NAME
        ========================= */}
        <div>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Your Name"
            maxLength={50}
            className={inputClass("name")}
            aria-invalid={!!errors.name}
          />

          {errors.name && (
            <div className="mt-1 flex items-center gap-1 text-[11px] text-red-600">
              <AlertCircle size={13} />
              {errors.name}
            </div>
          )}
        </div>


        {/* =========================
            PHONE
        ========================= */}
        <div>
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={(e) => {
              // Allow digits only
              const value = e.target.value.replace(/\D/g, "");

              setFormData((prev) => ({
                ...prev,
                phone: value,
              }));

              if (errors.phone) {
                setErrors((prev) => ({
                  ...prev,
                  phone: "",
                }));
              }

              if (submitted) {
                setSubmitted(false);
              }
            }}
            placeholder="Phone Number"
            maxLength={10}
            className={inputClass("phone")}
            aria-invalid={!!errors.phone}
          />

          {errors.phone && (
            <div className="mt-1 flex items-center gap-1 text-[11px] text-red-600">
              <AlertCircle size={13} />
              {errors.phone}
            </div>
          )}
        </div>


        {/* =========================
            EMAIL
        ========================= */}
        <div>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="Email Address"
            maxLength={100}
            className={inputClass("email")}
            aria-invalid={!!errors.email}
          />

          {errors.email && (
            <div className="mt-1 flex items-center gap-1 text-[11px] text-red-600">
              <AlertCircle size={13} />
              {errors.email}
            </div>
          )}
        </div>


        {/* =========================
            SERVICE
        ========================= */}
        <div>
          <select
            name="service"
            value={formData.service}
            onChange={handleChange}
            className={inputClass("service")}
            aria-invalid={!!errors.service}
          >
            <option value="" disabled>
              Select Service
            </option>

            <option value="Residential & Commercial">
              Residential & Commercial
            </option>

            <option value="Contracting">
              Contracting
            </option>

            <option value="Redevelopment">
              Redevelopment
            </option>

            <option value="Land Development">
              Land Development
            </option>
          </select>

          {errors.service && (
            <div className="mt-1 flex items-center gap-1 text-[11px] text-red-600">
              <AlertCircle size={13} />
              {errors.service}
            </div>
          )}
        </div>


        {/* =========================
            MESSAGE
        ========================= */}
        <div className="sm:col-span-2">
          <textarea
            name="message"
            value={formData.message}
            onChange={handleChange}
            placeholder="Message"
            rows="4"
            maxLength={500}
            className={inputClass("message")}
            aria-invalid={!!errors.message}
          />

          <div className="mt-1 flex items-center justify-between">

            {errors.message ? (
              <div className="flex items-center gap-1 text-[11px] text-red-600">
                <AlertCircle size={13} />
                {errors.message}
              </div>
            ) : (
              <span />
            )}

            <span className="text-[10px] text-slate-400">
              {formData.message.length}/500
            </span>

          </div>
        </div>


        {/* =========================
            SUBMIT BUTTON
        ========================= */}
        <div className="sm:col-span-2">

          <button
            type="submit"
            disabled={sending}
            className="
              inline-flex
              items-center
              gap-4
              rounded-md
              bg-brand-600
              px-5
              py-3
              text-[11px]
              font-extrabold
              text-white
              shadow-md
              transition-all
              duration-300
              hover:-translate-y-0.5
              hover:bg-brand-700
              hover:shadow-lg
            "
          >
            {sending ? "SUBMITTING..." : "SUBMIT ENQUIRY"}

            <span
              className="
                grid
                h-6
                w-6
                place-items-center
                rounded-full
                bg-white
                text-brand-600
              "
            >
              <ArrowRight size={13} />
            </span>
          </button>

        </div>


        {/* =========================
            SUCCESS MESSAGE
        ========================= */}
        {submitted && (
          <div
            className="
              sm:col-span-2
              flex
              items-center
              gap-2
              rounded-md
              bg-green-50
              px-3
              py-2
              text-xs
              font-semibold
              text-brand-700
            "
          >
            <CheckCircle2 size={16} />

            Enquiry submitted successfully.
          </div>
        )}

      </form>
    </div>
  );
}