// Data storage
let answers = [];
let rawData = [];
let questions = [];
let questionColumnMap = {}; // Maps questionIndex to actual column index in rawData
let currentQuestionIndex = null;
let scoredQuestions = [];
let groupedAnswers = {}; // {answerText: {members: [], points: number}}
let unscoredAnswers = []; // Array of {member, answer}
let teamAssignments = {}; // {memberName: teamName}
let savedProjects = {}; // {projectId: {name, savedAt, data}}
let currentProjectId = null; // ID of currently loaded project

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    try {
        setupNavigation();
        setupFileUpload();
        setupQuestionScoring();
        setupResultsPage();
        setupTeamScores();
        setupSettings();
        loadFromStorage();
        updateDashboard();
        showPage('dashboard');
    } catch (error) {
        console.error('Error initializing application:', error);
        alert('Error loading application. Please refresh the page. Error: ' + error.message);
    }
});

// Page Navigation
function setupNavigation() {
    // Use event delegation on the nav menu for better reliability
    const navMenu = document.querySelector('.nav-menu');
    if (navMenu) {
        navMenu.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            // Find the closest nav-item
            const navItem = e.target.closest('.nav-item');
            if (navItem) {
                const pageName = navItem.dataset.page;
                console.log('Navigation clicked:', pageName);
                if (pageName) {
                    showPage(pageName);
                }
            }
        });
    }
    
    // Also handle the small settings link
    const navFooter = document.querySelector('.nav-footer');
    if (navFooter) {
        navFooter.addEventListener('click', (e) => {
            e.preventDefault();
            if (e.target.closest('.nav-item-small')) {
                showPage('settings');
            }
        });
    }
    
    // Fallback: direct event listeners
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const pageName = item.dataset.page;
            if (pageName) {
                showPage(pageName);
            }
        });
    });
}

function showPage(pageName) {
    if (!pageName) {
        console.error('showPage: pageName is undefined');
        return;
    }
    
    // Hide all pages
    document.querySelectorAll('.page-content').forEach(page => {
        page.classList.add('hidden');
    });
    
    // Remove active class from all nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    
    // Show selected page
    const pageId = pageName + 'Page';
    const pageElement = document.getElementById(pageId);
    
    if (pageElement) {
        pageElement.classList.remove('hidden');
    } else {
        console.error('Page element not found:', pageId);
        return;
    }
    
    // Set active nav item
    const navItem = document.querySelector(`[data-page="${pageName}"]`);
    if (navItem) {
        navItem.classList.add('active');
    }
    
    // Update page title
    const titles = {
        dashboard: 'Dashboard Overview',
        score: 'Question Scoring',
        results: 'Results & Ranking',
        teams: 'Team Scores',
        integrations: 'Integrations',
        settings: 'Settings'
    };
    
    // Update team page UI when shown
    if (pageName === 'teams') {
        setTimeout(() => {
            updateTeamAssignmentUI();
            updateTeamQuestionsSelector();
        }, 100);
    }
    const titleElement = document.getElementById('pageTitle');
    if (titleElement) {
        titleElement.textContent = titles[pageName] || 'Dashboard';
    }
    
    // Load page-specific data
    if (pageName === 'dashboard') {
        updateDashboard();
    } else if (pageName === 'results') {
        updateResultsPage();
    }
}

// Dashboard Updates
function updateDashboard() {
    try {
        // Update stats
        const totalMembers = new Set();
        scoredQuestions.forEach(q => {
            q.scores.forEach(s => totalMembers.add(s.member));
        });
        const totalMembersEl = document.getElementById('totalMembers');
        const questionsPlayedEl = document.getElementById('questionsPlayed');
        const lastSyncEl = document.getElementById('lastSync');
        
        if (totalMembersEl) {
            totalMembersEl.textContent = totalMembers.size || 0;
        }
        if (questionsPlayedEl) {
            questionsPlayedEl.textContent = scoredQuestions.length;
        }
        
        // Update last sync
        const lastSync = localStorage.getItem('lastSync');
        if (lastSync && lastSyncEl) {
            lastSyncEl.textContent = new Date(lastSync).toLocaleDateString();
        }
        
        // Update recent questions table
        updateRecentQuestionsTable();
    } catch (error) {
        console.error('Error updating dashboard:', error);
    }
}

function updateRecentQuestionsTable() {
    const tbody = document.getElementById('recentQuestionsTable');
    if (scoredQuestions.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-state">No questions yet. Score your first question to get started.</td></tr>';
        return;
    }
    
    tbody.innerHTML = scoredQuestions.slice(0, 5).map((q, index) => {
        const status = 'scored';
        const statusClass = status;
        const date = new Date().toISOString().split('T')[0];
        return `
            <tr>
                <td>Q${String(index + 1).padStart(3, '0')}</td>
                <td>${q.questionText.length > 40 ? q.questionText.substring(0, 40) + '...' : q.questionText}</td>
                <td>${date}</td>
                <td><span class="status-badge ${statusClass}">${status === 'scored' ? 'Scored' : 'Pending'}</span></td>
            </tr>
        `;
    }).join('');
}

// File Upload
function setupFileUpload() {
    const fileInput = document.getElementById('fileInput');
    const importBtn = document.getElementById('importDataBtn');
    const connectBtn = document.getElementById('connectGoogleBtn');
    
    if (importBtn) {
        importBtn.addEventListener('click', () => {
            fileInput.click();
        });
    }
    
    if (connectBtn) {
        connectBtn.addEventListener('click', () => {
            fileInput.click();
        });
    }
    
    fileInput.addEventListener('change', (e) => {
        handleFileUpload(e.target.files[0]);
    });
}

function handleFileUpload(file) {
    if (!file) return;
    
    const fileName = file.name.toLowerCase();
    const isCSV = fileName.endsWith('.csv');
    const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls');
    
    if (!isCSV && !isExcel) {
        alert('Please upload a CSV or Excel file');
        return;
    }
    
    if (isCSV) {
        parseCSV(file);
    } else {
        parseExcel(file);
    }
}

