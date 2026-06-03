from flask import Flask, request, jsonify
from flask_cors import CORS
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer
import torch
import os
import gc
import imaplib
import email
from email.header import decode_header
import PyPDF2
from docx import Document
import io

app = Flask(__name__)
# Enable CORS so the vanilla JS frontend running on a different port can call this API
CORS(app)

@app.route('/')
def home():
    return jsonify({
        "status": "RAG API is running on port 5000",
        "message": "Please navigate your browser to http://localhost:8000 to view the User Interface."
    })

@app.route('/favicon.ico')
def favicon():
    return "", 204

print("Loading local HuggingFace model...")
model_path = os.path.join(os.path.dirname(__file__), "model", "llm_model")
try:
    if not os.path.exists(model_path):
        print("Model not found locally. Downloading 'google/flan-t5-large' from HuggingFace...")
        model_name = "google/flan-t5-large"
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model = AutoModelForSeq2SeqLM.from_pretrained(model_name)
        os.makedirs(model_path, exist_ok=True)
        tokenizer.save_pretrained(model_path)
        model.save_pretrained(model_path)
        print("Model downloaded and saved successfully!")
    else:
        tokenizer = AutoTokenizer.from_pretrained(model_path)
        model = AutoModelForSeq2SeqLM.from_pretrained(model_path)
        print("Model loaded successfully!")
except Exception as e:
    print(f"Error loading/downloading model: {str(e)}")
    tokenizer = None
    model = None

def get_emails_and_tasks(email_user, email_pass, imap_server='imap.gmail.com'):
    fetched_emails = []
    tasks_found = []
    
    try:
        if str(email_user).lower() == "demo":
            # Provide some realistic mock emails so the user can test the LLM extraction without credentials
            fetched_emails = [
                {
                    "subject": "Action Required: Grande Communications Service Agreement",
                    "from": "manager@company.com",
                    "body": "Hi there, please review the attached Grande Communications Service Agreement and let me know if the liability cap is standard. Also, make sure to obtain the non-disturbance document from them by Friday."
                },
                {
                    "subject": "Update on AESLC dataset processing",
                    "from": "data-team@company.com",
                    "body": "The AESLC dataset has been fully embedded into ChromaDB. Can you double check the vector index sizes and send me a quick report?"
                }
            ]
        else:
            # Connect to server
            email_user_str = str(email_user)
            email_pass_str = str(email_pass)
            mail = imaplib.IMAP4_SSL(str(imap_server))
            mail.login(email_user_str, email_pass_str)
            mail.select("inbox")
            
            # Search for recent emails (last 5)
            status, messages = mail.search(None, "ALL")
            email_ids = messages[0].split()
            latest_email_ids = email_ids[-5:] # Get last 5
            
            for e_id in reversed(latest_email_ids):
                status, msg_data = mail.fetch(e_id, "(RFC822)")
                for response_part in msg_data:
                    if isinstance(response_part, tuple):
                        msg = email.message_from_bytes(response_part[1])
                        subject, encoding = decode_header(msg["Subject"])[0]
                        if isinstance(subject, bytes):
                            subject = subject.decode(encoding if encoding else "utf-8")
                        
                        body = ""
                        if msg.is_multipart():
                            for part in msg.walk():
                                if part.get_content_type() == "text/plain":
                                    try:
                                        payload = part.get_payload(decode=True)
                                        if type(payload) is bytes:
                                            body = payload.decode()
                                    except:
                                        pass
                        else:
                            try:
                                payload = msg.get_payload(decode=True)
                                if type(payload) is bytes:
                                    body = payload.decode()
                            except:
                                pass
                                
                        body_str = str(body)
                        trunc_len = 500 if len(body_str) > 500 else len(body_str)
                        trunc_body = body_str[:trunc_len]
                        if len(body_str) > 500:
                            trunc_body += "..."
                                
                        fetched_emails.append({
                            "subject": str(subject),
                            "from": str(msg.get("From")),
                            "body": trunc_body
                        })
            try:
                mail.logout()
            except:
                pass
                    
        # Now pass the formatted emails to our local LLM to extract tasks!
        if model and tokenizer and fetched_emails:
            # Type safe way to get top 3
            em_list = list(fetched_emails)
            top_emails = []
            for i in range(min(3, len(em_list))):
                top_emails.append(em_list[i])
                
            for em in top_emails:
                prompt = f"Extract concise action items or tasks from this email.\nSubject: {em['subject']}\nBody:{em['body']}\n\nTasks:"
                with torch.no_grad():
                    inputs = tokenizer(prompt, return_tensors="pt")
                    outputs = model.generate(
                        **inputs, 
                        max_length=50,
                        num_beams=3,
                        early_stopping=True
                    )
                    task_text = tokenizer.decode(outputs[0], skip_special_tokens=True)
                    if task_text and "None" not in task_text:
                        tasks_found.append(f"[{em['from']}] {task_text}")
        
        return fetched_emails, tasks_found, None
        
    except Exception as e:
        return [], [], f"Failed to connect or read emails: {str(e)}"

