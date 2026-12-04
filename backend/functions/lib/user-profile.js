export const roles = ["admin", "cast", "guest"];
export function profileOnLogin(uid, googleName, previous, committedAt, originalCreationTime) {
    const profile = {
        uid,
        displayName: googleName || previous?.displayName || previous?.name || "ゲスト",
        updatedAt: committedAt,
    };
    if (!previous)
        return { ...profile, role: "guest", createdAt: committedAt, gate: false };
    if (!previous.createdAt)
        profile.createdAt = originalCreationTime ?? committedAt;
    if (previous.role === "staff" || previous.role === "facility_manager") {
        profile.role = "cast";
        profile.facilityManager = previous.role === "facility_manager";
    }
    else if (!roles.includes(previous.role ?? "")) {
        profile.role = "guest";
    }
    return profile;
}