function parseCSV(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const text = e.target.result;
            const lines = text.split('\n').filter(line => line.trim());
            
            if (lines.length === 0) {
                alert('The file appears to be empty.');
                return;
            }
            
            const headerLine = parseCSVLine(lines[0]);
            const isGoogleForm = headerLine.length > 2 && 
                                (headerLine[0].toLowerCase().includes('timestamp') || 
                                 headerLine[1].toLowerCase().includes('email') ||
                                 headerLine[1].toLowerCase().includes('name'));
            
            if (isGoogleForm) {
                // Identify metadata columns to skip (Timestamp, Email, Name, Team, etc.)
                // Use exact matching or very specific patterns to avoid filtering out actual questions
                const questionIndices = [];
                const questionHeaders = [];
                questionColumnMap = {};
                
                headerLine.forEach((header, index) => {
                    const headerLower = header.toLowerCase().trim();
                    
                    // Skip empty headers
                    if (headerLower === '') {
                        return;
                    }
                    
                    // Always skip first column (timestamp)
                    if (index === 0) {
                        return;
                    }
                    
                    // Always skip column 1 - it's always email/name in Google Forms
                    if (index === 1) {
                        return;
                    }
                    
                    // For other columns, only skip if they're EXACTLY metadata fields
                    // Don't use includes() as it would filter questions containing these words
                    const exactMetadata = ['team', 'id', 'username', 'user id', 'participant id'];
                    if (exactMetadata.includes(headerLower)) {
                        return;
                    }
                    
                    // Include this column as a question
                    const questionIndex = questionHeaders.length;
                    questionIndices.push(index);
                    questionHeaders.push(header);
                    questionColumnMap[questionIndex] = index; // Map question index to column index
                });
                
                // Now check the actual data to see if column 1 contains email addresses
                // This helps identify email columns even if the header doesn't say "email"
                let sampleRows = [];
                for (let i = 1; i < Math.min(6, lines.length); i++) {
                    const columns = parseCSVLine(lines[i]);
                    if (columns.length >= 2) {
                        sampleRows.push(columns);
                    }
                }
                
                // Check if column 1 contains email addresses (has @ symbol)
                if (sampleRows.length > 0 && sampleRows[0].length > 1) {
                    const column1Sample = sampleRows[0][1] || '';
                    const hasEmailPattern = column1Sample.includes('@') || 
                                          sampleRows.some(row => row[1] && row[1].includes('@'));
                    
                    if (hasEmailPattern) {
                        // Remove column 1 from questions if it was included
                        const column1Index = headerLine.findIndex((h, i) => i === 1);
                        if (column1Index !== -1) {
                            const questionIndexToRemove = questionHeaders.findIndex((q, idx) => questionColumnMap[idx] === 1);
                            if (questionIndexToRemove !== -1) {
                                questionHeaders.splice(questionIndexToRemove, 1);
                                // Rebuild questionColumnMap
                                questionColumnMap = {};
                                questionHeaders.forEach((q, idx) => {
                                    const originalIndex = questionIndices[idx];
                                    if (originalIndex !== 1) { // Skip column 1
                                        questionColumnMap[idx] = originalIndex;
                                    }
                                });
                                // Rebuild questionIndices
                                questionIndices.length = 0;
                                questionHeaders.forEach((q, idx) => {
                                    if (questionColumnMap[idx] !== undefined) {
                                        questionIndices.push(questionColumnMap[idx]);
                                    }
                                });
                            }
                        }
                    }
                }
                
                // Final filter: Remove any questions that contain "email" or "@" in the header
                // This catches any edge cases where column 1 might have been included
                questions = questionHeaders.filter((q, idx) => {
                    const qLower = q.toLowerCase().trim();
                    // Skip if it's clearly an email-related question
                    if (qLower.includes('email') || qLower.includes('@') || 
                        qLower === 'email address' || qLower.startsWith('email ')) {
                        // Also remove from questionColumnMap
                        delete questionColumnMap[idx];
                        return false;
                    }
                    return true;
                });
                
                // Rebuild questionColumnMap with correct indices after filtering
                const filteredQuestionColumnMap = {};
                questions.forEach((q, newIdx) => {
                    // Find the original index
                    const originalIdx = questionHeaders.indexOf(q);
                    if (originalIdx !== -1 && questionColumnMap[originalIdx] !== undefined) {
                        filteredQuestionColumnMap[newIdx] = questionColumnMap[originalIdx];
                    }
                });
                questionColumnMap = filteredQuestionColumnMap;
                
                rawData = [];
                
                for (let i = 1; i < lines.length; i++) {
                    const columns = parseCSVLine(lines[i]);
                    if (columns.length >= 2) {
                        rawData.push(columns);
                    }
                }
                
                populateQuestionSelector();
                updateConnectionStatus(true);
                localStorage.setItem('lastSync', new Date().toISOString());
                updateDashboard();
                alert(`Successfully loaded ${rawData.length} responses with ${questions.length} questions.`);
                
                // Auto-navigate to Score Question page
                showPage('score');
            } else {
                alert('Simple CSV format detected. Please use the Score Question page to process answers.');
            }
        } catch (error) {
            console.error('Error parsing CSV:', error);
            alert('Error reading CSV file. Please check the file format.');
        }
    };
    reader.onerror = () => {
        alert('Error reading file. Please try again.');
    };
    reader.readAsText(file);
}

function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const nextChar = line[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current);
    return result;
}

function parseExcel(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            if (typeof XLSX === 'undefined') {
                alert('Excel support library not loaded. Please refresh the page.');
                return;
            }
            
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
            
            if (jsonData.length === 0) {
                alert('The file appears to be empty.');
                return;
            }
            
            const headerRow = jsonData[0].map(cell => String(cell));
            const isGoogleForm = headerRow.length > 2 && 
                                (headerRow[0].toLowerCase().includes('timestamp') || 
                                 headerRow[1].toLowerCase().includes('email') ||
                                 headerRow[1].toLowerCase().includes('name'));
            
            if (isGoogleForm) {
                // Identify metadata columns to skip (Timestamp, Email, Name, Team, etc.)
                // Use exact matching or very specific patterns to avoid filtering out actual questions
                const questionIndices = [];
                const questionHeaders = [];
                questionColumnMap = {};
                
                headerRow.forEach((header, index) => {
                    const headerLower = String(header).toLowerCase().trim();
                    
                    // Skip empty headers
                    if (headerLower === '') {
                        return;
                    }
                    
                    // Always skip first column (timestamp)
                    if (index === 0) {
                        return;
                    }
                    
                    // Always skip column 1 - it's always email/name in Google Forms
                    if (index === 1) {
                        return;
                    }
                    
                    // For other columns, only skip if they're EXACTLY metadata fields
                    // Don't use includes() as it would filter questions containing these words
                    const exactMetadata = ['team', 'id', 'username', 'user id', 'participant id'];
                    if (exactMetadata.includes(headerLower)) {
                        return;
                    }
                    
                    // Include this column as a question
                    const questionIndex = questionHeaders.length;
                    questionIndices.push(index);
                    questionHeaders.push(String(header));
                    questionColumnMap[questionIndex] = index; // Map question index to column index
                });
                
                // Final filter: Remove any questions that contain "email" or "@" in the header
                // This catches any edge cases where column 1 might have been included
                questions = questionHeaders.filter((q, idx) => {
                    const qLower = String(q).toLowerCase().trim();
                    // Skip if it's clearly an email-related question
                    if (qLower.includes('email') || qLower.includes('@') || 
                        qLower === 'email address' || qLower.startsWith('email ')) {
                        // Also remove from questionColumnMap
                        delete questionColumnMap[idx];
                        return false;
                    }
                    return true;
                });
                
                // Rebuild questionColumnMap with correct indices after filtering
                const filteredQuestionColumnMap = {};
                questions.forEach((q, newIdx) => {
                    // Find the original index
                    const originalIdx = questionHeaders.indexOf(q);
                    if (originalIdx !== -1 && questionColumnMap[originalIdx] !== undefined) {
                        filteredQuestionColumnMap[newIdx] = questionColumnMap[originalIdx];
                    }
                });
                questionColumnMap = filteredQuestionColumnMap;
                
                rawData = [];
                
                for (let i = 1; i < jsonData.length; i++) {
                    const row = jsonData[i];
                    if (row && row.length >= 2) {
                        rawData.push(row.map(cell => String(cell || '')));
                    }
                }
                
                populateQuestionSelector();
                updateConnectionStatus(true);
                localStorage.setItem('lastSync', new Date().toISOString());
                updateDashboard();
                alert(`Successfully loaded ${rawData.length} responses with ${questions.length} questions.`);
                
                // Auto-navigate to Score Question page
                showPage('score');
            } else {
                alert('File format not recognized. Please use a Google Form responses export.');
            }
        } catch (error) {
            console.error('Error parsing Excel:', error);
            alert('Error reading Excel file. Please check the file format.');
        }
    };
    reader.onerror = () => {
        alert('Error reading file. Please try again.');
    };
    reader.readAsArrayBuffer(file);
}

function populateQuestionSelector() {
    const select = document.getElementById('questionSelect');
    if (!select) return;
    
    select.innerHTML = '<option value="">-- Select a question --</option>';
    questions.forEach((question, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = `Question ${index + 1}: ${question.length > 50 ? question.substring(0, 50) + '...' : question}`;
        select.appendChild(option);
    });
}

