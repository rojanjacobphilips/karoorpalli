import { LIVING_COUNTRIES } from "@/lib/directory/countries";
import { toDateOnly } from "@/lib/directory/dates";
import { BLOOD_GROUPS } from "@/lib/directory/types";

type Props = {
  prefix?: string;
  defaults?: Partial<Record<string, string | number | Date | null | undefined>>;
  includeRelationship?: boolean;
  includeNotes?: boolean;
  headMode?: boolean;
};

function val(defaults: Props["defaults"], key: string) {
  const v = defaults?.[key];
  return v == null ? "" : String(v);
}

export function MemberFields({
  defaults = {},
  includeRelationship = false,
  includeNotes = false,
  headMode = false,
}: Props) {
  const nameLabel = headMode ? "Family head name" : "Name";
  const nameKey = headMode ? "family_head_name" : "name";

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-muted">{nameLabel}</span>
        <input
          name={nameKey}
          required
          defaultValue={val(defaults, nameKey) || val(defaults, "name")}
          className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
        />
      </label>
      {includeRelationship ? (
        <label className="block text-sm">
          <span className="mb-1 block text-muted">Relationship</span>
          <input
            name="relationship"
            defaultValue={val(defaults, "relationship")}
            placeholder="Spouse, Child, Parent…"
            className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
          />
        </label>
      ) : null}
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Church code</span>
        <input
          name="church_code"
          required={headMode}
          defaultValue={val(defaults, "church_code")}
          className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Prayer group</span>
        <input
          name="prayer_group"
          defaultValue={val(defaults, "prayer_group")}
          className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
        />
      </label>
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-muted">Permanent address</span>
        <textarea
          name="permanent_address"
          rows={2}
          defaultValue={val(defaults, "permanent_address")}
          className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
        />
      </label>
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-muted">Current address</span>
        <textarea
          name="current_address"
          rows={2}
          defaultValue={val(defaults, "current_address")}
          className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Location</span>
        <input
          name="location"
          defaultValue={val(defaults, "location")}
          placeholder="City / place"
          className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Living country</span>
        <select
          name="country"
          defaultValue={val(defaults, "country")}
          className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
        >
          <option value="">Select country…</option>
          {LIVING_COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Mobile</span>
        <input name="mobile" defaultValue={val(defaults, "mobile")} className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Alt. mobile</span>
        <input name="alt_mobile" defaultValue={val(defaults, "alt_mobile")} className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Home phone</span>
        <input name="home_phone" defaultValue={val(defaults, "home_phone")} className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Email</span>
        <input type="email" name="email" defaultValue={val(defaults, "email")} className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Profession</span>
        <input name="profession" defaultValue={val(defaults, "profession")} className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Blood group</span>
        <select name="blood_group" defaultValue={val(defaults, "blood_group")} className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2">
          <option value="">—</option>
          {BLOOD_GROUPS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Membership status</span>
        <select
          name="membership_status"
          defaultValue={val(defaults, "membership_status") || "active"}
          className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="pending">Pending</option>
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-muted">Membership started from</span>
        <input
          type="date"
          name="membership_started_on"
          defaultValue={toDateOnly(defaults.membership_started_on) || ""}
          className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2"
        />
      </label>
      {includeNotes ? (
        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block text-muted">Notes</span>
          <textarea name="notes" rows={2} defaultValue={val(defaults, "notes")} className="w-full rounded-xl border border-maroon/20 bg-white px-3 py-2" />
        </label>
      ) : null}
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          name="deactivate"
          defaultChecked={Number(defaults.is_active ?? 1) === 0}
        />
        Deactivate
      </label>
    </div>
  );
}
