import express from 'express';
import { streamLandingPage, streamEditLandingPage } from '../services/claudeService.js';
import { availableFonts } from '../services/designSystem.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Validate prompt
const validatePrompt = (prompt) => {
  if (!prompt || typeof prompt !== 'string') {
    return { valid: false, error: 'Prompt is required and must be a string' };
  }
  if (prompt.trim().length < 10) {
    return { valid: false, error: 'Prompt must be at least 10 characters long' };
  }
  if (prompt.length > 5000) {
    return { valid: false, error: 'Prompt must be less than 5000 characters' };
  }
  return { valid: true };
};

/**
 * POST /api/generate
 * Generate a landing page from a prompt using streaming
 */
router.post('/generate', async (req, res, next) => {
  try {
    const { prompt, userPreferences = {} } = req.body;

    logger.info('Generate request received');
    logger.debug('Request body:', { prompt: prompt?.substring(0, 100), userPreferences });

    // Validate prompt
    const validation = validatePrompt(prompt);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    // Stream the response
    await streamLandingPage(res, prompt.trim(), userPreferences);
  } catch (error) {
    logger.error('Generate endpoint error:', error);
    next(error);
  }
});

/**
 * POST /api/edit
 * Edit an existing landing page based on user request
 */
router.post('/edit', async (req, res, next) => {
  try {
    const { currentCode, editRequest, userPreferences = {} } = req.body;

    logger.info('Edit request received');
    logger.debug('Edit request:', editRequest?.substring(0, 100));

    // Validate inputs
    if (!currentCode || typeof currentCode !== 'string') {
      return res.status(400).json({ error: 'Current code is required' });
    }
    if (!editRequest || typeof editRequest !== 'string') {
      return res.status(400).json({ error: 'Edit request is required' });
    }
    if (editRequest.trim().length < 3) {
      return res.status(400).json({ error: 'Edit request must be at least 3 characters' });
    }

    // Stream the edited response
    await streamEditLandingPage(res, currentCode, editRequest.trim(), userPreferences);
  } catch (error) {
    logger.error('Edit endpoint error:', error);
    next(error);
  }
});

/**
 * GET /api/fonts
 * Get available fonts
 */
router.get('/fonts', (req, res) => {
  res.json({ fonts: availableFonts });
});

/**
 * GET /api/generate/test
 * Test endpoint for quick validation
 */
router.get('/generate/test', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Generate endpoint is working',
    timestamp: new Date().toISOString(),
  });
});

export default router;