function updateConnectionStatus(connected) {
    const statusEl = document.getElementById('connectionStatus');
    const syncEl = document.getElementById('syncStatus');
    
    if (statusEl && syncEl) {
        if (connected) {
            statusEl.textContent = '✓ Connected';
            statusEl.className = 'status-indicator success';
            syncEl.textContent = 'Last synced: ' + new Date().toLocaleString();
        } else {
            statusEl.textContent = '✕ Not Connected';
            statusEl.className = 'status-indicator error';
            syncEl.textContent = 'Never synced';
        }
    }
}

// Question Scoring Page
function setupQuestionScoring() {
    const questionSelect = document.getElementById('questionSelect');
    const rawAnswersInput = document.getElementById('rawAnswersInput');
    const parseBtn = document.getElementById('parseAnswersBtn');
    const applyBtn = document.getElementById('applyScoresBtn');
    const createBtn = document.getElementById('createQuestionBtn');
    const confirmCombineBtn = document.getElementById('confirmCombineBtn');
    const cancelCombineBtn = document.getElementById('cancelCombineBtn');
    const closeModal = document.getElementById('closeModal');
    
    if (questionSelect) {
        questionSelect.addEventListener('change', (e) => {
            if (e.target.value && rawData.length > 0) {
                loadQuestionAnswers(parseInt(e.target.value));
            }
        });
    }
    
    if (parseBtn) {
        parseBtn.addEventListener('click', parseRawAnswers);
    }
    
    if (applyBtn) {
        applyBtn.addEventListener('click', applyScores);
    }
    
    if (createBtn) {
        createBtn.addEventListener('click', () => {
            const questionText = prompt('Enter the new question:');
            if (questionText) {
                questions.push(questionText);
                populateQuestionSelector();
                questionSelect.value = questions.length - 1;
                questionSelect.dispatchEvent(new Event('change'));
            }
        });
    }
    
    // Combine modal handlers
    if (confirmCombineBtn) {
        confirmCombineBtn.addEventListener('click', confirmCombine);
    }
    
    if (cancelCombineBtn) {
        cancelCombineBtn.addEventListener('click', closeCombineModal);
    }
    
    if (closeModal) {
        closeModal.addEventListener('click', closeCombineModal);
    }
    
    // Close modal when clicking outside
    const modal = document.getElementById('combineModal');
    if (modal) {
        window.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeCombineModal();
            }
        });
    }
}

function loadQuestionAnswers(questionIndex) {
    if (!rawData || rawData.length === 0) return;
    
    currentQuestionIndex = questionIndex;
    // Use the column mapping we created during parsing
    const answerColumnIndex = questionColumnMap[questionIndex];
    
    if (answerColumnIndex === undefined) {
        console.error('Could not find column for question index:', questionIndex);
        alert('Error: Could not find the column for this question. Please re-upload the file.');
        return;
    }
    const answersText = [];
    
    rawData.forEach(row => {
        if (row.length > answerColumnIndex) {
            const email = row[1] || '';
            const member = extractNameFromEmail(email);
            const answer = row[answerColumnIndex] ? row[answerColumnIndex].trim() : '';
            if (answer) {
                answersText.push(`${member}: ${answer}`);
            }
        }
    });
    
    document.getElementById('rawAnswersInput').value = answersText.join('\n');
    parseRawAnswers();
}

function parseRawAnswers() {
    const input = document.getElementById('rawAnswersInput').value;
    const lines = input.split('\n').filter(line => line.trim());
    
    // Group answers automatically by exact match
    const answerGroups = {};
    
    lines.forEach(line => {
        const match = line.match(/^(.+?):\s*(.+)$/);
        if (match) {
            const member = match[1].trim();
            const answer = match[2].trim();
            if (member && answer) {
                const key = answer.toLowerCase().trim();
                if (!answerGroups[key]) {
                    answerGroups[key] = [];
                }
                answerGroups[key].push({ member, answer });
            }
        }
    });
    
    // Convert to groupedAnswers format
    groupedAnswers = {};
    Object.entries(answerGroups).forEach(([key, items]) => {
        const answerText = items[0].answer; // Use first item's original case
        groupedAnswers[answerText] = {
            members: items.map(item => item.member),
            points: items.length
        };
    });
    
    unscoredAnswers = [];
    
    renderUnscoredAnswers();
    renderGroupedAnswers();
    updateScorePreview();
}

function renderUnscoredAnswers() {
    const container = document.getElementById('unscoredAnswers');
    if (!container) return;
    
    if (unscoredAnswers.length === 0) {
        container.innerHTML = '<p style="color: #a0aec0; font-style: italic;">All answers have been grouped.</p>';
        return;
    }
    
    container.innerHTML = unscoredAnswers.map((item, index) => `
        <div class="answer-item">
            <input type="checkbox" data-index="${index}" onchange="toggleAnswerGrouping(${index})">
            <span>${item.member}: ${item.answer}</span>
        </div>
    `).join('');
}

function renderGroupedAnswers() {
    const container = document.getElementById('groupedAnswers');
    if (!container) return;
    
    const grouped = Object.entries(groupedAnswers);
    if (grouped.length === 0) {
        container.innerHTML = '<p style="color: #a0aec0; font-style: italic;">No answers grouped yet.</p>';
        return;
    }
    
    container.innerHTML = grouped.map(([answer, data]) => {
        // Escape quotes for onclick
        const escapedAnswer = answer.replace(/'/g, "\\'").replace(/"/g, '&quot;');
        return `
            <div class="grouped-item">
                <div class="grouped-info">
                    <span class="grouped-answer">"${answer}"</span>
                    <span class="group-badge">${data.members.length} Members</span>
                    <span class="group-points">${data.points} Pts</span>
                </div>
                <div class="group-actions">
                    <button class="icon-btn combine-btn" onclick="openCombineModal('${escapedAnswer}')" title="Combine">🔗</button>
                    <button class="icon-btn" onclick="editGroup('${escapedAnswer}')" title="Edit">✏️</button>
                    <button class="icon-btn" onclick="deleteGroup('${escapedAnswer}')" title="Delete">✕</button>
                </div>
            </div>
        `;
    }).join('');
}

// Combine Modal Functions
function openCombineModal(selectedAnswer) {
    const modal = document.getElementById('combineModal');
    const combineList = document.getElementById('combineAnswersList');
    const combinedNameInput = document.getElementById('combinedAnswerName');
    
    if (!modal || !combineList) return;
    
    // Get all unique answers
    const uniqueAnswers = Object.keys(groupedAnswers);
    
    combineList.innerHTML = uniqueAnswers.map(answer => {
        const count = groupedAnswers[answer].members.length;
        const isSelected = answer === selectedAnswer;
        return `
            <div class="combine-item ${isSelected ? 'selected' : ''}">
                <input type="checkbox" value="${answer.replace(/"/g, '&quot;')}" ${isSelected ? 'checked' : ''}>
                <span>"${answer}" (${count} ${count === 1 ? 'member' : 'members'})</span>
            </div>
        `;
    }).join('');
    
    combinedNameInput.value = selectedAnswer;
    modal.style.display = 'block';
    
    // Add click handlers to combine items
    combineList.querySelectorAll('.combine-item').forEach(item => {
        item.addEventListener('click', (e) => {
            if (e.target !== item.querySelector('input')) {
                const checkbox = item.querySelector('input');
                checkbox.checked = !checkbox.checked;
                item.classList.toggle('selected', checkbox.checked);
            }
        });
    });
}

