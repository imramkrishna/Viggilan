import {
  embedChunks,
  generateChunks,
  InvalidInputError,
  markDocumentIndexed,
  MAX_CHUNKS_PER_DOCUMENT,
  MAX_PDF_PAGES,
  processPdf,
  saveDocumentChunks,
} from "@viggilan/core";

export type IngestDocumentParams = {
  documentUrl: string;
  documentId: string;
  orgId: string;
};

export async function ingestDocument(params: IngestDocumentParams): Promise<{
  documentId: string;
  chunkCount: number;
}> {
  const { documentUrl, documentId, orgId } = params;

  try {
    // 1. Parse PDF and enforce page/chunk limits before spending embedding tokens
    const pages = await processPdf(documentUrl, documentId);
    if (pages.length === 0) {
      throw new InvalidInputError("PDF contains no readable pages.");
    }
    if (pages.length > MAX_PDF_PAGES) {
      throw new InvalidInputError(
        `PDF has ${pages.length} pages, which exceeds the ${MAX_PDF_PAGES}-page limit.`
      );
    }

    const chunks = await generateChunks(pages);
    if (chunks.length === 0) {
      throw new InvalidInputError("PDF contains no extractable text.");
    }
    if (chunks.length > MAX_CHUNKS_PER_DOCUMENT) {
      throw new InvalidInputError(
        `PDF produced ${chunks.length} chunks, which exceeds the ${MAX_CHUNKS_PER_DOCUMENT}-chunk limit.`
      );
    }

    const embeddings = await embedChunks(orgId, chunks);

    if (embeddings.length !== chunks.length) {
      throw new Error(
        `Embedding count mismatch for document ${documentId}: ` +
          `${embeddings.length} embeddings for ${chunks.length} chunks`,
      );
    }

    // 2. Save chunks and mark document as indexed
    await saveDocumentChunks({
      orgId,
      documentId,
      chunks: chunks.map((chunk, index) => ({
        content: chunk.pageContent,
        chunkIndex: index,
        metadata: chunk.metadata,
        embedding: embeddings[index]!,
      })),
    });

    await markDocumentIndexed(orgId, documentId, chunks.length);

    return {
      documentId,
      chunkCount: chunks.length,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log("Error in ingestDocument : ", message);
    throw error;
  }
}
