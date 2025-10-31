
document.addEventListener('DOMContentLoaded', () => {
    const testTitleEl = document.getElementById('test-title');
    const testDescriptionEl = document.getElementById('test-description');
    const questionsContainer = document.getElementById('questions-container');
    const testForm = document.getElementById('test-form');
    const timeEl = document.getElementById('time');
    const testContainer = document.getElementById('test-container');
    const resultsContainer = document.getElementById('results-container');

    const urlParams = new URLSearchParams(window.location.search);
    const testId = urlParams.get('testId');
    let timerInterval;

    if (!testId) {
        window.location.href = '/index.html';
        return;
    }

    const loadTest = async () => {
        try {
            const test = await window.apiRequest('GET', `/tests/${testId}`);
            testTitleEl.textContent = test.title;
            testDescriptionEl.textContent = test.description;
            renderQuestions(test.questions);
            startTimer(test.duration_minutes);
        } catch (error) {
            console.error('Failed to load test', error);
            window.showNotification('Could not load the test.', 'error');
        }
    };

    const renderQuestions = (questions) => {
        questionsContainer.innerHTML = questions.map((q, index) => `
            <div class="question" id="question-${q.id}">
                <p><strong>${index + 1}. ${q.question_text}</strong></p>
                <div class="options">
                    ${renderOptions(q)}
                </div>
            </div>
        `).join('');
    };

    const renderOptions = (question) => {
        const type = question.question_type === 'single_choice' ? 'radio' : 'checkbox';
        return question.options.map(option => `
            <label>
                <input type="${type}" name="question_${question.id}" value="${option}">
                ${option}
            </label>
        `).join('');
    };

    const startTimer = (duration) => {
        let timeLeft = duration * 60;
        timerInterval = setInterval(() => {
            const minutes = Math.floor(timeLeft / 60);
            let seconds = timeLeft % 60;
            seconds = seconds < 10 ? '0' + seconds : seconds;
            timeEl.textContent = `${minutes}:${seconds}`;
            timeLeft--;
            if (timeLeft < 0) {
                clearInterval(timerInterval);
                window.showNotification('Time is up! Submitting your test.', 'error');
                submitTest();
            }
        }, 1000);
    };

    const submitTest = async () => {
        clearInterval(timerInterval);
        const formData = new FormData(testForm);
        const answers = [];
        // Extract answers from form data
        for (let [key, value] of formData.entries()) {
            if (key.startsWith('question_')) {
                const questionId = parseInt(key.split('_')[1], 10);
                answers.push({ question_id: questionId, answer: value });
            }
        }

        try {
            const result = await window.apiRequest('POST', `/tests/${testId}/submit`, { answers });
            displayResults(result);
        } catch (error) {
            console.error('Failed to submit test', error);
            window.showNotification(error.message || 'Failed to submit test.', 'error');
        }
    };

    testForm.addEventListener('submit', (e) => {
        e.preventDefault();
        submitTest();
    });

    const displayResults = async () => {
        testContainer.style.display = 'none';
        resultsContainer.style.display = 'block';

        try {
            const results = await window.apiRequest('GET', `/tests/${testId}/results`);
            document.getElementById('score').textContent = results.score.toFixed(2);
            document.getElementById('status').textContent = results.passed ? 'Passed' : 'Failed';

            const answersReview = document.getElementById('answers-review');
            answersReview.innerHTML = results.answers.map(a => `
                <div class="review-item ${a.is_correct ? 'correct' : 'incorrect'}">
                    <p><strong>${a.question_text}</strong></p>
                    <p>Your answer: ${a.answer || 'Not answered'}</p>
                    <p>Correct answer: ${a.correct_answer}</p>
                </div>
            `).join('');

        } catch (error) {
            console.error('Failed to display results', error);
            resultsContainer.innerHTML = `<p>There was an error loading your results.</p> <a href="index.html" class="btn">Back to Dashboard</a>`;
        }
    };


    loadTest();
});