function closeCombineModal() {
    const modal = document.getElementById('combineModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function confirmCombine() {
    const selectedCheckboxes = document.querySelectorAll('#combineAnswersList input[type="checkbox"]:checked');
    const newAnswerName = document.getElementById('combinedAnswerName').value.trim();
    
    if (selectedCheckboxes.length < 2) {
        alert('Please select at least 2 answers to combine');
        return;
    }
    
    if (!newAnswerName) {
        alert('Please enter a name for the combined answer');
        return;
    }
    
    // Collect all members and points from selected answers
    const combinedMembers = [];
    let totalPoints = 0;
    
    selectedCheckboxes.forEach(checkbox => {
        const answer = checkbox.value.replace(/&quot;/g, '"');
        if (groupedAnswers[answer]) {
            combinedMembers.push(...groupedAnswers[answer].members);
            totalPoints += groupedAnswers[answer].points;
            delete groupedAnswers[answer];
        }
    });
    
    // Create new combined answer
    groupedAnswers[newAnswerName] = {
        members: combinedMembers,
        points: combinedMembers.length // Points = number of members
    };
    
    closeCombineModal();
    renderGroupedAnswers();
    updateScorePreview();
}

function editGroup(answer) {
    const newAnswer = prompt('Enter new answer text:', answer);
    if (newAnswer && newAnswer !== answer) {
        groupedAnswers[newAnswer] = groupedAnswers[answer];
        delete groupedAnswers[answer];
        renderGroupedAnswers();
        updateScorePreview();
    }
}

function deleteGroup(answer) {
    if (confirm('Are you sure you want to delete this group?')) {
        const data = groupedAnswers[answer];
        data.members.forEach(member => {
            const originalAnswer = Object.keys(groupedAnswers).find(a => 
                groupedAnswers[a].members.includes(member)
            );
            if (originalAnswer) {
                unscoredAnswers.push({ member, answer: originalAnswer });
            }
        });
        delete groupedAnswers[answer];
        renderUnscoredAnswers();
        renderGroupedAnswers();
        updateScorePreview();
    }
}

function updateScorePreview() {
    const tbody = document.getElementById('scorePreviewTable');
    if (!tbody) return;
    
    const roundScores = {};
    
    // Calculate round scores from grouped answers (current question only)
    Object.values(groupedAnswers).forEach(group => {
        group.members.forEach(member => {
            if (!roundScores[member]) {
                roundScores[member] = 0;
            }
            roundScores[member] += group.points;
        });
    });
    
    // Include all members from unscored answers (with 0 for round score)
    unscoredAnswers.forEach(item => {
        if (!roundScores[item.member]) {
            roundScores[item.member] = 0;
        }
    });
    
    // Calculate total scores (cumulative across all previously scored questions)
    const totalScores = {};
    
    // Add scores from all previously scored questions
    scoredQuestions.forEach(question => {
        question.scores.forEach(score => {
            if (!totalScores[score.member]) {
                totalScores[score.member] = 0;
            }
            totalScores[score.member] += score.totalPoints;
        });
    });
    
    // Combine all members (from current round and previous rounds)
    const allMembers = new Set([
        ...Object.keys(roundScores),
        ...Object.keys(totalScores)
    ]);
    
    if (allMembers.size === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="empty-state">No scores calculated yet</td></tr>';
        return;
    }
    
    // Create combined scores array
    const combinedScores = Array.from(allMembers).map(member => {
        const roundScore = roundScores[member] || 0;
        const previousTotal = totalScores[member] || 0;
        const totalScore = previousTotal + roundScore;
        
        return {
            member,
            roundScore,
            totalScore
        };
    });
    
    // Calculate proper ranks with ties
    const rankedScores = calculateRanks(combinedScores, 'totalScore');
    
    tbody.innerHTML = rankedScores.map(({ member, roundScore, totalScore, rank }) => {
        const rankEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '';
        const rankDisplay = rankEmoji || rank;
        
        return `
            <tr>
                <td>${rankDisplay} ${member}</td>
                <td><strong>${roundScore}</strong></td>
                <td><strong style="color: #3182ce; font-size: 1.1em;">${totalScore}</strong></td>
            </tr>
        `;
    }).join('');
}

function applyScores() {
    if (currentQuestionIndex === null) {
        alert('Please select a question first');
        return;
    }
    
    const memberScores = {};
    Object.values(groupedAnswers).forEach(group => {
        group.members.forEach(member => {
            if (!memberScores[member]) {
                memberScores[member] = {
                    member: member,
                    totalPoints: 0,
                    answers: []
                };
            }
            memberScores[member].totalPoints += group.points;
            memberScores[member].answers.push({
                answer: Object.keys(groupedAnswers).find(a => groupedAnswers[a] === group),
                points: group.points
            });
        });
    });
    
    // Calculate proper ranks with ties
    const questionScores = calculateRanks(Object.values(memberScores), 'totalPoints');
    
    const questionText = questions[currentQuestionIndex];
    const existingIndex = scoredQuestions.findIndex(q => q.questionIndex === currentQuestionIndex);
    
    if (existingIndex >= 0) {
        scoredQuestions[existingIndex] = {
            questionIndex: currentQuestionIndex,
            questionText: questionText,
            scores: questionScores
        };
    } else {
        scoredQuestions.push({
            questionIndex: currentQuestionIndex,
            questionText: questionText,
            scores: questionScores
        });
    }
    
    saveToStorage();
    updateDashboard();
    
    // Show detailed save confirmation
    const questionNum = currentQuestionIndex + 1;
    const memberCount = questionScores.length;
    alert(`✅ Scores saved successfully!\n\nQuestion ${questionNum}: ${questionText}\nMembers scored: ${memberCount}\n\nResults have been saved to browser storage.`);
    showPage('dashboard');
}

// Results Page
function setupResultsPage() {
    const computeBtn = document.getElementById('computeRankBtn');
    const saveBtn = document.getElementById('saveResultsBtn');
    const saveAsBtn = document.getElementById('saveAsBtn');
    const exportBtn = document.getElementById('exportCsvBtn');
    const selectAll = document.getElementById('selectAll');
    
    if (computeBtn) {
        computeBtn.addEventListener('click', computeTotalRank);
    }
    
    if (saveBtn) {
        saveBtn.addEventListener('click', saveResults);
    }
    
    if (saveAsBtn) {
        saveAsBtn.addEventListener('click', openSaveAsModal);
    }
    
    if (exportBtn) {
        exportBtn.addEventListener('click', exportToCSV);
    }
    
    if (selectAll) {
        selectAll.addEventListener('change', (e) => {
            document.querySelectorAll('#questionsList input[type="checkbox"]:not(#selectAll)')
                .forEach(cb => cb.checked = e.target.checked);
        });
    }
    
    // Setup Save As modal
    setupSaveAsModal();
    
    // Load and display saved projects
    loadSavedProjects();
    updateSavedProjectsList();
}

function updateResultsPage() {
    const container = document.getElementById('questionsList');
    if (!container) return;
    
    const selectAll = document.getElementById('selectAll');
    container.innerHTML = '';
    
    if (selectAll) {
        const selectAllLabel = document.createElement('label');
        selectAllLabel.className = 'checkbox-item';
        selectAllLabel.innerHTML = `
            <input type="checkbox" id="selectAll">
            <span>Select All</span>
        `;
        selectAllLabel.querySelector('#selectAll').addEventListener('change', (e) => {
            document.querySelectorAll('#questionsList input[type="checkbox"]:not(#selectAll)')
                .forEach(cb => cb.checked = e.target.checked);
        });
        container.appendChild(selectAllLabel);
    }
    
    // Sort questions by questionIndex in descending order (latest first)
    const sortedQuestions = [...scoredQuestions].sort((a, b) => b.questionIndex - a.questionIndex);
    
    sortedQuestions.forEach((q, displayIndex) => {
        const actualIndex = scoredQuestions.indexOf(q);
        const questionNum = q.questionIndex + 1;
        const label = document.createElement('label');
        label.className = 'checkbox-item';
        label.innerHTML = `
            <input type="checkbox" value="${actualIndex}" data-question-index="${q.questionIndex}">
            <span><strong>Question ${questionNum}:</strong> ${q.questionText.length > 40 ? q.questionText.substring(0, 40) + '...' : q.questionText}</span>
        `;
        container.appendChild(label);
    });
}

function computeTotalRank() {
    const selected = Array.from(document.querySelectorAll('#questionsList input[type="checkbox"]:checked:not(#selectAll)'))
        .map(cb => parseInt(cb.value));
    
    if (selected.length === 0) {
        alert('Please select at least one question');
        return;
    }
    
    // Get selected questions sorted by questionIndex
    const selectedQuestions = selected
        .map(index => scoredQuestions[index])
        .sort((a, b) => a.questionIndex - b.questionIndex);
    
    // Build comprehensive results with per-question scores and answers
    const memberData = {}; // {member: {questionScores: {}, answers: {}, total: 0}}
    
    selectedQuestions.forEach((question, displayIndex) => {
        const questionNum = question.questionIndex + 1;
        const questionKey = `Q${questionNum}`;
        
        question.scores.forEach(score => {
            if (!memberData[score.member]) {
                memberData[score.member] = {
                    questionScores: {},
                    answers: {},
                    total: 0
                };
            }
            
            // Store per-question score
            memberData[score.member].questionScores[questionKey] = score.totalPoints;
            
            // Store answer for this question
            if (score.answers && score.answers.length > 0) {
                memberData[score.member].answers[questionKey] = score.answers.map(a => a.answer).join(', ');
            } else {
                memberData[score.member].answers[questionKey] = 'N/A';
            }
            
            // Add to total
            memberData[score.member].total += score.totalPoints;
        });
    });
    
    // Convert to array and calculate proper ranks with ties
    const results = Object.entries(memberData)
        .map(([member, data]) => ({
            member,
            questionScores: data.questionScores,
            answers: data.answers,
            total: data.total
        }));
    
    const rankedResults = calculateRanks(results, 'total');
    renderResults(rankedResults, selectedQuestions);
}

function renderResults(results, selectedQuestions) {
    const container = document.getElementById('resultsContent');
    if (!container) return;
    
    if (results.length === 0) {
        container.innerHTML = `
            <div class="empty-results">
                <div class="empty-icon">👤</div>
                <p>No results to display. Please select questions and compute rankings.</p>
            </div>
        `;
        return;
    }
    
    // Get the latest question (highest questionIndex)
    const latestQuestion = selectedQuestions[selectedQuestions.length - 1];
    const latestQuestionNum = latestQuestion.questionIndex + 1;
    const latestQuestionKey = `Q${latestQuestionNum}`;
    const latestQuestionText = latestQuestion.questionText || `Question ${latestQuestionNum}`;
    
    container.innerHTML = `
        <div class="results-header">
            <h3>Selected Questions: ${selectedQuestions.map((q, idx) => `Q${q.questionIndex + 1}`).join(', ')}</h3>
            <div style="margin-top: 12px; padding: 12px; background: #f7fafc; border-left: 4px solid #3182ce; border-radius: 4px;">
                <p style="margin: 0 0 4px 0; color: #2d3748; font-weight: 600; font-size: 14px;">Latest Question (Q${latestQuestionNum}):</p>
                <p style="margin: 0; color: #4a5568; font-size: 15px;">${latestQuestionText}</p>
            </div>
            <p style="margin-top: 12px; color: #718096; font-size: 14px;">Showing score for latest question (Q${latestQuestionNum}) and total cumulative score</p>
        </div>
        <div class="table-container" style="overflow-x: auto;">
            <table class="data-table results-table">
                <thead>
                    <tr>
                        <th>Rank</th>
                        <th>Member Name</th>
                        <th>Q${latestQuestionNum} Answer</th>
                        <th>Q${latestQuestionNum} Score</th>
                        <th>Total Score</th>
                    </tr>
                </thead>
                <tbody>
                    ${results.map((result) => {
                        const rank = result.rank || 1;
                        const rankEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;
                        
                        // Get latest question score and answer
                        const latestScore = result.questionScores[latestQuestionKey] || 0;
                        const latestAnswer = result.answers[latestQuestionKey] || 'N/A';
                        const fullAnswer = latestAnswer;
                        const displayAnswer = latestAnswer.length > 50 ? latestAnswer.substring(0, 50) + '...' : latestAnswer;
                        
                        return `
                            <tr class="${rank <= 3 ? 'top-three' : ''}">
                                <td class="rank-cell">${rankEmoji}</td>
                                <td class="member-cell"><strong>${result.member}</strong></td>
                                <td class="answer-cell-small" title="${fullAnswer.replace(/"/g, '&quot;')}">${displayAnswer}</td>
                                <td class="score-cell">${latestScore}</td>
                                <td class="total-score-cell"><strong style="color: #3182ce; font-size: 1.1em;">${result.total}</strong></td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function saveResults() {
    // Save to localStorage (already done automatically, but confirm)
    saveToStorage();
    
    // Also export CSV and JSON backup
    const selected = Array.from(document.querySelectorAll('#questionsList input[type="checkbox"]:checked:not(#selectAll)'))
        .map(cb => parseInt(cb.value));
    
    if (selected.length === 0) {
        // Save all scored questions if none selected
        if (scoredQuestions.length === 0) {
            alert('No results to save. Please score some questions first.');
            return;
        }
        selected.push(...scoredQuestions.map((_, idx) => idx));
    }
    
    // Get selected questions sorted by questionIndex
    const selectedQuestions = selected
        .map(index => scoredQuestions[index])
        .sort((a, b) => a.questionIndex - b.questionIndex);
    
    // Build comprehensive results
    const memberData = {};
    
    selectedQuestions.forEach((question) => {
        const questionNum = question.questionIndex + 1;
        const questionKey = `Q${questionNum}`;
        
        question.scores.forEach(score => {
            if (!memberData[score.member]) {
                memberData[score.member] = {
                    questionScores: {},
                    answers: {},
                    total: 0
                };
            }
            
            memberData[score.member].questionScores[questionKey] = score.totalPoints;
            
            if (score.answers && score.answers.length > 0) {
                memberData[score.member].answers[questionKey] = score.answers.map(a => a.answer).join(', ');
            } else {
                memberData[score.member].answers[questionKey] = 'N/A';
            }
            
            memberData[score.member].total += score.totalPoints;
        });
    });
    
    const results = Object.entries(memberData)
        .map(([member, data]) => ({
            member,
            questionScores: data.questionScores,
            answers: data.answers,
            total: data.total
        }));
    
    const rankedResults = calculateRanks(results, 'total');
    
    // Save JSON backup
    const jsonData = {
        savedAt: new Date().toISOString(),
        questions: selectedQuestions.map(q => ({
            questionIndex: q.questionIndex,
            questionText: q.questionText,
            scores: q.scores
        })),
        results: rankedResults,
        teamAssignments: teamAssignments
    };
    
    const jsonBlob = new Blob([JSON.stringify(jsonData, null, 2)], { type: 'application/json' });
    const jsonUrl = window.URL.createObjectURL(jsonBlob);
    const jsonLink = document.createElement('a');
    jsonLink.href = jsonUrl;
    jsonLink.download = `sheep-game-results-${new Date().toISOString().split('T')[0]}.json`;
    jsonLink.click();
    
    // Also export CSV
    exportToCSV();
    
    alert('Results saved successfully!\n✓ Saved to browser storage\n✓ JSON backup downloaded\n✓ CSV export downloaded');
}

