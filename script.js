// Data storage
let answers = [];
let rawData = [];
let questions = [];
let currentQuestionIndex = null;
let scoredQuestions = [];
let groupedAnswers = {}; // {answerText: {members: [], points: number}}
let unscoredAnswers = []; // Array of {member, answer}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    try {
        setupNavigation();
        setupFileUpload();
        setupQuestionScoring();
        setupResultsPage();
        setupSettings();
        loadFromStorage();
        updateDashboard();
        showPage('dashboard');
    } catch (error) {
        console.error('Error initializing application:', error);
        alert('Error loading application. Please refresh the page.');
    }
});

// Page Navigation
function setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.dataset.page;
            showPage(page);
        });
    });
}

function showPage(pageName) {
    // Hide all pages
    document.querySelectorAll('.page-content').forEach(page => {
        page.classList.add('hidden');
    });
    
    // Remove active class from all nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    
    // Show selected page
    const pageElement = document.getElementById(pageName + 'Page');
    if (pageElement) {
        pageElement.classList.remove('hidden');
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
        integrations: 'Integrations',
        settings: 'Settings'
    };
    document.getElementById('pageTitle').textContent = titles[pageName] || 'Dashboard';
    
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
        const text = e.target.result;
        const lines = text.split('\n').filter(line => line.trim());
        
        if (lines.length === 0) {
            alert('The file appears to be empty.');
            return;
        }
        
        const headerLine = parseCSVLine(lines[0]);
        const isGoogleForm = headerLine.length > 2 && 
                            (headerLine[0].toLowerCase().includes('timestamp') || 
                             headerLine[1].toLowerCase().includes('email'));
        
        if (isGoogleForm) {
            questions = headerLine.slice(2);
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
        } else {
            alert('Simple CSV format detected. Please use the Score Question page to process answers.');
        }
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
                             headerRow[1].toLowerCase().includes('email'));
        
        if (isGoogleForm) {
            questions = headerRow.slice(2);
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
        }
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
}

function loadQuestionAnswers(questionIndex) {
    if (!rawData || rawData.length === 0) return;
    
    currentQuestionIndex = questionIndex;
    const answerColumnIndex = questionIndex + 2;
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
    
    unscoredAnswers = [];
    groupedAnswers = {};
    
    lines.forEach(line => {
        const match = line.match(/^(.+?):\s*(.+)$/);
        if (match) {
            const member = match[1].trim();
            const answer = match[2].trim();
            if (member && answer) {
                unscoredAnswers.push({ member, answer });
            }
        }
    });
    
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
        container.innerHTML = '<p style="color: #a0aec0; font-style: italic;">No answers grouped yet. Select answers to group them.</p>';
        return;
    }
    
    container.innerHTML = grouped.map(([answer, data]) => `
        <div class="grouped-item">
            <div class="grouped-info">
                <span class="grouped-answer">${answer}</span>
                <span class="group-badge">${data.members.length} Members</span>
                <span class="group-points">${data.points} Pts</span>
            </div>
            <div class="group-actions">
                <button class="icon-btn" onclick="editGroup('${answer}')" title="Edit">✏️</button>
                <button class="icon-btn" onclick="deleteGroup('${answer}')" title="Delete">✕</button>
            </div>
        </div>
    `).join('');
}

