import { handleOcrRequest } from "@/lib/ocr-handler";

export async function POST(request: Request): Promise<Response> {
  return handleOcrRequest(request);
}