function exportToCSV() {
    const selected = Array.from(document.querySelectorAll('#questionsList input[type="checkbox"]:checked:not(#selectAll)'))
        .map(cb => parseInt(cb.value));
    
    if (selected.length === 0) {
        alert('Please select at least one question');
        return;
    }
    
    // Get selected questions sorted by questionIndex
    const selectedQuestions = selected
        .map(index => scoredQuestions[index])
        .sort((a, b) => a.questionIndex - b.questionIndex);
    
    // Build comprehensive results (same logic as computeTotalRank)
    const memberData = {};
    
    selectedQuestions.forEach((question) => {
        const questionNum = question.questionIndex + 1;
        const questionKey = `Q${questionNum}`;
        
        question.scores.forEach(score => {
            if (!memberData[score.member]) {
                memberData[score.member] = {
                    questionScores: {},
                    answers: {},
                    total: 0
                };
            }
            
            memberData[score.member].questionScores[questionKey] = score.totalPoints;
            
            if (score.answers && score.answers.length > 0) {
                memberData[score.member].answers[questionKey] = score.answers.map(a => a.answer).join('; ');
            } else {
                memberData[score.member].answers[questionKey] = 'N/A';
            }
            
            memberData[score.member].total += score.totalPoints;
        });
    });
    
    const results = Object.entries(memberData)
        .map(([member, data]) => ({
            member,
            questionScores: data.questionScores,
            answers: data.answers,
            total: data.total
        }));
    
    const rankedResults = calculateRanks(results, 'total');
    
    // Build CSV header
    let csv = 'Rank,Member Name,';
    selectedQuestions.forEach((q) => {
        const questionNum = q.questionIndex + 1;
        csv += `Q${questionNum} Score,Q${questionNum} Answer,`;
    });
    csv += 'Total Score\n';
    
    // Build CSV rows (results already have ranks calculated)
    rankedResults.forEach((result) => {
        const rank = result.rank || 1;
        csv += `${rank},"${result.member}",`;
        selectedQuestions.forEach((q) => {
            const questionKey = `Q${q.questionIndex + 1}`;
            const score = result.questionScores[questionKey] || 0;
            const answer = (result.answers[questionKey] || 'N/A').replace(/"/g, '""');
            csv += `${score},"${answer}",`;
        });
        csv += `${result.total}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const timestamp = new Date().toISOString().split('T')[0];
    a.download = `sheep-game-results-${timestamp}.csv`;
    a.click();
}

// Utility Functions
function calculateRanks(items, scoreKey = 'total') {
    // Sort by score descending
    const sorted = [...items].sort((a, b) => b[scoreKey] - a[scoreKey]);
    
    // Assign ranks with proper tie handling
    let currentRank = 1;
    sorted.forEach((item, index) => {
        if (index === 0) {
            item.rank = 1;
        } else {
            const prevScore = sorted[index - 1][scoreKey];
            const currentScore = item[scoreKey];
            
            if (currentScore === prevScore) {
                // Same score as previous, same rank
                item.rank = sorted[index - 1].rank;
            } else {
                // Different score, rank is current position + 1
                item.rank = index + 1;
            }
        }
    });
    
    return sorted;
}

function extractNameFromEmail(email) {
    if (!email) return 'Unknown';
    // Check if it's already a name (no @ symbol) - Google Forms might have a name column
    if (!email.includes('@')) {
        return email.trim();
    }
    // Extract name from email
    const namePart = email.split('@')[0];
    return namePart
        .replace(/[._]/g, ' ')
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

// Storage
function saveToStorage() {
    localStorage.setItem('sheepGameQuestions', JSON.stringify(questions));
    localStorage.setItem('sheepGameRawData', JSON.stringify(rawData));
    localStorage.setItem('sheepGameScoredQuestions', JSON.stringify(scoredQuestions));
    localStorage.setItem('sheepGameTeamAssignments', JSON.stringify(teamAssignments));
    localStorage.setItem('sheepGameQuestionColumnMap', JSON.stringify(questionColumnMap));
    localStorage.setItem('sheepGameSavedProjects', JSON.stringify(savedProjects));
    localStorage.setItem('sheepGameCurrentProjectId', currentProjectId || '');
}

function loadFromStorage() {
    const savedQuestions = localStorage.getItem('sheepGameQuestions');
    const savedRawData = localStorage.getItem('sheepGameRawData');
    const savedScoredQuestions = localStorage.getItem('sheepGameScoredQuestions');
    const savedTeamAssignments = localStorage.getItem('sheepGameTeamAssignments');
    const savedQuestionColumnMap = localStorage.getItem('sheepGameQuestionColumnMap');
    const savedProjectsData = localStorage.getItem('sheepGameSavedProjects');
    const savedCurrentProjectId = localStorage.getItem('sheepGameCurrentProjectId');
    
    if (savedQuestions) {
        questions = JSON.parse(savedQuestions);
        populateQuestionSelector();
    }
    
    if (savedRawData) {
        rawData = JSON.parse(savedRawData);
    }
    
    if (savedScoredQuestions) {
        scoredQuestions = JSON.parse(savedScoredQuestions);
    }
    
    if (savedTeamAssignments) {
        teamAssignments = JSON.parse(savedTeamAssignments);
    }
    
    if (savedQuestionColumnMap) {
        questionColumnMap = JSON.parse(savedQuestionColumnMap);
    }
    
    if (savedProjectsData) {
        savedProjects = JSON.parse(savedProjectsData);
    }
    
    if (savedCurrentProjectId) {
        currentProjectId = savedCurrentProjectId;
    }
}

function loadSavedProjects() {
    const saved = localStorage.getItem('sheepGameSavedProjects');
    if (saved) {
        savedProjects = JSON.parse(saved);
    }
}

function saveProjectAs(projectName) {
    if (!projectName || !projectName.trim()) {
        alert('Please enter a project name');
        return;
    }
    
    const projectId = 'project_' + Date.now();
    const projectData = {
        name: projectName.trim(),
        savedAt: new Date().toISOString(),
        data: {
            questions: [...questions],
            rawData: [...rawData],
            scoredQuestions: JSON.parse(JSON.stringify(scoredQuestions)), // Deep copy
            teamAssignments: {...teamAssignments},
            questionColumnMap: {...questionColumnMap}
        }
    };
    
    savedProjects[projectId] = projectData;
    currentProjectId = projectId;
    
    saveToStorage();
    updateSavedProjectsList();
    
    // Also export JSON and CSV
    const selected = Array.from(document.querySelectorAll('#questionsList input[type="checkbox"]:checked:not(#selectAll)'))
        .map(cb => parseInt(cb.value));
    
    if (selected.length === 0 && scoredQuestions.length > 0) {
        selected.push(...scoredQuestions.map((_, idx) => idx));
    }
    
    if (selected.length > 0) {
        const selectedQuestions = selected
            .map(index => scoredQuestions[index])
            .sort((a, b) => a.questionIndex - b.questionIndex);
        
        // Export JSON
        const memberData = {};
        selectedQuestions.forEach((question) => {
            const questionNum = question.questionIndex + 1;
            const questionKey = `Q${questionNum}`;
            
            question.scores.forEach(score => {
                if (!memberData[score.member]) {
                    memberData[score.member] = {
                        questionScores: {},
                        answers: {},
                        total: 0
                    };
                }
                
                memberData[score.member].questionScores[questionKey] = score.totalPoints;
                
                if (score.answers && score.answers.length > 0) {
                    memberData[score.member].answers[questionKey] = score.answers.map(a => a.answer).join(', ');
                } else {
                    memberData[score.member].answers[questionKey] = 'N/A';
                }
                
                memberData[score.member].total += score.totalPoints;
            });
        });
        
        const results = Object.entries(memberData)
            .map(([member, data]) => ({
                member,
                questionScores: data.questionScores,
                answers: data.answers,
                total: data.total
            }));
        
        const rankedResults = calculateRanks(results, 'total');
        
        const jsonData = {
            projectName: projectName.trim(),
            savedAt: projectData.savedAt,
            questions: selectedQuestions.map(q => ({
                questionIndex: q.questionIndex,
                questionText: q.questionText,
                scores: q.scores
            })),
            results: rankedResults,
            teamAssignments: teamAssignments
        };
        
        const jsonBlob = new Blob([JSON.stringify(jsonData, null, 2)], { type: 'application/json' });
        const jsonUrl = window.URL.createObjectURL(jsonBlob);
        const jsonLink = document.createElement('a');
        jsonLink.href = jsonUrl;
        jsonLink.download = `${projectName.trim().replace(/[^a-z0-9]/gi, '_')}-${new Date().toISOString().split('T')[0]}.json`;
        jsonLink.click();
        
        // Export CSV
        exportToCSV();
    }
    
    alert(`✅ Project "${projectName.trim()}" saved successfully!`);
    closeSaveAsModal();
}

function loadProject(projectId) {
    const project = savedProjects[projectId];
    if (!project) {
        alert('Project not found');
        return;
    }
    
    if (confirm(`Load project "${project.name}"? This will replace your current data.`)) {
        questions = [...project.data.questions];
        rawData = [...project.data.rawData];
        scoredQuestions = JSON.parse(JSON.stringify(project.data.scoredQuestions));
        teamAssignments = {...project.data.teamAssignments};
        questionColumnMap = {...project.data.questionColumnMap};
        currentProjectId = projectId;
        
        saveToStorage();
        populateQuestionSelector();
        updateDashboard();
        updateResultsPage();
        updateTeamAssignmentUI();
        
        alert(`✅ Project "${project.name}" loaded successfully!`);
        showPage('dashboard');
    }
}

function deleteProject(projectId) {
    const project = savedProjects[projectId];
    if (!project) {
        return;
    }
    
    if (confirm(`Delete project "${project.name}"? This action cannot be undone.`)) {
        delete savedProjects[projectId];
        if (currentProjectId === projectId) {
            currentProjectId = null;
        }
        saveToStorage();
        updateSavedProjectsList();
    }
}

function updateSavedProjectsList() {
    const container = document.getElementById('savedProjectsList');
    if (!container) return;
    
    const projectIds = Object.keys(savedProjects).sort((a, b) => {
        return new Date(savedProjects[b].savedAt) - new Date(savedProjects[a].savedAt);
    });
    
    if (projectIds.length === 0) {
        container.innerHTML = '<p style="color: #718096; font-size: 14px; text-align: center; padding: 20px;">No saved projects yet</p>';
        return;
    }
    
    container.innerHTML = projectIds.map(projectId => {
        const project = savedProjects[projectId];
        const savedDate = new Date(project.savedAt);
        const dateStr = savedDate.toLocaleDateString() + ' ' + savedDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        const isCurrent = currentProjectId === projectId;
        
        return `
            <div class="saved-project-item ${isCurrent ? 'current-project' : ''}" data-project-id="${projectId}">
                <div class="saved-project-content" style="flex: 1; cursor: pointer;">
                    <div style="font-weight: 600; color: #2d3748; margin-bottom: 4px;">${project.name} ${isCurrent ? '<span style="color: #48bb78; font-size: 12px;">(Current)</span>' : ''}</div>
                    <div style="font-size: 12px; color: #718096;">Saved: ${dateStr}</div>
                </div>
                <div class="saved-project-actions" style="display: flex; gap: 8px;">
                    <button class="btn-load-project" data-project-id="${projectId}" title="Load Project" style="padding: 6px 12px; font-size: 12px; background: #4299e1; color: white; border: none; border-radius: 4px; cursor: pointer;">📂 Load</button>
                    <button class="btn-delete-project" data-project-id="${projectId}" title="Delete Project" style="padding: 6px 12px; font-size: 12px; background: #f56565; color: white; border: none; border-radius: 4px; cursor: pointer;">🗑️</button>
                </div>
            </div>
        `;
    }).join('');
    
    // Add event listeners
    container.querySelectorAll('.btn-load-project').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const projectId = btn.getAttribute('data-project-id');
            loadProject(projectId);
        });
    });
    
    container.querySelectorAll('.btn-delete-project').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const projectId = btn.getAttribute('data-project-id');
            deleteProject(projectId);
        });
    });
}

function openSaveAsModal() {
    const modal = document.getElementById('saveAsModal');
    const input = document.getElementById('projectNameInput');
    if (modal && input) {
        modal.classList.remove('hidden');
        input.value = '';
        input.focus();
        
        // Generate default name based on current date/time
        const now = new Date();
        const defaultName = `Sheep Game - ${now.toLocaleDateString()} ${now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
        input.value = defaultName;
        input.select();
    }
}

function closeSaveAsModal() {
    const modal = document.getElementById('saveAsModal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

function setupSaveAsModal() {
    const modal = document.getElementById('saveAsModal');
    const closeBtn = document.getElementById('closeSaveAsModal');
    const cancelBtn = document.getElementById('cancelSaveAsBtn');
    const confirmBtn = document.getElementById('confirmSaveAsBtn');
    const input = document.getElementById('projectNameInput');
    
    if (closeBtn) {
        closeBtn.addEventListener('click', closeSaveAsModal);
    }
    
    if (cancelBtn) {
        cancelBtn.addEventListener('click', closeSaveAsModal);
    }
    
    if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
            const projectName = input ? input.value.trim() : '';
            if (projectName) {
                saveProjectAs(projectName);
            } else {
                alert('Please enter a project name');
            }
        });
    }
    
    if (input) {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const projectName = input.value.trim();
                if (projectName) {
                    saveProjectAs(projectName);
                } else {
                    alert('Please enter a project name');
                }
            }
        });
    }
    
    // Close modal when clicking outside
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeSaveAsModal();
            }
        });
    }
}

