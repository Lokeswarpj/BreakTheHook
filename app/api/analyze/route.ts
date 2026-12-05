import { handleAnalyzeRequest } from "@/lib/analyze-handler";

export async function POST(request: Request): Promise<Response> {
  return handleAnalyzeRequest(request);
}
