// 運営を停止して実行。既定は件数確認のみ。移行元は残し、再実行でも新しい値を上書きしない。
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldPath } from "firebase-admin/firestore";
const projectId = process.env.GCLOUD_PROJECT;
if (!projectId)
    throw Error("GCLOUD_PROJECT を指定してください。");
initializeApp({ projectId });
const db = getFirestore(), apply = process.argv.includes("--apply");
for (const name of ["menus", "firstComeSlots", "lotterySlots", "mobileOrderTimeSlots", "queueCounters", "queuePositions", "firstComeTickets", "lotteryTickets"]) {
    let cursor = "", found = 0, created = 0;
    for (;;) {
        const query = db.collection(name).orderBy(FieldPath.documentId()).limit(200);
        const page = await (cursor ? query.startAfter(cursor) : query).get();
        if (page.empty)
            break;
        for (const row of page.docs) {
            const facilityId = name === "queueCounters" ? row.id : row.get("facilityId");
            if (typeof facilityId !== "string" || !facilityId)
                throw Error(row.ref.path + " に施設IDがありません。");
            const target = db.collection("facilities").doc(facilityId).collection(name).doc(row.id);
            found++;
            if (apply) {
                const copied = await db.runTransaction(async (tx) => {
                    const [source, dest, parent] = await tx.getAll(row.ref, target, target.parent.parent);
                    if (!parent.exists)
                        throw Error("施設が見つかりません " + facilityId);
                    if (dest.exists || !source.exists)
                        return false;
                    tx.create(target, source.data());
                    return true;
                });
                if (copied)
                    created++;
            }
            cursor = row.id;
        }
    }
    console.log(name, { found, created });
}