// Team Scores Page
function setupTeamScores() {
    const addTeamBtn = document.getElementById('addTeamBtn');
    const computeTeamScoresBtn = document.getElementById('computeTeamScoresBtn');
    
    if (addTeamBtn) {
        addTeamBtn.addEventListener('click', addNewTeam);
    }
    
    if (computeTeamScoresBtn) {
        computeTeamScoresBtn.addEventListener('click', computeTeamScores);
    }
    
    // Update team assignment UI when page is shown
    const teamsPage = document.getElementById('teamsPage');
    if (teamsPage) {
        const observer = new MutationObserver(() => {
            if (!teamsPage.classList.contains('hidden')) {
                updateTeamAssignmentUI();
                updateTeamQuestionsSelector();
            }
        });
        observer.observe(teamsPage, { attributes: true, attributeFilter: ['class'] });
    }
}

function getAllMembers() {
    const members = new Set();
    
    // Get members from scored questions
    scoredQuestions.forEach(question => {
        question.scores.forEach(score => {
            members.add(score.member);
        });
    });
    
    // Get members from raw data
    if (rawData && rawData.length > 0) {
        rawData.forEach(row => {
            if (row.length > 1) {
                const email = row[1] || '';
                const member = extractNameFromEmail(email);
                if (member && member !== 'Unknown') {
                    members.add(member);
                }
            }
        });
    }
    
    return Array.from(members).sort();
}

