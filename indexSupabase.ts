import 'dotenv/config';
import { createClient } from "@supabase/supabase-js";
import { SupabaseVectorStore } from "@langchain/community/vectorstores/supabase";
import { OpenAIEmbeddings } from "@langchain/openai";

// Replace with your keys
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;


const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const embeddings : any = 124;
/**
 * Store chunks in Supabase vector DB
 */
export async function storeChunksInSupabase(chunks: string[]) {
  const vectorStore = await SupabaseVectorStore.fromTexts(
    chunks,                  // Array of text chunks
    chunks.map(() => ({})),   // Optional metadata
    embeddings,
    {
      client: supabase,
      tableName: "documents",
      queryName: "match_documents",
    }
  );

  console.log(`✅ Stored ${chunks.length} chunks in Supabase`);
}

// Example usage
import { splitTranscript } from "./splitTranscript";

(async () => {
  const chunks = await splitTranscript("transcript.txt");
  // await storeChunksInSupabase(chunks);
})();
