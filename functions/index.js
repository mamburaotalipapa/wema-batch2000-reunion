const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();

function requireAdmin(request) {
  if (!request.auth || request.auth.token.admin !== true) {
    throw new HttpsError("permission-denied", "Admin access required.");
  }
}
exports.reviewContribution = onCall(async (request) => {
  requireAdmin(request);
  const { contributionId, decision } = request.data || {};
  if (typeof contributionId !== "string" || !["approve","reject"].includes(decision)) {
    throw new HttpsError("invalid-argument", "Invalid contribution review request.");
  }
  const ref = db.collection("contributions").doc(contributionId);
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Contribution not found.");
    if (snap.data().status !== "pending") throw new HttpsError("failed-precondition", "This submission has already been reviewed.");
    tx.update(ref, {
      status: decision === "approve" ? "approved" : "rejected",
      reviewedAt: FieldValue.serverTimestamp(),
      reviewedBy: request.auth.uid,
      ...(decision === "approve" ? { approvedAt: FieldValue.serverTimestamp() } : {})
    });
  });
  return { success: true };
});

exports.updatePublicSettings = onCall(async request => {
  requireAdmin(request);
  const target = Number(request.data?.target);
  const paymentInstructions = String(request.data?.paymentInstructions || "").trim();
  if (!Number.isFinite(target) || target <= 0 || target > 1000000000 || paymentInstructions.length > 1000) {
    throw new HttpsError("invalid-argument", "Please enter a valid target and payment instructions.");
  }
  await db.doc("settings/public").set({ target, paymentInstructions, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return { success: true };
});

exports.publishAnnouncement = onCall(async request => {
  requireAdmin(request);
  const title = String(request.data?.title || "").trim();
  const body = String(request.data?.body || "").trim();
  if (!title || title.length > 120 || !body || body.length > 1000) {
    throw new HttpsError("invalid-argument", "Announcement title or message is invalid.");
  }
  await db.collection("announcements").add({
    title, body, published: true, createdAt: FieldValue.serverTimestamp(), createdBy: request.auth.uid
  });
  return { success: true };
});