function updateTeamAssignmentUI() {
    const container = document.getElementById('teamAssignmentContainer');
    if (!container) return;
    
    const members = getAllMembers();
    const teams = [...new Set(Object.values(teamAssignments))].filter(t => t).sort();
    
    if (members.length === 0) {
        container.innerHTML = '<p style="color: #718096;">No members found. Please upload data first.</p>';
        return;
    }
    
    let html = '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px;">';
    
    members.forEach(member => {
        const currentTeam = teamAssignments[member] || '';
        html += `
            <div style="padding: 12px; border: 1px solid #e2e8f0; border-radius: 8px; background: #f7fafc;">
                <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #2d3748;">${member}</label>
                <select class="team-select" data-member="${member}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e0; border-radius: 4px;">
                    <option value="">No Team</option>
                    ${teams.map(team => `<option value="${team}" ${currentTeam === team ? 'selected' : ''}>${team}</option>`).join('')}
                    <option value="__new__">+ Create New Team</option>
                </select>
            </div>
        `;
    });
    
    html += '</div>';
    container.innerHTML = html;
    
    // Add event listeners
    container.querySelectorAll('.team-select').forEach(select => {
        select.addEventListener('change', (e) => {
            const member = e.target.dataset.member;
            const team = e.target.value;
            
            if (team === '__new__') {
                const newTeamName = prompt('Enter new team name:');
                if (newTeamName && newTeamName.trim()) {
                    teamAssignments[member] = newTeamName.trim();
                    saveToStorage();
                    updateTeamAssignmentUI();
                } else {
                    e.target.value = '';
                }
            } else {
                if (team) {
                    teamAssignments[member] = team;
                } else {
                    delete teamAssignments[member];
                }
                saveToStorage();
            }
        });
    });
}

