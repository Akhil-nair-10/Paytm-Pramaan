import { useState } from "react";
import toast from "react-hot-toast";
import { Save } from "lucide-react";
import api from "../services/api";
import Shell from "../components/layout/Shell";
import { useAuth } from "../context/AuthContext";

const EDITABLE_FIELDS = [
  { key: "fullName", label: "Full name" },
  { key: "phone", label: "Phone" },
  { key: "city", label: "City" },
  { key: "occupation", label: "Occupation" },
];

const PLATFORM_OPTIONS = ["Rapido", "Swiggy", "Zomato", "Uber", "Other"];

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState(user || {});
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (event) => {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    setIsSaving(true);

    try {
      const response = await api.put("/users/profile", form);
      const updatedUser = response.data.data.user;

      setUser(updatedUser);
      localStorage.setItem("pramaan_user", JSON.stringify(updatedUser));
      toast.success("Profile updated");
    } catch {
      toast.error("Could not update profile");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Shell
      title="Profile & Settings"
      subtitle="Manage your personal details and primary gig earning platform"
    >
      <section className="panel profile-card">
        <div className="profile-card__banner">
          <div className="avatar avatar--lg" aria-hidden="true">
            {user?.fullName?.[0]?.toUpperCase() || "U"}
          </div>
          <div>
            <h2>{user?.fullName || "Worker profile"}</h2>
            <p className="panel__subtitle">{user?.email}</p>
          </div>
        </div>

        <form className="profile-form" onSubmit={handleSave}>
          <div className="profile-form__grid">
            {EDITABLE_FIELDS.map(({ key, label }) => (
              <label key={key} className="field">
                <span>{label}</span>
                <input
                  type="text"
                  value={form[key] || ""}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
                />
              </label>
            ))}

            <label className="field profile-form__full">
              <span>Primary earning platform</span>
              <select
                value={form.primaryPlatform || "Other"}
                onChange={(event) =>
                  setForm({ ...form, primaryPlatform: event.target.value })
                }
              >
                {PLATFORM_OPTIONS.map((platformOption) => (
                  <option key={platformOption} value={platformOption}>
                    {platformOption}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="profile-form__actions">
            <button type="submit" className="primary" disabled={isSaving}>
              <Save size={16} />
              <span>{isSaving ? "Saving…" : "Save changes"}</span>
            </button>
          </div>
        </form>
      </section>
    </Shell>
  );
}
