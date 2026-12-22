import type { Request, Response } from "express";
import {
  checkDocumentUploadAllowed,
  checkIfDocumentExists,
  computeContentHash,
  deleteDocument,
  deleteFileFromS3,
  getPublicUrl,
  isPdfBuffer,
  listDocuments,
  saveDocument,
  uploadFileToS3,
} from "@viggilan/core";
import { injestionQueue } from "@viggilan/worker/queue";
import { sendError } from "./sendError";

// POST /api/docs/upload — Upload PDF to S3, save document record, and ingest via documentUrl
export async function uploadDocController(req: Request, res: Response) {
  const bucket = process.env.S3_BUCKET_NAME;
  let uploadedStorageKey: string | null = null;

  try {
    const file = req.file;

    if (!file) {
      res
        .status(400)
        .json({ error: "No file uploaded. Use form field 'file'." });
      return;
    }

    if (file.size === 0 || file.buffer.length === 0) {
      res.status(400).json({ error: "Uploaded file is empty." });
      return;
    }

    if (file.mimetype !== "application/pdf") {
      res
        .status(400)
        .json({ error: "Only PDF files (application/pdf) are supported." });
      return;
    }

    if (!isPdfBuffer(file.buffer)) {
      res
        .status(400)
        .json({ error: "Uploaded file is not a valid PDF." });
      return;
    }

    if (!bucket) {
      res.status(500).json({ error: "S3_BUCKET_NAME is not configured." });
      return;
    }

    const { userId, orgId } = req.auth!;
    console.log(
      `Uploading document "${file.originalname}" (${file.size} bytes) for org ${orgId}`
    );
    const contentHash = computeContentHash(file.buffer);

    // 1. Check for duplicate document before enforcing limits or uploading to S3
    const existing = await checkIfDocumentExists(orgId, contentHash);
    if (existing.exists && existing.documentId) {
      console.log(
        `Skipping duplicate document "${file.originalname}" for org ${orgId} (existingId=${existing.documentId})`
      );
      res.status(200).json({
        skipped: true,
        documentId: existing.documentId,
        reason: "Document already exists",
      });
      return;
    }

    // 2. Enforce plan document cap before uploading to object storage
    await checkDocumentUploadAllowed(orgId);

    // 3. Upload PDF to S3 and get public documentUrl
    const storageKey = await uploadFileToS3({
      bucket,
      body: file.buffer,
      fileName: file.originalname,
      mimetype: file.mimetype,
    });
    uploadedStorageKey = storageKey;
    const documentUrl = getPublicUrl(storageKey);

    // 4. Save pending document record (re-checks limit under org lock)
    const documentId = await saveDocument({
      orgId,
      userId,
      name: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      storageKey,
      contentHash,
    });
    // Record now owns the storage object; don't delete it if enqueueing fails later unless we roll back.
    uploadedStorageKey = null;

    // 5. Enqueue background ingestion job in BullMQ worker
    const job = await injestionQueue.add("ingest-document", {
      documentUrl,
      documentId,
      orgId,
    });
    console.log(
      `Saved document ${documentId} to S3 (${storageKey}) and queued ingestion job ${job.id} for org ${orgId}`
    );

    res.status(202).json({
      skipped: false,
      documentId,
      jobId: job.id,
      status: "pending",
      storageKey,
      documentUrl,
    });
  } catch (error) {
    if (bucket && uploadedStorageKey) {
      await deleteFileFromS3({ bucket, key: uploadedStorageKey }).catch((cleanupErr) => {
        console.warn(
          `Failed to clean up orphaned S3 object ${uploadedStorageKey}:`,
          cleanupErr
        );
      });
    }
    console.error(`Error uploading document for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to upload and ingest document");
  }
}

// GET /api/docs — List all documents for the active organization
export async function listDocsController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const rows = await listDocuments(orgId);

    // Uploaded files link to their copy in storage; repo docs to their page on GitHub.
    const data = rows.map((doc) => ({
      ...doc,
      documentUrl: doc.storageKey ? getPublicUrl(doc.storageKey) : doc.sourceUrl,
    }));

    res.json({ documents: data });
  } catch (error) {
    console.error(`Error listing documents for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to fetch documents");
  }
}

// DELETE /api/docs/:id — Delete a document, its chunks, and its object in storage
export async function deleteDocController(req: Request, res: Response) {
  try {
    const { orgId } = req.auth!;
    const documentId = String(req.params.id ?? "");

    console.log(`Deleting document ${documentId} for org ${orgId}`);
    const deleted = await deleteDocument(orgId, documentId);
    if (!deleted) {
      console.warn(`Document ${documentId} not found for org ${orgId}`);
      res.status(404).json({ error: "Document not found." });
      return;
    }

    const bucket = process.env.S3_BUCKET_NAME;
    if (deleted.storageKey && bucket) {
      await deleteFileFromS3({ bucket, key: deleted.storageKey }).catch((s3Err) => {
        console.warn(
          `Deleted document ${documentId} from DB, but failed to delete S3 object ${deleted.storageKey}:`,
          s3Err
        );
      });
    }

    console.log(`Deleted document ${documentId} for org ${orgId}`);
    res.json({ deleted });
  } catch (error) {
    console.error(`Error deleting document ${req.params.id} for org ${req.auth?.orgId}:`, error);
    sendError(res, error, "Failed to delete document");
  }
}
