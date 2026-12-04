interface Profile<T> { uid: string; name: string; displayName: string; role: string; createdAt: T; updatedAt: T; gate: boolean; facilityManager: boolean }
export const roles = ["admin", "cast", "guest"];

export function profileOnLogin<T>(uid: string, googleName: string | null, previous: Partial<Profile<T>> | null, committedAt: T, originalCreationTime?: T) {
  const profile: Partial<Profile<T>> = {
    uid,
    displayName: googleName || previous?.displayName || previous?.name || "ゲスト",
    updatedAt: committedAt,
  };
  if (!previous) return { ...profile, role: "guest", createdAt: committedAt, gate: false };
  if (!previous.createdAt) profile.createdAt = originalCreationTime ?? committedAt;
  if (previous.role === "staff" || previous.role === "facility_manager") {
    profile.role = "cast";
    profile.facilityManager = previous.role === "facility_manager";
  } else if (!roles.includes(previous.role ?? "")) {
    profile.role = "guest";
  }
  return profile;
}