function addNewTeam() {
    const teamName = prompt('Enter new team name:');
    if (teamName && teamName.trim()) {
        // Just refresh the UI - user can assign members via dropdown
        updateTeamAssignmentUI();
    }
}

function updateTeamQuestionsSelector() {
    const select = document.getElementById('teamQuestionsSelect');
    if (!select) return;
    
    select.innerHTML = '<option value="">Select Questions...</option>';
    
    if (scoredQuestions.length === 0) {
        select.innerHTML += '<option value="" disabled>No questions scored yet</option>';
        return;
    }
    
    // Sort by questionIndex descending (latest first)
    const sortedQuestions = [...scoredQuestions].sort((a, b) => b.questionIndex - a.questionIndex);
    
    sortedQuestions.forEach((q, idx) => {
        const actualIndex = scoredQuestions.indexOf(q);
        const questionNum = q.questionIndex + 1;
        const questionText = q.questionText.length > 50 ? q.questionText.substring(0, 50) + '...' : q.questionText;
        select.innerHTML += `<option value="${actualIndex}">Q${questionNum}: ${questionText}</option>`;
    });
    
    // Add "All Questions" option
    select.innerHTML += '<option value="all">All Questions</option>';
}

function computeTeamScores() {
    const select = document.getElementById('teamQuestionsSelect');
    if (!select || !select.value) {
        alert('Please select questions to compute team scores');
        return;
    }
    
    const selectedValue = select.value;
    let selectedQuestions = [];
    
    if (selectedValue === 'all') {
        selectedQuestions = [...scoredQuestions].sort((a, b) => a.questionIndex - b.questionIndex);
    } else {
        const index = parseInt(selectedValue);
        if (scoredQuestions[index]) {
            selectedQuestions = [scoredQuestions[index]];
        }
    }
    
    if (selectedQuestions.length === 0) {
        alert('No questions selected');
        return;
    }
    
    // Calculate team scores
    const teamScores = {}; // {teamName: {total: 0, memberCount: 0, members: []}}
    
    selectedQuestions.forEach(question => {
        question.scores.forEach(score => {
            const team = teamAssignments[score.member] || 'Unassigned';
            
            if (!teamScores[team]) {
                teamScores[team] = {
                    total: 0,
                    memberCount: 0,
                    members: new Set()
                };
            }
            
            teamScores[team].total += score.totalPoints;
            teamScores[team].members.add(score.member);
        });
    });
    
    // Update member counts
    Object.keys(teamScores).forEach(team => {
        teamScores[team].memberCount = teamScores[team].members.size;
    });
    
    // Convert to array and calculate proper ranks with ties
    const results = Object.entries(teamScores)
        .map(([team, data]) => ({
            team,
            total: data.total,
            memberCount: data.memberCount,
            members: Array.from(data.members).sort()
        }));
    
    const rankedResults = calculateRanks(results, 'total');
    renderTeamScores(rankedResults, selectedQuestions);
}

function renderTeamScores(results, selectedQuestions) {
    const container = document.getElementById('teamScoresContent');
    if (!container) return;
    
    if (results.length === 0) {
        container.innerHTML = `
            <div class="empty-results">
                <div class="empty-icon">👥</div>
                <p>No team scores to display. Please assign members to teams first.</p>
            </div>
        `;
        return;
    }
    
    // Get latest question
    const latestQuestion = selectedQuestions[selectedQuestions.length - 1];
    const latestQuestionNum = latestQuestion.questionIndex + 1;
    const latestQuestionText = latestQuestion.questionText || `Question ${latestQuestionNum}`;
    
    // Calculate latest question scores per team
    const latestTeamScores = {};
    latestQuestion.scores.forEach(score => {
        const team = teamAssignments[score.member] || 'Unassigned';
        if (!latestTeamScores[team]) {
            latestTeamScores[team] = 0;
        }
        latestTeamScores[team] += score.totalPoints;
    });
    
    container.innerHTML = `
        <div class="results-header">
            <h3>Selected Questions: ${selectedQuestions.map((q, idx) => `Q${q.questionIndex + 1}`).join(', ')}</h3>
            <div style="margin-top: 12px; padding: 12px; background: #f7fafc; border-left: 4px solid #3182ce; border-radius: 4px;">
                <p style="margin: 0 0 4px 0; color: #2d3748; font-weight: 600; font-size: 14px;">Latest Question (Q${latestQuestionNum}):</p>
                <p style="margin: 0; color: #4a5568; font-size: 15px;">${latestQuestionText}</p>
            </div>
        </div>
        <div class="table-container" style="overflow-x: auto; margin-top: 24px;">
            <table class="data-table results-table">
                <thead>
                    <tr>
                        <th>Rank</th>
                        <th>Team Name</th>
                        <th>Members</th>
                        <th>Q${latestQuestionNum} Score</th>
                        <th>Total Score</th>
                    </tr>
                </thead>
                <tbody>
                    ${results.map((result) => {
                        const rank = result.rank || 1;
                        const rankEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;
                        const latestScore = latestTeamScores[result.team] || 0;
                        
                        return `
                            <tr class="${rank <= 3 ? 'top-three' : ''}">
                                <td class="rank-cell">${rankEmoji}</td>
                                <td class="member-cell"><strong>${result.team}</strong></td>
                                <td class="answer-cell-small">${result.members.join(', ')}</td>
                                <td class="score-cell">${latestScore}</td>
                                <td class="total-score-cell"><strong style="color: #3182ce; font-size: 1.1em;">${result.total}</strong></td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

// Settings Page
function setupSettings() {
    const resetBtn = document.getElementById('resetAllBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to reset all data? This cannot be undone.')) {
                localStorage.clear();
                location.reload();
            }
        });
    }
}

// Make functions globally available
window.showPage = showPage;
window.openCombineModal = openCombineModal;
window.editGroup = editGroup;
window.deleteGroup = deleteGroup;
