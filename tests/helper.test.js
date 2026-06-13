// Utility Helpers Test Suite for MindEase

// Extract local versions of frontend algorithms for testing
function formatMessageText(text) {
  let escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

  escaped = escaped.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  escaped = escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return escaped;
}

function calculateCountdown(examDateStr, todayDateStr) {
  const examDate = new Date(examDateStr);
  const today = new Date(todayDateStr);
  
  examDate.setHours(0,0,0,0);
  today.setHours(0,0,0,0);

  const diffTime = examDate - today;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function verifyStreak(lastLoggedDateStr, todayDateStr, currentStreak) {
  if (!lastLoggedDateStr) return { streak: 1, lastLogged: todayDateStr };

  const lastLog = new Date(lastLoggedDateStr);
  const today = new Date(todayDateStr);
  lastLog.setHours(0,0,0,0);
  today.setHours(0,0,0,0);

  const diffDays = Math.floor((today - lastLog) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    // Already logged today, streak unchanged
    return { streak: currentStreak, lastLogged: lastLoggedDateStr };
  } else if (diffDays === 1) {
    // Logged yesterday, increment
    return { streak: currentStreak + 1, lastLogged: todayDateStr };
  } else {
    // Broken streak
    return { streak: 1, lastLogged: todayDateStr };
  }
}

describe('MindEase Frontend Helpers & Parsers', () => {

  describe('formatMessageText parser', () => {
    it('should escape raw HTML inputs to prevent XSS vulnerability', () => {
      const input = '<script>alert("hack")</script>';
      const output = formatMessageText(input);
      expect(output).not.toContain('<script>');
      expect(output).toBe('&lt;script&gt;alert(&quot;hack&quot;)&lt;/script&gt;');
    });

    it('should correctly format Markdown bold and italics', () => {
      const input = 'This is **bold** and this is *italic*.';
      const output = formatMessageText(input);
      expect(output).toBe('This is <strong>bold</strong> and this is <em>italic</em>.');
    });

    it('should translate markdown links to safe HTML anchors', () => {
      const input = 'Check out [AASRA Helpline](tel:919820466726) for support.';
      const output = formatMessageText(input);
      expect(output).toBe('Check out <a href="tel:919820466726" target="_blank" rel="noopener noreferrer">AASRA Helpline</a> for support.');
    });
  });

  describe('Date Countdown Helper', () => {
    it('should return correct positive days when exam is in future', () => {
      const days = calculateCountdown('2026-06-20', '2026-06-13');
      expect(days).toBe(7);
    });

    it('should return 0 when exam date matches today', () => {
      const days = calculateCountdown('2026-06-13', '2026-06-13');
      expect(days).toBe(0);
    });

    it('should return negative values when exam date has passed', () => {
      const days = calculateCountdown('2026-06-10', '2026-06-13');
      expect(days).toBe(-3);
    });
  });

  describe('Streak Verification Helper', () => {
    it('should initialize streak to 1 if no previous login exists', () => {
      const res = verifyStreak('', '2026-06-13', 0);
      expect(res.streak).toBe(1);
      expect(res.lastLogged).toBe('2026-06-13');
    });

    it('should maintain streak if user logs in again on the same day', () => {
      const res = verifyStreak('2026-06-13', '2026-06-13', 4);
      expect(res.streak).toBe(4);
      expect(res.lastLogged).toBe('2026-06-13');
    });

    it('should increment streak if user logs in on consecutive days', () => {
      const res = verifyStreak('2026-06-12', '2026-06-13', 4);
      expect(res.streak).toBe(5);
      expect(res.lastLogged).toBe('2026-06-13');
    });

    it('should reset streak to 1 if user skips a day', () => {
      const res = verifyStreak('2026-06-10', '2026-06-13', 4);
      expect(res.streak).toBe(1);
      expect(res.lastLogged).toBe('2026-06-13');
    });
  });
});
