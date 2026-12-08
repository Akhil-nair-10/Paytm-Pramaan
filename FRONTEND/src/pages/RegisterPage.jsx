import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import Brand from "../components/common/Brand";
import { useAuth } from "../context/AuthContext";

const INITIAL_FORM = {
  fullName: "",
  email: "",
  password: "",
  phone: "",
  city: "",
  occupation: "Gig worker",
  primaryPlatform: "Rapido",
};

const PLATFORM_OPTIONS = ["Rapido", "Swiggy", "Zomato", "Uber", "Other"];

const TEXT_FIELDS = [
  { name: "fullName", label: "Full name", type: "text", required: true, placeholder: "e.g. Rahul Sharma" },
  { name: "email", label: "Email address", type: "email", required: true, placeholder: "name@example.com" },
  { name: "password", label: "Password (min. 8 characters)", type: "password", required: true, placeholder: "Create a strong password" },
  { name: "phone", label: "Phone (optional)", type: "text", required: false, placeholder: "10-digit mobile number" },
  { name: "city", label: "City", type: "text", required: true, placeholder: "e.g. Bengaluru" },
];

export default function RegisterPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setSubmitting(true);

    try {
      await register(form);
      navigate("/dashboard");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not create account");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth__card auth__card--wide">
        <div className="auth__brand">
          <Link to="/" className="auth__brand-link">
            <Brand showTagline />
          </Link>
        </div>

        <form className="auth__form" onSubmit={handleSubmit}>
          <p className="auth__eyebrow">CREATE YOUR FINANCIAL PROFILE</p>
          <h1>Get started</h1>
          <p className="auth__intro">
            Set up your private Pramaan workspace to organize earnings and
            payout documents.
          </p>

          <div className="form-grid">
            {TEXT_FIELDS.map(({ name, label, type, required, placeholder }) => (
              <label key={name} className="field">
                <span>{label}</span>
                <input
                  type={type}
                  required={required}
                  placeholder={placeholder}
                  value={form[name]}
                  onChange={(event) => updateField(name, event.target.value)}
                />
              </label>
            ))}

            <label className="field">
              <span>Occupation</span>
              <input
                type="text"
                required
                value={form.occupation}
                onChange={(event) =>
                  updateField("occupation", event.target.value)
                }
              />
            </label>

            <label className="field form-grid__full">
              <span>Primary earning platform</span>
              <select
                value={form.primaryPlatform}
                onChange={(event) =>
                  updateField("primaryPlatform", event.target.value)
                }
              >
                {PLATFORM_OPTIONS.map((platform) => (
                  <option key={platform} value={platform}>
                    {platform}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button type="submit" className="primary primary--full" disabled={submitting}>
            {submitting ? "Creating account…" : "Create account"}
          </button>

          <p className="auth__footer">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
