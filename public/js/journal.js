/**
 * Journal Controller for MindEase.
 * Coordinates user journal submission, loading status selectors, analysis report DOM generation,
 * crisis banner handling, local logs caching, and redirects to the mindfulness calm coach.
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Query Bindings ---
  const txtJournal = document.getElementById('txt-journal');
  const btnAnalyze = document.getElementById('btn-analyze-journal');
  const loader = document.getElementById('journal-loader');
  const promptChips = document.querySelectorAll('.prompt-chip-btn');
  const inlineMoodButtons = document.querySelectorAll('.inline-mood-btn');
  
  // Report Elements
  const reportEmpty = document.getElementById('report-empty');
  const reportContent = document.getElementById('report-content');
  const lblReportDate = document.getElementById('lbl-report-date');
  const lblReportStress = document.getElementById('lbl-report-stress');
  const lblReportBurnout = document.getElementById('lbl-report-burnout');
  const lblMoodAnalysis = document.getElementById('lbl-report-mood-analysis');
  const triggersCloud = document.getElementById('report-triggers-cloud');
  const copingList = document.getElementById('report-coping-list');
  const drillName = document.getElementById('lbl-drill-name');
  const drillDuration = document.getElementById('lbl-drill-duration');
  const drillSteps = document.getElementById('report-drill-steps');
  const btnUseDrill = document.getElementById('btn-use-drill');
  const lblEncouragement = document.getElementById('lbl-report-encouragement');

  /**
   * Currently selected inline mood rating from emojis bar (integer 1 to 5).
   * @type {number}
   */
  let selectedMood = 3; 

  /**
   * Cached custom mindfulness drill retrieved from the last API scan report.
   * @type {Object|null}
   */
  let customDrillData = null;

  // --- Inline Mood Picker Event Listeners ---
  inlineMoodButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      inlineMoodButtons.forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedMood = parseInt(btn.getAttribute('data-val'), 10);
    });
  });

  // Default selection initialization
  document.querySelector('.inline-mood-btn[data-val="3"]')?.classList.add('selected');

  // --- Prompt Chips Event Bindings ---
  promptChips.forEach(chip => {
    chip.addEventListener('click', () => {
      txtJournal.value = chip.getAttribute('data-prompt');
      txtJournal.focus();
    });
  });

  // --- Analyze Trigger Action ---
  btnAnalyze.addEventListener('click', async () => {
    const text = txtJournal.value.trim();
    if (!text) {
      alert('Please write down your feelings or revision thoughts first.');
      return;
    }

    const examType = localStorage.getItem('mindease_exam_type') || 'JEE';

    // UI Loading locks
    btnAnalyze.disabled = true;
    loader.style.display = 'inline-block';
    
    try {
      const data = await window.Api.analyzeJournal(text, selectedMood, examType);
      
      renderReport(data);
      saveJournalEntry(text, selectedMood, examType, data);

      if (window.incrementStreak) {
        window.incrementStreak();
      }

      txtJournal.value = '';
    } catch (error) {
      console.error('AI Journal Analysis interaction failed:', error);
      alert(`AI Analysis failed: ${error.message}`);
    } finally {
      btnAnalyze.disabled = false;
      loader.style.display = 'none';
    }
  });

  /**
   * Dynamically formats and renders the structured GenAI analysis scan report into the HTML DOM.
   * Handles visual alerts and crisis overlays if flagged.
   * @param {Object} data - The parsed stress scan response payload from the Express API.
   * @returns {void}
   */
  function renderReport(data) {
    reportEmpty.classList.add('hidden');
    reportContent.classList.remove('hidden');

    lblReportDate.textContent = new Date().toLocaleDateString(undefined, {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });

    lblReportStress.textContent = `${data.stressLevel}/10`;
    lblReportBurnout.textContent = data.burnoutRisk;

    // Apply color class maps
    lblReportBurnout.className = 'ind-val';
    if (data.burnoutRisk === 'High' || data.burnoutRisk === 'Severe') {
      lblReportBurnout.classList.add('text-red');
    } else if (data.burnoutRisk === 'Moderate') {
      lblReportBurnout.classList.add('text-orange');
    } else {
      lblReportBurnout.classList.add('text-green');
    }

    lblMoodAnalysis.textContent = data.moodAnalysis;

    // Stress triggers cloud layout
    triggersCloud.innerHTML = '';
    if (data.stressTriggers && data.stressTriggers.length > 0) {
      data.stressTriggers.forEach(t => {
        const tag = document.createElement('span');
        tag.className = 'tag-item';
        tag.textContent = t;
        triggersCloud.appendChild(tag);
      });
    } else {
      triggersCloud.innerHTML = '<span class="tag-item">No specific triggers found</span>';
    }

    // Coping steps list layout
    copingList.innerHTML = '';
    if (data.copingStrategies && data.copingStrategies.length > 0) {
      data.copingStrategies.forEach(s => {
        const li = document.createElement('li');
        li.textContent = s;
        copingList.appendChild(li);
      });
    }

    // Custom Mindfulness Drill layout
    if (data.mindfulnessDrill) {
      drillName.textContent = data.mindfulnessDrill.name || 'Mindfulness Exercise';
      drillDuration.textContent = data.mindfulnessDrill.duration || '3 min';
      drillSteps.innerHTML = '';
      if (data.mindfulnessDrill.instructions) {
        data.mindfulnessDrill.instructions.forEach(step => {
          const li = document.createElement('li');
          li.textContent = step;
          drillSteps.appendChild(li);
        });
      }
      customDrillData = data.mindfulnessDrill;
      btnUseDrill.style.display = 'block';
    } else {
      btnUseDrill.style.display = 'none';
    }

    lblEncouragement.textContent = `"${data.encouragement}"`;

    // Remove previous crisis flags
    const oldBanner = reportContent.querySelector('.crisis-alert-banner');
    if (oldBanner) oldBanner.remove();

    // Render emergency crisis overlay banner if safety flag is activated
    if (data.crisisFlag) {
      const banner = document.createElement('div');
      banner.className = 'crisis-alert-banner';
      banner.innerHTML = `
        <h4>🚨 Crisis Support Information</h4>
        <p>Your scan indicates severe emotional distress. Please talk to a trusted adult or access these 24/7 free, confidential helplines:</p>
        <p>📞 <strong>AASRA Helpline</strong> (India): <a href="tel:919820466726">91-9820466726</a></p>
        <p>📞 <strong>Vandrevala Foundation</strong> (India): <a href="tel:9999666555">9999 666 555</a></p>
        <p>📞 <strong>KIRAN Helpline</strong>: <a href="tel:18005990019">1800-599-0019</a></p>
        <p>Your safety and health are more important than any exam cutoff score.</p>
      `;
      reportContent.insertBefore(banner, reportContent.firstChild);
    }
  }

  /**
   * Serializes and stores a completed journal entry inside the local browser localStorage log.
   * @param {string} text - The raw logged text.
   * @param {number} mood - Subjective mood score.
   * @param {string} examType - Target competitive exam.
   * @param {Object} analysis - Structured AI scan results.
   * @returns {void}
   */
  function saveJournalEntry(text, mood, examType, analysis) {
    try {
      const list = JSON.parse(localStorage.getItem('mindease_journals')) || [];
      const entry = {
        date: new Date().toISOString(),
        text,
        mood,
        examType,
        analysis
      };
      list.push(entry);
      localStorage.setItem('mindease_journals', JSON.stringify(list));
    } catch (e) {
      console.warn('Failed to cache journal log to local storage:', e.message);
    }
  }

  // --- Redirect to Calm Zone presets ---
  btnUseDrill.addEventListener('click', () => {
    if (!customDrillData) return;
    
    // Cache instructions in sessionStorage for the mindfulness controller to fetch
    sessionStorage.setItem('mindease_custom_drill', JSON.stringify(customDrillData));

    // Swap active tab target
    const tabCalm = document.getElementById('tab-calm');
    if (tabCalm) {
      tabCalm.click();
      
      const selectPreset = document.getElementById('breath-preset');
      if (selectPreset) {
        let customOpt = selectPreset.querySelector('option[value="custom"]');
        if (!customOpt) {
          customOpt = document.createElement('option');
          customOpt.value = 'custom';
          selectPreset.appendChild(customOpt);
        }
        customOpt.textContent = `Custom Drill: ${customDrillData.name}`;
        customOpt.selected = true;
        
        selectPreset.dispatchEvent(new Event('change'));
      }
    }
  });
});
