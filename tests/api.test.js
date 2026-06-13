import request from 'supertest';
import app from '../server.js';
import { jest } from '@jest/globals';
import { GoogleGenerativeAI } from '@google/generative-ai';

describe('MindEase Express API Endpoints', () => {
  let generateContentMock;
  let spyGetModel;

  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.GEMINI_API_KEY = 'Ab8RN6Ijz7wenr01IJKu1ewftV02mWEVNz9vxEI6XNRp42YLeg';

    // Mock the GoogleGenerativeAI prototype method
    generateContentMock = jest.fn();
    spyGetModel = jest.spyOn(GoogleGenerativeAI.prototype, 'getGenerativeModel').mockReturnValue({
      generateContent: generateContentMock
    });
  });

  afterAll(() => {
    spyGetModel.mockRestore();
  });

  beforeEach(() => {
    generateContentMock.mockReset();

    // Default mock response behavior
    generateContentMock.mockImplementation((options) => {
      // Stringify input parameter options to check prompts
      const text = JSON.stringify(options);

      if (text.includes('Journal Entry') || text.includes('Student Journal Entry')) {
        return Promise.resolve({
          response: {
            text: () => JSON.stringify({
              stressLevel: 3,
              burnoutRisk: "Low",
              moodAnalysis: "Feeling neutral about preparation progress.",
              stressTriggers: ["Mock Exam Fatigue"],
              copingStrategies: ["Take a 5-min walk", "Solve simple questions first"],
              mindfulnessDrill: {
                name: "Calculus Deep Breath",
                duration: "3 minutes",
                instructions: ["Inhale for 4s", "Hold for 4s", "Exhale for 4s"]
              },
              encouragement: "You are making steady progress. Keep going!",
              crisisFlag: false
            })
          }
        });
      } else {
        return Promise.resolve({
          response: {
            text: () => "Aura: I am here to help you get through your exam preparation. Let's take it one step at a time."
          }
        });
      }
    });
  });

  describe('POST /api/analyze-journal', () => {
    it('should return 400 if journalText is missing', async () => {
      const res = await request(app)
        .post('/api/analyze-journal')
        .send({ moodRating: 3 });

      expect(res.statusCode).toBe(400);
      expect(res.body).toHaveProperty('error', 'Journal text must be a non-empty string.');
    });

    it('should return 401 if API key is missing', async () => {
      const originalKey = process.env.GEMINI_API_KEY;
      delete process.env.GEMINI_API_KEY;

      try {
        const res = await request(app)
          .post('/api/analyze-journal')
          .send({ journalText: 'I am stressed about my CAT exam.', moodRating: 3 });

        expect(res.statusCode).toBe(401);
        expect(res.body.error).toContain('Gemini API Key is missing');
      } finally {
        process.env.GEMINI_API_KEY = originalKey;
      }
    });

    it('should analyze journal and return structured data when keys are provided', async () => {
      const res = await request(app)
        .post('/api/analyze-journal')
        .send({
          journalText: 'Preparing for JEE organic chemistry and feeling stuck on backlogs.',
          moodRating: 2,
          examType: 'JEE'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('stressLevel');
      expect(res.body).toHaveProperty('burnoutRisk');
      expect(res.body.stressTriggers).toContain('Mock Exam Fatigue');
      expect(generateContentMock).toHaveBeenCalled();
    });

    it('should trigger crisisFlag when suicidal language is detected in journal', async () => {
      const res = await request(app)
        .post('/api/analyze-journal')
        .send({
          journalText: 'I want to end my life, JEE is too hard.',
          moodRating: 1
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.crisisFlag).toBe(true);
    });
  });

  describe('POST /api/chat', () => {
    it('should return 400 if messages list is missing', async () => {
      const res = await request(app)
        .post('/api/chat')
        .send({ examType: 'NEET' });

      expect(res.statusCode).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('should return chat response from assistant', async () => {
      const res = await request(app)
        .post('/api/chat')
        .send({
          messages: [{ role: 'user', content: 'How do I balance Physics and Chemistry?' }],
          examType: 'JEE'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('reply');
      expect(res.body.crisisFlag).toBe(false);
      expect(generateContentMock).toHaveBeenCalled();
    });

    it('should intercept severe statements and return crisis response instantly', async () => {
      const res = await request(app)
        .post('/api/chat')
        .send({
          messages: [{ role: 'user', content: 'I want to kill myself tonight.' }],
          examType: 'UPSC'
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.crisisFlag).toBe(true);
      expect(res.body.reply).toContain('AASRA Helpline');
      // Should NOT call Google API when crisis triggers client-side or static guardrails
      expect(generateContentMock).not.toHaveBeenCalled();
    });
  });
});