# ----------------- INFERENCE ENDPOINT -----------------
@app.route('/api/predict', methods=['POST'])
def predict():
    # Handle multipart/form-data (when a file is uploaded)
    if request.mimetype.startswith('multipart/form-data'):
        query = request.form.get('query', '')
        uploaded_file = request.files.get('file')
        file_content = ""
        if uploaded_file and uploaded_file.filename:
            filename_lower = uploaded_file.filename.lower()
            try:
                file_bytes = uploaded_file.read()
                
                if filename_lower.endswith('.pdf'):
                    pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
                    for page in pdf_reader.pages:
                        text = page.extract_text()
                        if text:
                            file_content += text + "\n"
                elif filename_lower.endswith('.docx'):
                    doc = Document(io.BytesIO(file_bytes))
                    for para in doc.paragraphs:
                        file_content += para.text + "\n"
                else:
                    # Fallback to normal text decoding
                    file_content = file_bytes.decode('utf-8')
            except Exception as e:
                file_content = f"[Failed to extract text from {uploaded_file.filename}: {str(e)}]"
            
            content_preview = str(file_content)
            trunc_len = 500 if len(content_preview) > 500 else len(content_preview)
            truncated_preview = content_preview[:trunc_len]
            query = f"Context from uploaded file '{uploaded_file.filename}':\n{truncated_preview}...\n\nUser Question: {query}"
    else:
        # Fallback for standard JSON requests
        data = request.json or {}
        query = data.get('query', '')

    if not query:
        return jsonify({"error": "No query provided"}), 400

    query_lower = query.lower()
    insight_type = "general"
    
    if 'legal' in query_lower or 'contract' in query_lower or 'risk' in query_lower:
        insight_type = "legal"
    elif 'email' in query_lower or 'summarize' in query_lower or 'aeslc' in query_lower:
        insight_type = "email"

    # If it's an email query, fetch emails using our new extracted function
    if insight_type == "email":
        email_user = request.form.get('email', 'demo') if request.mimetype.startswith('multipart/form-data') else request.json.get('email', 'demo')
        email_pass = request.form.get('password', 'demo') if request.mimetype.startswith('multipart/form-data') else request.json.get('password', 'demo')
        
        fetched_emails, tasks_found, error = get_emails_and_tasks(email_user, email_pass)
        
        if error:
            response_text = f"**Email Agent Error:** {error}"
            tasks_found = []
        else:
            response_text = "**I have scanned your recent inbox based on your query.**\n\n"
            for em in fetched_emails:
                response_text += f"*   **From:** {em['from']}\n*   **Subject:** {em['subject']}\n*   **Body Snippet:** {em['body'][:100]}...\n\n"
        
        return jsonify({
            "response": response_text,
            "insight_type": "email",
            "tasks": tasks_found,
            "emails": fetched_emails
        })

    # -----------------------------------------------------------------
    # Use the flan-t5-large model to generate a real response.
    # Flan-T5 is instruction-tuned, so we give it a clear instruction
    # along with relevant context so it can produce a meaningful answer.
    # -----------------------------------------------------------------

    # Knowledge context that the model can draw from for RAG-related questions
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

    generated_text = ""
    if model and tokenizer:
        try:
            # Build an instruction-style prompt for flan-t5
            prompt_text = (
                f"Answer the following question using the context provided.\n\n"
                f"Context: {KNOWLEDGE_CONTEXT}\n\n"
                f"Question: {query}\n\n"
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
                generated_text = tokenizer.decode(outputs[0], skip_special_tokens=True)

        except Exception as e:
            generated_text = f"Inference Error: {str(e)}"
    else:
        generated_text = "Model failed to load on startup. See server logs."

    response_text = generated_text

    return jsonify({
        "response": response_text,
        "insight_type": insight_type
    })

# ----------------- EMAIL AGENT ENDPOINT -----------------
@app.route('/api/emails', methods=['POST'])
def fetch_emails():
    data = request.json or {}
    email_user = data.get('email')
    email_pass = data.get('password')
    imap_server = data.get('server', 'imap.gmail.com')
    
    if not email_user or not email_pass:
        return jsonify({"error": "Email credentials required"}), 400
        
    fetched_emails, tasks_found, error = get_emails_and_tasks(email_user, email_pass, imap_server)
    
    if error:
         return jsonify({"error": error}), 500
         
    return jsonify({
        "emails": fetched_emails,
        "tasks": tasks_found
    })

# ----------------- DRAFT REPLY ENDPOINT -----------------
@app.route('/api/draft_reply', methods=['POST'])
def draft_reply():
    data = request.json or {}
    tasks = data.get('tasks', [])
    
    if not tasks:
        return jsonify({"error": "No tasks provided to draft replies for"}), 400

    drafts = []
    if model and tokenizer:
        try:
            for task in tasks:
                # Prompt the model to write a professional email reply acknowledging the task
                prompt = f"Write a short, professional email reply acknowledging this task:\nTask: {task}\n\nEmail Reply:"
                with torch.no_grad():
                    inputs = tokenizer(prompt, return_tensors="pt")
                    outputs = model.generate(
                        **inputs, 
                        max_length=100,
                        num_beams=4,
                        early_stopping=True
                    )
                    draft_text = tokenizer.decode(outputs[0], skip_special_tokens=True)
                    drafts.append({"task": task, "draft": draft_text})
        except Exception as e:
            return jsonify({"error": f"Failed to generate drafts: {str(e)}"}), 500
    else:
        return jsonify({"error": "Model not loaded"}), 500
        
    return jsonify({"drafts": drafts})

if __name__ == '__main__':
    print("Starting RAG-Agent Local API Server on port 5000...")
    # use_reloader=False prevents Flask from starting the worker thread twice, 
    # which prevents the giant AI model from being loaded into memory twice.
    app.run(port=5000, debug=True, use_reloader=False)
