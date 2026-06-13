/**
 * Core Application Controller for MindEase.
 * Manages single-page app routing, global streaks tracking, countdown calculations,
 * settings configs, dashboard statistics aggregators, and metrics graph layouts.
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- UI Elements ---
  const navTabs = document.querySelectorAll('.nav-tab');
  const tabContents = document.querySelectorAll('.tab-content');
  const examSelector = document.getElementById('exam-selector');
  const lblTargetExam = document.getElementById('lbl-target-exam');
  const lblCountdown = document.getElementById('lbl-countdown');
  const streakCount = document.getElementById('streak-count');
  const btnSettings = document.getElementById('btn-settings');
  const settingsModal = document.getElementById('settings-modal');
  const btnCloseSettings = document.getElementById('btn-close-settings');
  const btnSaveSettings = document.getElementById('btn-save-settings');
  const btnResetData = document.getElementById('btn-reset-data');
  const inputExamDate = document.getElementById('settings-exam-date');
  const inputApiKey = document.getElementById('settings-api-key');
  const moodButtons = document.querySelectorAll('.mood-btn');
  const moodFeedbackMsg = document.getElementById('mood-feedback-msg');
  const lblWellbeingIndex = document.getElementById('lbl-wellbeing-index');
  const lblWellbeingStatus = document.getElementById('lbl-wellbeing-status');
  const progressCircle = document.getElementById('progress-circle');

  /**
   * Internal Application State Structure.
   * @type {Object}
   * @property {string} examType - Target competitive exam abbreviation (e.g. 'JEE').
   * @property {string} examDate - ISO format string of the target exam date (e.g. '2027-05-01').
   * @property {number} streak - Consecutive days logged streak.
   * @property {string} lastLoggedDate - Date string of the last entry logged ('YYYY-MM-DD').
   * @property {Array<Object>} journals - Saved journal list.
   * @property {Array<Object>} moodLogs - Subjective mood track logs list.
   */
  let appState = {
    examType: localStorage.getItem('mindease_exam_type') || 'JEE',
    examDate: localStorage.getItem('mindease_exam_date') || '2027-05-01',
    streak: parseInt(localStorage.getItem('mindease_streak')) || 0,
    lastLoggedDate: localStorage.getItem('mindease_last_logged_date') || '',
    journals: JSON.parse(localStorage.getItem('mindease_journals')) || [],
    moodLogs: JSON.parse(localStorage.getItem('mindease_mood_logs')) || []
  };

  /**
   * Initializes page states, countdown timers, event listeners, and aggregates statistics.
   * @returns {void}
   */
  function init() {
    examSelector.value = appState.examType;
    lblTargetExam.textContent = appState.examType;
    inputExamDate.value = appState.examDate;
    inputApiKey.value = window.Api.getLocalApiKey();
    
    setupNavigation();
    checkAndUpdateStreak(false);
    updateCountdown();
    
    // Refresh countdown every minute
    setInterval(updateCountdown, 60000);

    setupSettingsModal();
    setupMoodLogger();
    updateDashboardMetrics();
  }

  /**
   * Binds SPA navigation tabs, swapping class tags and triggering metrics refresh.
   * @returns {void}
   */
  function setupNavigation() {
    navTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const targetTab = tab.getAttribute('data-tab');
        
        navTabs.forEach(t => {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');

        tabContents.forEach(content => {
          if (content.id === `sec-${targetTab}`) {
            content.classList.add('active');
          } else {
            content.classList.remove('active');
          }
        });

        if (targetTab === 'dashboard') {
          updateDashboardMetrics();
        }
      });
    });
  }

  // Bind dropdown selector events
  examSelector.addEventListener('change', (e) => {
    const selected = e.target.value;
    appState.examType = selected;
    localStorage.setItem('mindease_exam_type', selected);
    lblTargetExam.textContent = selected;
    updateCountdown();
    updateDashboardMetrics();
  });

  /**
   * Refreshes the target exam countdown calendar string shown on the dashboard card.
   * @returns {void}
   */
  function updateCountdown() {
    const examDate = new Date(appState.examDate);
    const today = new Date();
    
    examDate.setHours(0,0,0,0);
    today.setHours(0,0,0,0);

    const diffTime = examDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (isNaN(diffDays)) {
      lblCountdown.textContent = 'Not set';
    } else if (diffDays < 0) {
      lblCountdown.textContent = 'Exam is underway/completed!';
    } else if (diffDays === 0) {
      lblCountdown.textContent = 'Today is the exam day! Breathe and stay calm. You got this! ✨';
    } else {
      lblCountdown.textContent = `${diffDays} days`;
    }
  }

  /**
   * Performs calendar audits on previous logged dates to increment or clean consecutive streaks.
   * @param {boolean} logHappened - True if triggered by a new diary analysis/mood entry.
   * @returns {void}
   */
  function checkAndUpdateStreak(logHappened = false) {
    const todayStr = new Date().toISOString().split('T')[0];
    const lastLogged = appState.lastLoggedDate;

    if (logHappened) {
      if (lastLogged === todayStr) {
        // Already logged today
      } else {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        if (lastLogged === yesterdayStr) {
          appState.streak += 1;
        } else {
          appState.streak = 1;
        }
        appState.lastLoggedDate = todayStr;
        localStorage.setItem('mindease_last_logged_date', todayStr);
        localStorage.setItem('mindease_streak', appState.streak.toString());
      }
    } else {
      if (lastLogged) {
        const today = new Date();
        today.setHours(0,0,0,0);
        const lastLog = new Date(lastLogged);
        lastLog.setHours(0,0,0,0);
        
        const diffDays = Math.floor((today - lastLog) / (1000 * 60 * 60 * 24));
        if (diffDays > 1) {
          appState.streak = 0;
          localStorage.setItem('mindease_streak', '0');
        }
      }
    }
    streakCount.textContent = appState.streak;
  }

  /**
   * Global helper hook allowing other scripts (e.g. journal.js) to trigger consecutive streak steps.
   * @global
   */
  window.incrementStreak = () => {
    checkAndUpdateStreak(true);
  };

  /**
   * Configures event bindings on the settings modal, handles data exports, resets, and saves.
   * @returns {void}
   */
  function setupSettingsModal() {
    btnSettings.addEventListener('click', () => {
      settingsModal.classList.remove('hidden');
      inputApiKey.value = window.Api.getLocalApiKey();
    });

    btnCloseSettings.addEventListener('click', () => {
      settingsModal.classList.add('hidden');
    });

    settingsModal.addEventListener('click', (e) => {
      if (e.target === settingsModal) {
        settingsModal.classList.add('hidden');
      }
    });

    document.getElementById('settings-form').addEventListener('submit', (e) => {
      e.preventDefault();
      
      const newDate = inputExamDate.value;
      const newKey = inputApiKey.value.trim();

      appState.examDate = newDate;
      localStorage.setItem('mindease_exam_date', newDate);
      
      window.Api.setLocalApiKey(newKey);
      
      updateCountdown();
      settingsModal.classList.add('hidden');
      alert('Settings saved successfully!');
    });

    btnResetData.addEventListener('click', () => {
      if (confirm('Are you absolutely sure you want to delete ALL local data? This will clear your streak, logs, and API keys.')) {
        localStorage.clear();
        appState = {
          examType: 'JEE',
          examDate: '2027-05-01',
          streak: 0,
          lastLoggedDate: '',
          journals: [],
          moodLogs: []
        };
        window.Api.setLocalApiKey('');
        init();
        settingsModal.classList.add('hidden');
        alert('All local storage cleared.');
      }
    });
  }

  /**
   * Sets up instant mood logging options on the overview dashboard.
   * @returns {void}
   */
  function setupMoodLogger() {
    moodButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const rating = parseInt(btn.getAttribute('data-mood'));
        
        moodButtons.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');

        const moodEntry = {
          date: new Date().toISOString(),
          rating,
          examType: appState.examType
        };
        
        appState.moodLogs.push(moodEntry);
        localStorage.setItem('mindease_mood_logs', JSON.stringify(appState.moodLogs));
        
        window.incrementStreak();

        const feedbacks = [
          'It is okay to not feel okay. Be gentle with yourself. ❤️',
          'Exam stress is real. Validate your exhaustion, you are trying! 💜',
          'Rest is as important as revision. Take it step-by-step. 😌',
          'Nice! Keep this calm, focused state going. 🌟',
          'Awesome energy! Let\'s fuel your focus for today\'s targets! 🔥'
        ];
        moodFeedbackMsg.textContent = feedbacks[rating - 1];

        updateDashboardMetrics();
      });
    });
  }

  /**
   * Renders the horizontal bar graph showing the top 5 academic stress triggers inside Canvas.
   * @param {Object.<string, number>} triggersFreq - Map object containing stressor name keys and frequency numbers.
   * @returns {void}
   */
  function drawTriggersChart(triggersFreq) {
    const canvas = document.getElementById('triggerChart');
    const fallback = document.getElementById('chart-fallback');

    if (Object.keys(triggersFreq).length === 0) {
      canvas.style.display = 'none';
      fallback.style.display = 'block';
      return;
    }

    canvas.style.display = 'block';
    fallback.style.display = 'none';

    const ctx = canvas.getContext('2d');
    
    // Set internal canvas resolution to match actual display size (supporting high-DPI screens)
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    const displayWidth = rect.width || 300;
    const displayHeight = rect.height || 200;
    
    canvas.width = displayWidth * dpr;
    canvas.height = displayHeight * dpr;
    
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, displayWidth, displayHeight);

    const sortedTriggers = Object.entries(triggersFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const barHeight = 22;
    const barSpacing = 14;
    const chartYStart = 20;
    const maxVal = Math.max(...sortedTriggers.map(item => item[1]));

    ctx.font = '12px Plus Jakarta Sans, sans-serif';
    ctx.textBaseline = 'middle';

    // Dynamic layout columns based on actual width
    const labelWidth = Math.min(150, displayWidth * 0.35); // Allow up to 35% of width for labels
    const barStartX = labelWidth + 15;
    const maxBarWidth = Math.max(50, displayWidth - barStartX - 70); // leaves 70px on the right for count label

    sortedTriggers.forEach((item, index) => {
      const [name, val] = item;
      const y = chartYStart + index * (barHeight + barSpacing);
      const percentage = maxVal > 0 ? val / maxVal : 0;
      const barWidth = Math.max(20, percentage * maxBarWidth);

      // Label (Truncated if too long)
      ctx.fillStyle = '#cbd5e1';
      let displayName = name;
      if (ctx.measureText(displayName).width > labelWidth) {
        while (displayName.length > 0 && ctx.measureText(displayName + '...').width > labelWidth) {
          displayName = displayName.slice(0, -1);
        }
        displayName += '...';
      }
      ctx.fillText(displayName, 10, y + barHeight / 2);

      // Track track
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.beginPath();
      ctx.roundRect(barStartX, y, maxBarWidth, barHeight, 5);
      ctx.fill();

      // Active
      const gradient = ctx.createLinearGradient(barStartX, 0, barStartX + barWidth, 0);
      gradient.addColorStop(0, '#8b5cf6');
      gradient.addColorStop(1, '#14b8a6');
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(barStartX, y, barWidth, barHeight, 5);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${val} times`, barStartX + barWidth + 8, y + barHeight / 2);
    });
  }

  /**
   * Refreshes state values and updates the dashboard visual scores, triggers graph, and trend advice.
   * @returns {void}
   */
  function updateDashboardMetrics() {
    appState.journals = JSON.parse(localStorage.getItem('mindease_journals')) || [];
    appState.moodLogs = JSON.parse(localStorage.getItem('mindease_mood_logs')) || [];

    calculateWellbeingScore();

    const triggersFreq = {};
    appState.journals.forEach(j => {
      if (j.analysis && j.analysis.stressTriggers) {
        j.analysis.stressTriggers.forEach(t => {
          triggersFreq[t] = (triggersFreq[t] || 0) + 1;
        });
      }
    });

    drawTriggersChart(triggersFreq);
    renderWeeklyTrendInsights();
  }

  /**
   * Aggregates previous journals' stress ratings and mood logs into a unified wellbeing index (0-100).
   * Renders the radial chart and describes the current status warning/success states.
   * @returns {void}
   */
  function calculateWellbeingScore() {
    const hasJournals = appState.journals.length > 0;
    const hasMoods = appState.moodLogs.length > 0;

    if (!hasJournals && !hasMoods) {
      lblWellbeingIndex.textContent = '--';
      lblWellbeingStatus.textContent = 'No logs submitted yet';
      progressCircle.setAttribute('stroke-dasharray', '0, 100');
      return;
    }

    let journalsScore = 0;
    let stressAvg = 5;

    if (hasJournals) {
      const last5 = appState.journals.slice(-5);
      const stressSum = last5.reduce((sum, j) => sum + (j.analysis?.stressLevel || 5), 0);
      stressAvg = stressSum / last5.length;
      journalsScore = (10 - stressAvg) * 10;
    }

    let moodsScore = 60;
    if (hasMoods) {
      const last5Moods = appState.moodLogs.slice(-5);
      const moodAvg = last5Moods.reduce((sum, m) => sum + m.rating, 0) / last5Moods.length;
      moodsScore = moodAvg * 20;
    }

    let wellbeingIndex = 70;
    if (hasJournals && hasMoods) {
      wellbeingIndex = Math.round(journalsScore * 0.6 + moodsScore * 0.4);
    } else if (hasJournals) {
      wellbeingIndex = Math.round(journalsScore);
    } else {
      wellbeingIndex = Math.round(moodsScore);
    }

    lblWellbeingIndex.textContent = wellbeingIndex;
    progressCircle.setAttribute('stroke-dasharray', `${wellbeingIndex}, 100`);

    let status = '';
    let color = '';
    if (wellbeingIndex >= 80) {
      status = 'Excellent well-being! Keep shining. ✨';
      color = 'var(--accent-teal)';
    } else if (wellbeingIndex >= 60) {
      status = 'Healthy coping. Balance study with pauses.';
      color = 'var(--accent-teal)';
    } else if (wellbeingIndex >= 40) {
      status = 'Experiencing moderate stress. Take rest.';
      color = 'var(--color-warning)';
    } else {
      status = 'High burnout risk. Talk to Aura/Helpline.';
      color = 'var(--color-danger)';
    }

    lblWellbeingStatus.textContent = status;
    lblWellbeingStatus.style.color = color;
    progressCircle.style.stroke = color;
  }

  /**
   * Compiles and outputs personalized study and calm suggestions based on recent journal indicators.
   * @returns {void}
   */
  function renderWeeklyTrendInsights() {
    const insightBox = document.getElementById('insight-content');
    if (appState.journals.length === 0) {
      insightBox.innerHTML = `<p class="empty-state">Write daily journals to see long-term emotional patterns and weekly progress here.</p>`;
      return;
    }

    const lastEntry = appState.journals[appState.journals.length - 1];
    const triggerString = lastEntry.analysis?.stressTriggers?.slice(0, 3).join(', ') || 'general exam loads';
    const burnout = lastEntry.analysis?.burnoutRisk || 'Low';

    let advice = '';
    if (burnout === 'Severe' || burnout === 'High') {
      advice = 'Your logs show symptoms of academic exhaustion. Please prioritize a full day off mock-tests and take deep visual pauses.';
    } else {
      advice = 'You are pacing well! Maintain your pomodoro cycles and don\'t skip meals.';
    }

    insightBox.innerHTML = `
      <p>🎯 <strong>Recent Key Stressors:</strong> ${triggerString}</p>
      <p class="insight-highlight">🧠 <strong>Aura's Focus Tip:</strong> ${advice}</p>
      <p style="margin-top: 10px; font-size:12.5px; color: var(--text-muted);">
        Last scanned journal mood: <strong>${lastEntry.analysis?.moodAnalysis || 'Normal'}</strong>. Keep journaling to compile full weekly graphs.
      </p>
    `;
  }

  init();

  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      const activeTab = document.querySelector('.nav-tab.active');
      if (activeTab && activeTab.getAttribute('data-tab') === 'dashboard') {
        updateDashboardMetrics();
      }
    }, 150);
  });
});
