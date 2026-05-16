/**
 * Quiz Builder App - Core Logic
 */

const app = {
    // State
    state: {
        questions: [],
        currentQuestionIndex: 0,
        score: 0,
        timer: 15,
        timerInterval: null,
        isPaused: false,
        source: 'api',
        customQuizzes: JSON.parse(localStorage.getItem('custom_quizzes')) || [],
        history: JSON.parse(localStorage.getItem('quiz_history')) || []
    },

    // DOM Elements
    elems: {
        sections: document.querySelectorAll('section'),
        navBtns: document.querySelectorAll('.nav-btn'),
        themeBtn: document.getElementById('theme-btn'),
        loader: document.getElementById('loader'),
        
        // Play Elements
        startBtn: document.getElementById('start-quiz-btn'),
        quizGame: document.getElementById('quiz-game'),
        quizOptions: document.querySelector('.play-options'),
        quizResults: document.getElementById('quiz-results'),
        questionText: document.getElementById('question-text'),
        optionsContainer: document.getElementById('options-container'),
        progressBar: document.getElementById('progress-bar'),
        questionCounter: document.getElementById('question-counter'),
        timerElem: document.getElementById('timer'),
        scoreElem: document.getElementById('current-score'),
        feedbackElem: document.getElementById('feedback'),
        finalScoreElem: document.getElementById('final-score'),
        accuracyElem: document.getElementById('accuracy'),
        
        // Builder Elements
        builderForm: document.getElementById('quiz-form'),
        customCountElem: document.getElementById('custom-count'),
        questionsPreview: document.getElementById('questions-preview'),
        
        // History Elements
        historyList: document.getElementById('history-list'),
        clearHistoryBtn: document.getElementById('clear-history')
    },

    // Initialization
    init() {
        this.setupEventListeners();
        this.updateCustomCount();
        this.renderHistory();
        this.checkTheme();
        this.restoreSession();
    },

    setupEventListeners() {
        // Navigation
        this.elems.navBtns.forEach(btn => {
            btn.addEventListener('click', () => this.navigateTo(btn.dataset.section));
        });

        // Theme Toggle
        this.elems.themeBtn.addEventListener('click', () => this.toggleTheme());

        // Start Quiz
        this.elems.startBtn.addEventListener('click', () => this.startQuiz());

        // Builder Form
        this.elems.builderForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveCustomQuestion();
        });

        // Clear History
        this.elems.clearHistoryBtn.addEventListener('click', () => this.clearHistory());

        // Source Switch
        document.getElementById('quiz-source').addEventListener('change', (e) => {
            document.getElementById('api-options').classList.toggle('hidden', e.target.value === 'custom');
        });
    },

    // Navigation Logic
    navigateTo(sectionId) {
        this.elems.sections.forEach(s => s.classList.remove('active'));
        this.elems.navBtns.forEach(b => b.classList.remove('active'));

        document.getElementById(`${sectionId}-section`).classList.add('active');
        document.querySelector(`.nav-btn[data-section="${sectionId}"]`).classList.add('active');
        
        // Stop quiz if leaving play section
        if (sectionId !== 'play') {
            this.stopTimer();
        }
    },

    // Theme Logic
    toggleTheme() {
        const isDark = document.body.classList.contains('dark-mode');
        if (isDark) {
            document.body.classList.replace('dark-mode', 'light-mode');
            this.elems.themeBtn.textContent = '🌙';
            localStorage.setItem('theme', 'light');
        } else {
            document.body.classList.replace('light-mode', 'dark-mode');
            this.elems.themeBtn.textContent = '☀️';
            localStorage.setItem('theme', 'dark');
        }
    },

    checkTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        if (savedTheme === 'dark') {
            document.body.classList.replace('light-mode', 'dark-mode');
            this.elems.themeBtn.textContent = '☀️';
        }
    },

    // Quiz Logic
    async startQuiz() {
        const source = document.getElementById('quiz-source').value;
        this.state.source = source;
        this.state.score = 0;
        this.state.currentQuestionIndex = 0;
        
        this.showLoader(true);

        try {
            if (source === 'api') {
                const category = document.getElementById('quiz-category').value;
                const difficulty = document.getElementById('quiz-difficulty').value;
                let url = `https://opentdb.com/api.php?amount=10&type=multiple`;
                if (category !== 'any') url += `&category=${category}`;
                if (difficulty !== 'any') url += `&difficulty=${difficulty}`;
                
                const response = await fetch(url);
                const data = await response.json();
                
                if (data.results && data.results.length > 0) {
                    this.state.questions = data.results.map(q => ({
                        question: q.question,
                        correct: q.correct_answer,
                        options: this.shuffle([...q.incorrect_answers, q.correct_answer])
                    }));
                } else {
                    throw new Error("Pas assez de questions trouvées.");
                }
            } else {
                if (this.state.customQuizzes.length < 5) {
                    alert("Créez au moins 5 questions avant de lancer un quiz personnalisé !");
                    this.showLoader(false);
                    return;
                }
                this.state.questions = this.shuffle([...this.state.customQuizzes]).slice(0, 10);
            }

            this.elems.quizOptions.classList.add('hidden');
            this.elems.quizGame.classList.remove('hidden');
            this.renderQuestion();
            this.saveSession();
        } catch (error) {
            alert("Erreur lors du chargement du quiz : " + error.message);
        } finally {
            this.showLoader(false);
        }
    },

    renderQuestion() {
        const question = this.state.questions[this.state.currentQuestionIndex];
        this.elems.questionText.innerHTML = question.question;
        this.elems.optionsContainer.innerHTML = '';
        this.elems.feedbackElem.classList.add('hidden');
        
        question.options.forEach((opt, idx) => {
            const btn = document.createElement('button');
            btn.className = 'option-btn';
            btn.innerHTML = opt;
            btn.onclick = () => this.handleAnswer(opt, btn);
            this.elems.optionsContainer.appendChild(btn);
        });

        // Update UI
        this.updateProgress();
        this.resetTimer();
    },

    handleAnswer(selected, btnElem) {
        this.stopTimer();
        const question = this.state.questions[this.state.currentQuestionIndex];
        const isCorrect = selected === question.correct;
        
        // Disable all buttons
        const allBtns = this.elems.optionsContainer.querySelectorAll('.option-btn');
        allBtns.forEach(btn => {
            btn.disabled = true;
            if (btn.innerHTML === question.correct) {
                btn.classList.add('correct');
            }
        });

        if (isCorrect) {
            this.state.score++;
            this.showFeedback("Bonne réponse ! ✨", "correct");
        } else {
            btnElem.classList.add('incorrect');
            this.showFeedback("Mauvaise réponse... ❌", "incorrect");
        }

        this.elems.scoreElem.textContent = `Score: ${this.state.score}`;

        setTimeout(() => {
            this.state.currentQuestionIndex++;
            if (this.state.currentQuestionIndex < this.state.questions.length) {
                this.renderQuestion();
                this.saveSession();
            } else {
                this.finishQuiz();
            }
        }, 1500);
    },

    showFeedback(text, type) {
        this.elems.feedbackElem.textContent = text;
        this.elems.feedbackElem.className = `feedback-msg ${type}`;
        this.elems.feedbackElem.classList.remove('hidden');
    },

    finishQuiz() {
        this.elems.quizGame.classList.add('hidden');
        this.elems.quizResults.classList.remove('hidden');
        
        const total = this.state.questions.length;
        const accuracy = Math.round((this.state.score / total) * 100);
        
        this.elems.finalScoreElem.textContent = `${this.state.score}/${total}`;
        this.elems.accuracyElem.textContent = `${accuracy}%`;
        
        this.saveToHistory();
        this.clearSession();
    },

    resetQuiz() {
        this.elems.quizResults.classList.add('hidden');
        this.elems.quizOptions.classList.remove('hidden');
    },

    // Timer Logic
    resetTimer() {
        this.stopTimer();
        this.state.timer = 15;
        this.updateTimerUI();
        
        this.state.timerInterval = setInterval(() => {
            this.state.timer--;
            this.updateTimerUI();
            
            if (this.state.timer <= 0) {
                this.handleTimeUp();
            }
        }, 1000);
    },

    stopTimer() {
        if (this.state.timerInterval) {
            clearInterval(this.state.timerInterval);
        }
    },

    updateTimerUI() {
        this.elems.timerElem.textContent = `⏱️ ${this.state.timer}s`;
        if (this.state.timer <= 5) {
            this.elems.timerElem.style.color = 'var(--danger)';
        } else {
            this.elems.timerElem.style.color = 'inherit';
        }
    },

    handleTimeUp() {
        this.stopTimer();
        const allBtns = this.elems.optionsContainer.querySelectorAll('.option-btn');
        allBtns.forEach(btn => btn.disabled = true);
        
        const question = this.state.questions[this.state.currentQuestionIndex];
        allBtns.forEach(btn => {
            if (btn.innerHTML === question.correct) btn.classList.add('correct');
        });

        this.showFeedback("Temps écoulé ! ⏰", "incorrect");

        setTimeout(() => {
            this.state.currentQuestionIndex++;
            if (this.state.currentQuestionIndex < this.state.questions.length) {
                this.renderQuestion();
            } else {
                this.finishQuiz();
            }
        }, 1500);
    },

    // UI Utilities
    updateProgress() {
        const current = this.state.currentQuestionIndex + 1;
        const total = this.state.questions.length;
        const percent = (current / total) * 100;
        
        this.elems.progressBar.style.width = `${percent}%`;
        this.elems.questionCounter.textContent = `Question ${current}/${total}`;
    },

    showLoader(show) {
        this.elems.loader.classList.toggle('hidden', !show);
    },

    shuffle(array) {
        return array.sort(() => Math.random() - 0.5);
    },

    // Builder Logic
    saveCustomQuestion() {
        const qText = document.getElementById('q-text').value;
        const optElems = document.querySelectorAll('.opt-text');
        const correctIdx = document.querySelector('input[name="correct-answer"]:checked').value;
        
        const options = Array.from(optElems).map(el => el.value);
        const correct = options[parseInt(correctIdx)];

        const newQ = {
            question: qText,
            options: options,
            correct: correct
        };

        this.state.customQuizzes.push(newQ);
        localStorage.setItem('custom_quizzes', JSON.stringify(this.state.customQuizzes));
        
        this.elems.builderForm.reset();
        this.updateCustomCount();
        this.renderCustomPreview();
        alert("Question enregistrée !");
    },

    updateCustomCount() {
        this.elems.customCountElem.textContent = this.state.customQuizzes.length;
        this.renderCustomPreview();
    },

    renderCustomPreview() {
        this.elems.questionsPreview.innerHTML = '';
        if (this.state.customQuizzes.length === 0) {
            this.elems.questionsPreview.innerHTML = '<p class="text-muted">Aucune question créée.</p>';
            return;
        }

        this.state.customQuizzes.slice().reverse().forEach((q, idx) => {
            const div = document.createElement('div');
            div.className = 'question-preview-item';
            div.innerHTML = `
                <span>${q.question.substring(0, 50)}${q.question.length > 50 ? '...' : ''}</span>
                <button class="btn btn-danger btn-sm" onclick="app.deleteCustom(${this.state.customQuizzes.length - 1 - idx})">🗑️</button>
            `;
            this.elems.questionsPreview.appendChild(div);
        });
    },

    deleteCustom(index) {
        this.state.customQuizzes.splice(index, 1);
        localStorage.setItem('custom_quizzes', JSON.stringify(this.state.customQuizzes));
        this.updateCustomCount();
    },

    // History Logic
    saveToHistory() {
        const historyItem = {
            date: new Date().toLocaleString('fr-FR'),
            score: this.state.score,
            total: this.state.questions.length,
            type: this.state.source === 'api' ? 'API' : 'Perso'
        };

        this.state.history.unshift(historyItem);
        if (this.state.history.length > 20) this.state.history.pop();
        
        localStorage.setItem('quiz_history', JSON.stringify(this.state.history));
        this.renderHistory();
    },

    renderHistory() {
        this.elems.historyList.innerHTML = '';
        if (this.state.history.length === 0) {
            this.elems.historyList.innerHTML = '<p class="empty-msg">Aucun score enregistré pour le moment.</p>';
            return;
        }

        this.state.history.forEach(item => {
            const div = document.createElement('div');
            div.className = 'history-item';
            div.innerHTML = `
                <div class="history-info">
                    <h4>Quiz ${item.type}</h4>
                    <span class="history-date">${item.date}</span>
                </div>
                <div class="history-score">${item.score}/${item.total}</div>
            `;
            this.elems.historyList.appendChild(div);
        });
    },

    clearHistory() {
        if (confirm("Voulez-vous vraiment supprimer tout l'historique ?")) {
            this.state.history = [];
            localStorage.removeItem('quiz_history');
            this.renderHistory();
        }
    },

    // Session Persistence
    saveSession() {
        const sessionData = {
            questions: this.state.questions,
            currentQuestionIndex: this.state.currentQuestionIndex,
            score: this.state.score,
            source: this.state.source
        };
        sessionStorage.setItem('current_game', JSON.stringify(sessionData));
    },

    restoreSession() {
        const saved = sessionStorage.getItem('current_game');
        if (saved) {
            const data = JSON.parse(saved);
            if (confirm("Voulez-vous reprendre votre partie en cours ?")) {
                this.state.questions = data.questions;
                this.state.currentQuestionIndex = data.currentQuestionIndex;
                this.state.score = data.score;
                this.state.source = data.source;
                
                this.navigateTo('play');
                this.elems.quizOptions.classList.add('hidden');
                this.elems.quizGame.classList.remove('hidden');
                this.renderQuestion();
            } else {
                this.clearSession();
            }
        }
    },

    clearSession() {
        sessionStorage.removeItem('current_game');
    }
};

// Start the app
document.addEventListener('DOMContentLoaded', () => app.init());