function toggleAnswerGrouping(index) {
    const item = unscoredAnswers[index];
    if (!item) return;
    
    const checkbox = document.querySelector(`input[data-index="${index}"]`);
    if (checkbox.checked) {
        // Add to grouped answers
        if (!groupedAnswers[item.answer]) {
            groupedAnswers[item.answer] = {
                members: [],
                points: 0
            };
        }
        groupedAnswers[item.answer].members.push(item.member);
        groupedAnswers[item.answer].points = groupedAnswers[item.answer].members.length;
        
        // Remove from unscored
        unscoredAnswers.splice(index, 1);
    }
    
    renderUnscoredAnswers();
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
    
    // Sort by total score (descending)
    combinedScores.sort((a, b) => b.totalScore - a.totalScore);
    
    tbody.innerHTML = combinedScores.map(({ member, roundScore, totalScore }) => {
        // Determine rank based on total score
        const rank = combinedScores.findIndex(s => s.member === member) + 1;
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
    
    const questionScores = Object.values(memberScores).sort((a, b) => b.totalPoints - a.totalPoints);
    questionScores.forEach((score, index) => {
        score.rank = index + 1;
    });
    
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
    alert('Scores applied successfully!');
    showPage('dashboard');
}

// Results Page
function setupResultsPage() {
    const computeBtn = document.getElementById('computeRankBtn');
    const exportBtn = document.getElementById('exportCsvBtn');
    const selectAll = document.getElementById('selectAll');
    
    if (computeBtn) {
        computeBtn.addEventListener('click', computeTotalRank);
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
}

function updateResultsPage() {
    const container = document.getElementById('questionsList');
    if (!container) return;
    
    const selectAll = document.getElementById('selectAll');
    container.innerHTML = '';
    
    if (selectAll) {
        container.appendChild(selectAll.parentElement.cloneNode(true));
    }
    
    scoredQuestions.forEach((q, index) => {
        const label = document.createElement('label');
        label.className = 'checkbox-item';
        label.innerHTML = `
            <input type="checkbox" value="${index}" data-question-index="${q.questionIndex}">
            <span>${q.questionText.length > 50 ? q.questionText.substring(0, 50) + '...' : q.questionText}</span>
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
    
    const combinedScores = {};
    selected.forEach(index => {
        const question = scoredQuestions[index];
        question.scores.forEach(score => {
            if (!combinedScores[score.member]) {
                combinedScores[score.member] = 0;
            }
            combinedScores[score.member] += score.totalPoints;
        });
    });
    
    const results = Object.entries(combinedScores)
        .map(([member, total]) => ({ member, total }))
        .sort((a, b) => b.total - a.total);
    
    renderResults(results);
}

function renderResults(results) {
    const container = document.getElementById('resultsContent');
    if (!container) return;
    
    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Rank</th>
                        <th>Member Name</th>
                        <th>Total Score</th>
                    </tr>
                </thead>
                <tbody>
                    ${results.map((result, index) => {
                        const rank = index + 1;
                        const rankEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;
                        return `
                            <tr>
                                <td>${rankEmoji}</td>
                                <td>${result.member}</td>
                                <td><strong>${result.total}</strong></td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function exportToCSV() {
    const selected = Array.from(document.querySelectorAll('#questionsList input[type="checkbox"]:checked:not(#selectAll)'))
        .map(cb => parseInt(cb.value));
    
    if (selected.length === 0) {
        alert('Please select at least one question');
        return;
    }
    
    const combinedScores = {};
    selected.forEach(index => {
        const question = scoredQuestions[index];
        question.scores.forEach(score => {
            if (!combinedScores[score.member]) {
                combinedScores[score.member] = 0;
            }
            combinedScores[score.member] += score.totalPoints;
        });
    });
    
    const results = Object.entries(combinedScores)
        .map(([member, total]) => ({ member, total }))
        .sort((a, b) => b.total - a.total);
    
    let csv = 'Rank,Member Name,Total Score\n';
    results.forEach((result, index) => {
        csv += `${index + 1},${result.member},${result.total}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sheep-game-results.csv';
    a.click();
}

// Utility Functions
function extractNameFromEmail(email) {
    if (!email) return 'Unknown';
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
}

function loadFromStorage() {
    const savedQuestions = localStorage.getItem('sheepGameQuestions');
    const savedRawData = localStorage.getItem('sheepGameRawData');
    const savedScoredQuestions = localStorage.getItem('sheepGameScoredQuestions');
    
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
window.toggleAnswerGrouping = toggleAnswerGrouping;
window.editGroup = editGroup;
window.deleteGroup = deleteGroup;
