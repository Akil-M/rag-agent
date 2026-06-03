# RAG-Agent v1

[![IEEE Publication](https://img.shields.io/badge/IEEE-Conference_Publication-blue.svg)](https://ieeexplore.ieee.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Python 3.8+](https://img.shields.io/badge/python-3.8+-blue.svg)](https://www.python.org/downloads/)

This repository contains the source code for the IEEE Conference Publication project: **"RAG-Agent v1: A Multi-Domain Retrieval-Augmented Generation Architecture"**. 

## Abstract

Retrieval-Augmented Generation (RAG) is an AI architecture that combines a retrieval system with a generative language model. This project introduces RAG-Agent v1, a system that addresses hallucinations in pure generative models by anchoring responses to retrieved evidence. The pipeline embeds user queries and searches through a vector database to retrieve and re-rank relevant document chunks, which are then passed to a large language model (`flan-t5-large`) for grounded, factual answer generation.

This implementation supports multiple real-world domains:
- **Legal Contract Analysis**: Risk and compliance checking.
- **Email Processing**: Summarization and automated task extraction using IMAP.
- **General Knowledge Retrieval**: Document intelligence over PDFs and DOCX files.

## Architecture

The system follows a standard RAG pipeline with domain-specific routing:
1. **Embedding**: Uses Sentence Transformers (`all-MiniLM-L6-v2`) to embed document chunks.
2. **Retrieval**: Uses approximate nearest neighbour search.
3. **Generation**: Powered by the instruction-tuned `google/flan-t5-large` model.
4. **Client-Server Model**: 
   - A Python Flask backend API serving inferences and IMAP email extraction endpoints.
   - A Vanilla JavaScript frontend for the user interface.

## Repository Structure

```text
.
├── api.py                  # Flask Backend Server and Inference Logic
├── run.bat                 # Automation script for starting services
├── frontend/               # Vanilla JS Web Interface
├── model/                  # Local HuggingFace model cache directory
├── Agent train code/       # Training and fine-tuning scripts
├── extract_pptx.py         # Utility for PPTX extraction
└── email_data_sample.csv   # Sample dataset for email summarization
```

## Setup and Installation

### Prerequisites
- Python 3.8 or higher
- PyTorch
- HuggingFace `transformers`
- Flask & Flask-CORS
- `PyPDF2`, `python-docx`

### Installation Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/rag-agent-v1.git
   cd rag-agent-v1
   ```

2. **Install dependencies**
   Ensure your virtual environment is active, then install the required Python packages. (A `requirements.txt` generation is recommended):
   ```bash
   pip install flask flask-cors transformers torch PyPDF2 python-docx
   ```

3. **Run the Application (Windows)**
   You can start both the backend API and the frontend UI automatically using the provided batch file:
   ```cmd
   run.bat
   ```
   
   *Alternatively, run them manually:*
   - **Backend**: `python api.py` (Starts on `http://localhost:5000`)
   - **Frontend**: `cd frontend && python -m http.server 8000` (Starts on `http://localhost:8000`)

4. **Model Download**
   On the first run, the application will automatically download the `google/flan-t5-large` model from HuggingFace and cache it in the `/model/llm_model` directory. This may take some time depending on your internet connection.

## Usage

Once the services are running, navigate to `http://localhost:8000` in your web browser. 

1. **General Chat & Documents**: Upload `.pdf` or `.docx` files and ask questions to evaluate the RAG knowledge extraction.
2. **Email Analysis**: Input your IMAP credentials (or use the default `demo` credentials) to fetch recent emails, summarize them, and automatically extract actionable tasks.
3. **Task Drafting**: Use the AI to generate professional draft replies for the extracted tasks.

## Citation

If you use this code for your research, please cite our IEEE Conference paper:

```bibtex
@inproceedings{ragagent202x,
  title={RAG-Agent v1: A Multi-Domain Retrieval-Augmented Generation Architecture},
  author={[Your Name(s)]},
  booktitle={Proceedings of the [IEEE Conference Name]},
  year={[Year]},
  organization={IEEE}
}
```

## License

This project is licensed under the MIT License - see the LICENSE file for details.
