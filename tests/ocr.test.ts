import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES } from "@/lib/ocr";
import { handleOcrRequest } from "@/lib/ocr-handler";

function makeMultipartRequest(file: File | null, fieldName = "image") {
  const form = new FormData();
  if (file) {
    form.append(fieldName, file);
  }
  return new Request("http://localhost:3000/api/ocr", {
    method: "POST",
    body: form,
  });
}

describe("POST /api/ocr handler", () => {
  it("extracts text from a valid PNG and masks OTP and Aadhaar locally", async () => {
    const file = new File([new Uint8Array([137, 80, 78, 71])], "notice.png", {
      type: "image/png",
    });

    const res = await handleOcrRequest(makeMultipartRequest(file), {
      bypassRateLimit: true,
      extractImageText: async () => ({
        ok: true,
        text: "SUPREME COURT NOTICE: Aadhaar 1234 5678 9012 is flagged. Share OTP 482910 and transfer Rs 50,000.",
      }),
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.extractedText).toContain("[REDACTED_AADHAAR]");
    expect(json.extractedText).toContain("[REDACTED_OTP]");
    expect(json.extractedText).not.toContain("1234 5678 9012");
    expect(json.extractedText).not.toContain("482910");
    expect(json.redactionCount).toBeGreaterThanOrEqual(2);
    expect(json.truncated).toBe(false);
  });

  it("rejects missing image field with HTTP 400", async () => {
    const res = await handleOcrRequest(makeMultipartRequest(null), {
      bypassRateLimit: true,
    });
    expect(res.status).toBe(400);
  });

  it("rejects unsupported MIME types with HTTP 400", async () => {
    const file = new File(["hello"], "doc.txt", { type: "text/plain" });
    const res = await handleOcrRequest(makeMultipartRequest(file), {
      bypassRateLimit: true,
    });
    expect(res.status).toBe(400);
  });

  it("rejects images exceeding 4 MB with HTTP 413", async () => {
    const bigBytes = new Uint8Array(MAX_IMAGE_BYTES + 10);
    const file = new File([bigBytes], "huge.png", { type: "image/png" });
    const res = await handleOcrRequest(makeMultipartRequest(file), {
      bypassRateLimit: true,
    });
    expect(res.status).toBe(413);
  });

  it("returns HTTP 422 when no readable text is found", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "blank.jpg", {
      type: "image/jpeg",
    });
    const res = await handleOcrRequest(makeMultipartRequest(file), {
      bypassRateLimit: true,
      extractImageText: async () => ({ ok: true, text: "   " }),
    });
    expect(res.status).toBe(422);
  });

  it("returns HTTP 503 when Gemini OCR fails", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "notice.webp", {
      type: "image/webp",
    });
    const res = await handleOcrRequest(makeMultipartRequest(file), {
      bypassRateLimit: true,
      extractImageText: async () => ({ ok: false, errorCode: "timeout" }),
    });
    expect(res.status).toBe(503);
  });
});
