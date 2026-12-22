import crypto from "node:crypto";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { Document } from "@langchain/core/documents";
import { PDFParse } from "pdf-parse";
import type { ChunkMetadata } from "../db/schema";
import { getEmbeddingModel } from "../llm";

export type chunkMetadata = ChunkMetadata;

export interface chunk {
  id: string;
  chunk: string;
  chunkIndex: number;
  documentId: string;
  metadata: chunkMetadata;
}

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1200,
  chunkOverlap: 150,
});

/** Same sizes, but splits at markdown headings first, so a section stays in one chunk when it fits. */
const markdownSplitter = RecursiveCharacterTextSplitter.fromLanguage("markdown", {
  chunkSize: 1200,
  chunkOverlap: 150,
});

/**
 * True when the buffer starts with the standard PDF header (`%PDF-`).
 * Prevents spoofed `Content-Type: application/pdf` uploads from reaching storage or ingestion.
 */
export function isPdfBuffer(buffer: Buffer | Uint8Array): boolean {
  return (
    buffer.length >= 5 &&
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 && // F
    buffer[4] === 0x2d    // -
  );
}

/**
 * Generates a deterministic 64-character SHA-256 hex digest of document content.
 */
export function computeContentHash(content: string | Buffer): string {
  const normalized =
    typeof content === "string"
      ? content.replace(/\r\n/g, "\n").trim()
      : content;
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

/**
 * Fetches text content from an HTTP(S) URL.
 */
export async function getTextFromUrl(sourceUrl: string): Promise<string> {
  const response = await fetch(sourceUrl);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch document from URL (${response.status} ${response.statusText}): ${sourceUrl}`
    );
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer).toString("utf-8");
}

export async function processPdf(documentUrl: string, documentId?: string) {
  const parser = new PDFParse({
    url: documentUrl,
  });

  try {
    const result = await parser.getText();
    const pages = result.pages;
    return pages.map(
      (page) =>
        new Document({
          pageContent: page.text,
          metadata: {
            page: page.num,
            sourceUrl: documentUrl,
            documentId,
          },
        })
    );
  } finally {
    await parser.destroy();
  }
}

/** A markdown file's text, split into chunks that all carry `metadata`. */
export function generateMarkdownChunks(text: string, metadata: ChunkMetadata) {
  return generateChunks([new Document({ pageContent: text, metadata })], markdownSplitter);
}

export async function generateChunks(
  documentText: Document[],
  textSplitter = splitter
): Promise<Document[]> {
  const chunks = await textSplitter.splitDocuments(documentText);
  const totalChunks = chunks.length;

  return chunks.map((chunkItem, chunkIndex) => {
    chunkItem.metadata = {
      ...chunkItem.metadata,
      chunkIndex,
      totalChunks,
    };
    return chunkItem;
  });
}

/** Embeds the chunks in batches. Each request's cost is saved to `llm_usage` for the org. */
export async function embedChunks(orgId: string, chunks: Document[]) {
  const embeddingModel = getEmbeddingModel(orgId, "embedDocs");
  const batchSize = 128;
  const embeddings = [];
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const batchEmbeddings = await embeddingModel.embedDocuments(
      batch.map((c) => c.pageContent)
    );
    embeddings.push(...batchEmbeddings);
  }
  return embeddings;
}
