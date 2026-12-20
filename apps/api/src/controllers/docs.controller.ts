import type { Request, Response } from "express";
import {
  checkIfDocumentExists,
  computeContentHash,
  deleteDocument,
  getPublicUrl,
  listDocuments,
  saveDocument,
  uploadFileToS3,
} from "@viggilan/core";
import { injestionQueue } from "@viggilan/worker/queue";

// POST /api/docs/upload — Upload PDF to S3, save document record, and ingest via documentUrl
export async function uploadDocController(req: Request, res: Response) {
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

    const bucket = process.env.S3_BUCKET_NAME;
    if (!bucket) {
      res.status(500).json({ error: "S3_BUCKET_NAME is not configured." });
      return;
    }

    const { userId, orgId } = req.auth!;
    console.log(
      `Uploading document "${file.originalname}" (${file.size} bytes) for org ${orgId}`
    );
    const contentHash = computeContentHash(file.buffer);

    // 1. Check for duplicate document before uploading to S3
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

    // 2. Upload PDF to S3 and get public documentUrl
    const storageKey = await uploadFileToS3({
      bucket,
      body: file.buffer,
      fileName: file.originalname,
      mimetype: file.mimetype,
    });
    const documentUrl = getPublicUrl(storageKey);

    // 3. Save pending document record
    const documentId = await saveDocument({
      orgId,
      userId,
      name: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      storageKey,
      contentHash,
    });

    // 4. Enqueue background ingestion job in BullMQ worker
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
    console.error(`Error uploading document for org ${req.auth?.orgId}:`, error);
    const message =
      error instanceof Error
        ? error.message
        : "Failed to upload and ingest document";
    res.status(500).json({ error: message });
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
    const message =
      error instanceof Error ? error.message : "Failed to fetch documents";
    res.status(500).json({ error: message });
  }
}

// DELETE /api/docs/:id — Delete a document and its chunks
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

    console.log(`Deleted document ${documentId} for org ${orgId}`);
    res.json({ deleted });
  } catch (error) {
    console.error(`Error deleting document ${req.params.id} for org ${req.auth?.orgId}:`, error);
    const message =
      error instanceof Error ? error.message : "Failed to delete document";
    res.status(500).json({ error: message });
  }
}
