document.addEventListener('DOMContentLoaded', () => {
    const queryInput = document.getElementById('query-input');
    const sendBtn = document.getElementById('send-btn');
    const chatContainer = document.getElementById('chat-container');
    const insightContent = document.getElementById('insight-content');

    // File upload elements
    const fileInput = document.getElementById('file-input');
    const attachBtn = document.getElementById('attach-btn');
    const fileDisplay = document.getElementById('file-display');
    const fileName = document.getElementById('file-name');
    const removeFileBtn = document.getElementById('remove-file-btn');

    let selectedFile = null;

    // History / Session State
    let sessions = {};
    let currentSessionId = null;
    const historyList = document.querySelector('.history-list');

    function generateSessionId() {
        return Math.random().toString(36).substring(2, 9);
    }

    // Handle Attach Button Click
    attachBtn.addEventListener('click', () => {
        fileInput.click();
    });

    // Handle File Selection
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            selectedFile = e.target.files[0];
            fileName.textContent = selectedFile.name;
            fileDisplay.style.display = 'block';
            queryInput.focus();
            lucide.createIcons();
        }
    });

    // Handle File Removal
    removeFileBtn.addEventListener('click', () => {
        selectedFile = null;
        fileInput.value = '';
        fileDisplay.style.display = 'none';
        fileName.textContent = 'No file selected';
    });

    // Handle New Query Button
    const newQueryBtn = document.querySelector('.new-chat-btn');
    if (newQueryBtn) {
        newQueryBtn.addEventListener('click', () => {
            currentSessionId = null;
            // Clear chat container (except for a new welcome screen)
            chatContainer.innerHTML = `
                <div class="welcome-screen">
                    <div class="welcome-icon"><i data-lucide="bot"></i></div>
                    <h1>RAG-Agent v1</h1>
                    <p>Self-Improving Multi-Domain Retrieval System</p>
                    <div class="suggestion-chips">
                        <button onclick="document.getElementById('query-input').value='Analyze this Grande Communications Service Agreement for risks.'; document.getElementById('query-input').focus();">Analyze Legal Contract</button>
                        <button onclick="document.getElementById('query-input').value='Summarize the latest emails regarding the AESLC dataset.'; document.getElementById('query-input').focus();">Summarize Emails</button>
                        <button onclick="document.getElementById('query-input').value='What are the details of the RAG architecture?'; document.getElementById('query-input').focus();">Ask General Knowledge</button>
                    </div>
                </div>
            `;
            // Clear insights
            insightContent.innerHTML = `
                <div class="empty-insights">
                    <i data-lucide="inbox"></i>
                    <p>Run a query to see domain-specific insights here.</p>
                </div>
            `;
            // Reset Active History state
            document.querySelectorAll('.history-item').forEach(item => item.classList.remove('active'));
            lucide.createIcons();
        });
    }

    // Handle Email Sync Button
    const syncEmailBtn = document.getElementById('sync-email-btn');
    if (syncEmailBtn) {
        syncEmailBtn.addEventListener('click', async () => {
            // Remove welcome screen if exists
            const welcomeScreen = document.querySelector('.welcome-screen');
            if (welcomeScreen) welcomeScreen.remove();

            // Create new session if on welcome screen
            if (!currentSessionId) {
                currentSessionId = generateSessionId();
                sessions[currentSessionId] = {
                    title: "Email Sync " + new Date().toLocaleTimeString(),
                    chatHtml: '',
                    insightHtml: ''
                };
                addSessionToSidebar(currentSessionId);
            }

            // Get credentials from UI
            const emailInput = document.getElementById('email-address').value.trim() || 'demo';
            const passInput = document.getElementById('email-password').value.trim() || 'demo';

            addMessage(`Syncing real-time inbox for ${emailInput} via Agent...`, "user");
            const typingIndicator = addTypingIndicator();

            try {
                const apiRes = await fetch("http://localhost:5000/api/emails", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: emailInput, password: passInput })
                });

                const data = await apiRes.json();
                typingIndicator.remove();

                if (data.error) {
                    addMessage(`**Email Agent Error:** ${data.error}`, "assistant");
                    return;
                }

                // Format the emails read into a message
                let emailSummary = "**I have scanned your recent inbox.**\n\n";
                data.emails.forEach(em => {
                    emailSummary += `*   **From:** ${em.from}\n*   **Subject:** ${em.subject}\n*   **Body Snippet:** ${em.body.substring(0, 100)}...\n\n`;
                });

                addMessage(emailSummary, "assistant");

                // Populate Right Panel with Extracted Tasks
                if (data.tasks && data.tasks.length > 0) {
                    populateEmailTasks(data.tasks);
                }

            } catch (error) {
                typingIndicator.remove();
                addMessage(`**Error connecting to email agent API:** ${error.message}`, "assistant");
            }
        });
    }

    // Auto-resize textarea
    queryInput.addEventListener('input', function () {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
        if (this.value.trim() !== '') {
            sendBtn.style.background = 'var(--accent-blue)';
        } else {
            sendBtn.style.background = 'transparent';
        }
    });

    queryInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleQuerySubmit();
        }
    });

    sendBtn.addEventListener('click', handleQuerySubmit);

    let lastQueryText = "";

    function handleQuerySubmit() {
        const query = queryInput.value.trim();
        if (!query) return;

        // Formulate a contextual query if the user is asking to reply to something they just sent
        let backendQuery = query;
        if (lastQueryText && (query.toLowerCase().includes('reply') || query.toLowerCase().includes('draft'))) {
            backendQuery = `Previous Context:\n${lastQueryText}\n\nTask: ${query}`;
        }
        lastQueryText = query; // Save for next time

        // Reset input
        queryInput.value = '';
        queryInput.style.height = 'auto';
        sendBtn.style.background = 'transparent';

        // Remove welcome screen if exists
        const welcomeScreen = document.querySelector('.welcome-screen');
        if (welcomeScreen) {
            welcomeScreen.remove();
        }

        // Create new session if on welcome screen
        if (!currentSessionId) {
            currentSessionId = generateSessionId();
            sessions[currentSessionId] = {
                title: query.length > 25 ? query.substring(0, 25) + '...' : query,
                chatHtml: '',
                insightHtml: ''
            };
            addSessionToSidebar(currentSessionId);
        }

        // Add User Message (showing file if attached)
        let userMessageText = query;
        if (selectedFile) {
            userMessageText = `[Attached File: ${selectedFile.name}]\n` + query;
        }
        addMessage(userMessageText, 'user');

        // Start Pipeline Animation & RAG Simulation
        simulateRAGPipeline(backendQuery, selectedFile, query);

        // Reset file attachment after sending
        selectedFile = null;
        fileInput.value = '';
        fileDisplay.style.display = 'none';
        fileName.textContent = 'No file selected';
    }

    // Save state after any message is added or insight populated
    function saveSessionState() {
        if (currentSessionId && sessions[currentSessionId]) {
            sessions[currentSessionId].chatHtml = chatContainer.innerHTML;
            sessions[currentSessionId].insightHtml = insightContent.innerHTML;
        }
    }

    function addMessage(text, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}`;

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        if (sender === 'user') {
            avatar.innerHTML = 'KA';
        } else {
            avatar.innerHTML = '<i data-lucide="bot"></i>';
        }

        const content = document.createElement('div');
        content.className = 'message-content';

        // Simple markdown parsing for the mock response
        let formattedText = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        formattedText = formattedText.replace(/\n\n/g, '</p><p>');
        formattedText = formattedText.replace(/^- (.*)$/gm, '<li>$1</li>');
        formattedText = formattedText.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');

        content.innerHTML = `<p>${formattedText}</p>`;

        messageDiv.appendChild(avatar);
        messageDiv.appendChild(content);
        chatContainer.appendChild(messageDiv);

        lucide.createIcons();
        chatContainer.scrollTop = chatContainer.scrollHeight;
        saveSessionState();
    }

    function addTypingIndicator() {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message assistant typing-message`;

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.innerHTML = '<i data-lucide="bot"></i>';

        const content = document.createElement('div');
        content.className = 'message-content';
        content.innerHTML = `
            <div class="typing-indicator">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            </div>
        `;

        messageDiv.appendChild(avatar);
        messageDiv.appendChild(content);
        chatContainer.appendChild(messageDiv);
        lucide.createIcons();
        chatContainer.scrollTop = chatContainer.scrollHeight;
        return messageDiv;
    }

    async function simulateRAGPipeline(backendQuery, currentFile, originalDisplayQuery) {
        const qLower = backendQuery.toLowerCase();

        // Clear previous insights
        insightContent.innerHTML = '';

        const typingIndicator = addTypingIndicator();

        const elEmbed = document.getElementById('step-embed');
        const elRetrieve = document.getElementById('step-retrieve');
        const elRerank = document.getElementById('step-rerank');
        const elGen = document.getElementById('step-generate');
        const elEval = document.getElementById('step-evaluate');
        const connectors = document.querySelectorAll('.pipeline-connector');

        function setStep(index) {
            const arr = [elEmbed, elRetrieve, elRerank, elGen, elEval];
            arr.forEach((e, i) => {
                if (i < index) {
                    e.classList.remove('active');
                    e.classList.add('completed');
                } else if (i === index) {
                    e.classList.add('active');
                    e.classList.remove('completed');
                } else {
                    e.classList.remove('active', 'completed');
                }
            });
            connectors.forEach((c, i) => {
                if (i < index) {
                    c.classList.add('active');
                } else {
                    c.classList.remove('active');
                }
            });
        }

        // Animate fast steps before fetch
        setStep(0); // embed
        await new Promise(r => setTimeout(r, 200));
        setStep(1); // retrieve
        await new Promise(r => setTimeout(r, 200));
        setStep(2); // rerank
        await new Promise(r => setTimeout(r, 200));
        setStep(3); // generate (HOLD HERE during fetch to match real-time usage)

        // Determine response from Backend Python API
        let response = "";
        let isLegal = false;
        let isEmail = false;
        let finalTasks = [];

        try {
            // Use FormData to send both text and file
            const formData = new FormData();
            formData.append('query', backendQuery);
            if (currentFile) {
                formData.append('file', currentFile);
            }
            // Append credentials just in case it's an email query
            const emailInput = document.getElementById('email-address').value.trim() || 'demo';
            const passInput = document.getElementById('email-password').value.trim() || 'demo';
            formData.append('email', emailInput);
            formData.append('password', passInput);

            const apiRes = await fetch("http://localhost:5000/api/predict", {
                method: "POST",
                body: formData // Note: no explicit Content-Type header with FormData, fetch sets it with boundary
            });
            const data = await apiRes.json();
            // Support both response formats: data.response (current) and data.initial_response (legacy)
            response = data.response || data.initial_response || "";
            if (!response) {
                response = "**No response received from the backend.** The API returned an unexpected format.";
            }
            if (data.insight_type === 'legal') isLegal = true;
            if (data.insight_type === 'email') isEmail = true;
            if (data.tasks) finalTasks = data.tasks;
        } catch (error) {
            response = "**Error connecting to backend API.** Make sure the python `api.py` script is running on port 5000.\n\nError details: " + error.message;
        }

        // Fetch is done! Move to evaluate
        setStep(4);
        await new Promise(r => setTimeout(r, 300));

        // Complete
        [elEmbed, elRetrieve, elRerank, elGen, elEval].forEach(e => {
            e.classList.remove('active');
            e.classList.add('completed');
        });

        if (isLegal) {
            populatePanel('legal');
        } else if (isEmail) {
            populatePanel('email', finalTasks);
        }
        typingIndicator.remove();
        addMessage(response, 'assistant');

        // Save session state immediately after assistant finishes
        saveSessionState();

        // Reset visualizer after 3 seconds
        setTimeout(() => {
            [elEmbed, elRetrieve, elRerank, elGen, elEval].forEach(e => {
                e.classList.remove('completed');
            });
            connectors.forEach(c => c.classList.remove('active'));
        }, 3000);
    }

    function populatePanel(type, dataTasks = []) {
        if (type === 'legal') {
            const tpl = document.getElementById('tpl-legal-insight');
            insightContent.appendChild(tpl.content.cloneNode(true));
            lucide.createIcons();
            saveSessionState();
        } else if (type === 'email') {
            if (dataTasks && dataTasks.length > 0) {
                populateEmailTasks(dataTasks);
            } else {
                const tpl = document.getElementById('tpl-email-insight');
                insightContent.appendChild(tpl.content.cloneNode(true));
                lucide.createIcons();
                saveSessionState();
            }
        }
    }

    function populateEmailTasks(tasks) {
        insightContent.innerHTML = '';
        const card = document.createElement('div');
        card.className = 'insight-card';
        card.innerHTML = `<h4><i data-lucide="mail"></i> Email Action Agent</h4>`;

        const ul = document.createElement('ul');
        ul.className = 'task-list';

        tasks.forEach(t => {
            const li = document.createElement('li');
            li.innerHTML = `<input type="checkbox" class="task-checkbox" value="${t.replace(/"/g, '&quot;')}"> ${t}`;
            ul.appendChild(li);
        });

        card.appendChild(ul);

        const draftBtn = document.createElement('button');
        draftBtn.className = 'action-btn';
        draftBtn.textContent = 'Draft Replies';

        const draftsContainer = document.createElement('div');
        draftsContainer.style.marginTop = '15px';

        card.appendChild(draftBtn);
        card.appendChild(draftsContainer);

        insightContent.appendChild(card);
        lucide.createIcons();
        saveSessionState();

        // Handle Draft Replies Click
        draftBtn.addEventListener('click', async () => {
            const checkedBoxes = ul.querySelectorAll('.task-checkbox:checked');
            const selectedTasks = Array.from(checkedBoxes).map(cb => cb.value);

            if (selectedTasks.length === 0) {
                alert("Please select at least one task to draft a reply for.");
                return;
            }

            draftBtn.disabled = true;
            draftBtn.textContent = "Drafting...";
            draftsContainer.innerHTML = '<p style="font-size: 0.8rem; color: var(--text-secondary);"><i data-lucide="loader" class="feather-loader"></i> Generating drafts via Agent...</p>';
            lucide.createIcons();

            try {
                const apiRes = await fetch("http://localhost:5000/api/draft_reply", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ tasks: selectedTasks })
                });

                const data = await apiRes.json();

                draftsContainer.innerHTML = '';
                if (data.error) {
                    draftsContainer.innerHTML = `<p style="color: #ff6b6b; font-size: 0.85rem;">Error: ${data.error}</p>`;
                } else if (data.drafts && data.drafts.length > 0) {
                    let combinedResponse = "**I have drafted the following replies based on your selected tasks:**\n\n";

                    data.drafts.forEach(d => {
                        // Add to main chat
                        combinedResponse += `**Task:** ${d.task}\n**Draft:** ${d.draft}\n\n`;

                        // Add to side panel
                        let draftBox = document.createElement('div');
                        draftBox.style.background = 'rgba(0,0,0,0.2)';
                        draftBox.style.padding = '8px';
                        draftBox.style.borderRadius = '4px';
                        draftBox.style.marginTop = '10px';
                        draftBox.style.fontSize = '0.8rem';
                        draftBox.innerHTML = `<strong>Reply Draft:</strong><br><textarea style="width: 100%; height: 60px; margin-top: 5px; background: transparent; color: var(--text-primary); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; padding: 4px;">${d.draft}</textarea>`;
                        draftsContainer.appendChild(draftBox);
                    });

                    addMessage(combinedResponse, "assistant");
                }
            } catch (error) {
                draftsContainer.innerHTML = `<p style="color: #ff6b6b; font-size: 0.85rem;">API Connection Failed.</p>`;
            } finally {
                draftBtn.disabled = false;
                draftBtn.textContent = 'Draft Replies';
                saveSessionState();
            }
        });
    }

    // Function to Add Session to Sidebar History
    function addSessionToSidebar(sessionId) {
        let displayTitle = sessions[sessionId].title;

        // Remove active class from all items
        document.querySelectorAll('.history-item').forEach(item => item.classList.remove('active'));

        // Create new list item
        const li = document.createElement('li');
        li.className = 'history-item active';
        li.dataset.sessionId = sessionId;
        li.innerHTML = `
            <i data-lucide="message-square"></i>
            <span>${displayTitle}</span>
        `;

        // Add click listener to swap the chat container html
        li.addEventListener('click', () => {
            if (currentSessionId === sessionId) return; // already active

            document.querySelectorAll('.history-item').forEach(item => item.classList.remove('active'));
            li.classList.add('active');

            // Swap session contents
            currentSessionId = sessionId;
            if (sessions[sessionId]) {
                chatContainer.innerHTML = sessions[sessionId].chatHtml || '';
                insightContent.innerHTML = sessions[sessionId].insightHtml || '';
            }

            // Re-bind icons and scroll
            lucide.createIcons();
            chatContainer.scrollTop = chatContainer.scrollHeight;
        });

        // Prepend to the list
        historyList.insertBefore(li, historyList.firstChild);
        lucide.createIcons();
    }

    // Clean up hardcoded history items on load to start fresh
    if (historyList) {
        historyList.innerHTML = '';
    }
});
