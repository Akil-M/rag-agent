"""Quick test: load the model and test generation with fixed params."""
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer
import torch, os

model_path = os.path.join(os.path.dirname(__file__), "model", "llm_model")
print("Loading model...")
tokenizer = AutoTokenizer.from_pretrained(model_path)
model = AutoModelForSeq2SeqLM.from_pretrained(model_path)
print("Model loaded!\n")

KNOWLEDGE_CONTEXT = (
    "Retrieval-Augmented Generation (RAG) is an AI architecture that combines a retrieval "
    "system with a generative language model. In a RAG pipeline, a user query is first "
    "embedded into a vector using a sentence encoder such as all-MiniLM-L6-v2. Then, "
    "similar document chunks are retrieved from a vector database such as ChromaDB or FAISS "
    "using approximate nearest neighbour search. The retrieved chunks are re-ranked by a "
    "cross-encoder for relevance and passed as context to the language model such as "
    "flan-t5-large, which then generates a grounded, factual answer. RAG reduces "
    "hallucinations compared to pure generative models because the answer is anchored to "
    "retrieved evidence. The key steps in the RAG pipeline are: embedding, retrieval, "
    "re-ranking, generation, and evaluation. Self-improving RAG adds an additional "
    "reflection loop where the model critiques its own initial answer and produces a "
    "refined response. This system, RAG-Agent v1, supports multiple domains including "
    "legal contract analysis, email summarization with task extraction, and general "
    "knowledge retrieval. It uses flan-t5-large for generation and all-MiniLM-L6-v2 "
    "for embeddings."
)

test_queries = [
    "What are the details of the RAG architecture?",
    "What is Retrieval-Augmented Generation?",
    "Hi, who are you?",
]

for q in test_queries:
    prompt_text = (
        f"Answer the following question using the context provided.\n\n"
        f"Context: {KNOWLEDGE_CONTEXT}\n\n"
        f"Question: {q}\n\n"
        f"Answer:"
    )
    with torch.no_grad():
        inputs = tokenizer(prompt_text, return_tensors="pt", truncation=True, max_length=512)
        outputs = model.generate(
            **inputs,
            max_new_tokens=200,
            min_new_tokens=40,
            num_beams=4,
            length_penalty=1.5,
            no_repeat_ngram_size=3,
            repetition_penalty=2.5,
            early_stopping=False
        )
        result = tokenizer.decode(outputs[0], skip_special_tokens=True)
    
    print(f"Q: {q}")
    print(f"A: {result}")
    print(f"   (length: {len(result)} chars)")
    print("-" * 60)
