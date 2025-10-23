import fs from "fs";
import path from "path";
import 'dotenv/config';
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { HuggingFaceTransformersEmbeddings } from "@langchain/community/embeddings/huggingface_transformers";
import { createClient } from "@supabase/supabase-js";
import { SupabaseVectorStore } from "@langchain/community/vectorstores/supabase";

// Replace with your keys
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const token = process.env.OPEN_ROUTER_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);


export async function splitTranscript(
  transcriptPath: string,
  chunkSize = 200,
  chunkOverlap = 20
): Promise<{ text: string; metadata: any }[]> {
  // 1. Read the transcript file
  const Text = fs.readFileSync(path.resolve(transcriptPath), { encoding: "utf-8" });

  // 2. Initialize the splitter
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize,
    chunkOverlap,
  });

  // 2.a Cleaning the full text
  const fullText = Text
    .replace(/\r\n/g, '\n')        // Convert Windows line endings to Unix
    .replace(/\n{2,}/g, '\n')      // Collapse multiple line breaks
    .replace(/\n/g, ' ')           // Replace all line breaks with space
    .replace(/\s+/g, ' ')          // Normalize multiple spaces
    .replace(/\[.*?\]/g, '')       // Removes [Music], [Applause], etc.
    .replace(/\b(Music|Applause|Laughter)\b/g, '')
    .replace(/\r\n|\n/g, ' ')      // Remove line breaks
    .trim();

  // 3. Split the transcript into documents
  const docs = await splitter.createDocuments([fullText]);

  // 4. Extract the page content from each chunk
  const chunksWithMetadata = docs.map((doc, idx) => ({
    text: doc.pageContent,
    metadata: {
      chunk_index: idx,  // <-- CHANGED: simple metadata
    },
  }));

  console.log(`✅ Transcript split into ${chunksWithMetadata.length} chunks.`);
  return chunksWithMetadata;
}

export async function createEmbeddings(chunks: string[]) {
  const model = new HuggingFaceTransformersEmbeddings({
    model: "Xenova/all-MiniLM-L6-v2", // 384-dim embeddings
  });
  return await model.embedDocuments(chunks);
}

// ----------------------------------------------------
// STEP 3: Store Embeddings in Supabase Vector DB
// ----------------------------------------------------
export async function storeEmbeddingsInSupabase(chunks: { text: string; metadata: any }[]) {
  // Initialize embedding model
  const embeddings = new HuggingFaceTransformersEmbeddings({
    model: "Xenova/all-MiniLM-L6-v2",
  });

  // Create Supabase vector store
  const vectorStore = await SupabaseVectorStore.fromTexts(
    chunks.map(c => c.text),
    chunks.map(c => c.metadata), // <-- CHANGED: pass metadata objects
    embeddings,
    {
      client: supabase,
      tableName: "documents",
      queryName: "match_documents",
    }
  );

  console.log(`✅ Stored ${chunks.length} chunks in Supabase vector DB.`);
  return vectorStore;
}

// retirieve and send the context + query to the llm
export async function getResponse(context: string, question: string) {
  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "mistralai/mistral-small-3.2-24b-instruct:free",
        messages: [
          {
            role: "system",
            content: `You are an AI that answers based on the provided context. 
                      Follow these rules:
                      - Answer concisely (max 150 words)
                      - Stick to the context provided
                      - Only answer relevant CS/interview questions
                      - For missing info, mention general trends`,
          },
          {
            role: "system",
            content: `CONTEXT:
${context ? context : "Context is not available"}`,
          },
          {
            role: "user",
            content: question,
          },
        ],
      }),
    });

  const data = await response.json();
  return data.choices[0].message?.content;
}

 

// Example usage:
(async () => {
  const chunks = await splitTranscript("transcript.txt");
  // console.log(chunks.slice(0, 2)); // print first 2 chunks for preview
  // const embeddings = await createEmbeddings(chunks);
  const vectorStore = await storeEmbeddingsInSupabase(chunks);

  const query = "What is inngest?";
  const result = await vectorStore.similaritySearch(query, 3);
  console.log(result);
  const context = result.map(doc => doc.pageContent).join("\n\n");
  const answer = await getResponse(context, query);
  console.log("AI Answer:", answer);
})();

/**
create table documents (
  id bigserial primary key,
  content text,
  embedding vector(384)  -- 384 for MiniLM model (check dimension)
);
*/