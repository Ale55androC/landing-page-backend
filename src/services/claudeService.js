import Anthropic from '@anthropic-ai/sdk';
import { getSystemPrompt, getEditSystemPrompt } from './designSystem.js';
import { logger } from '../utils/logger.js';

let anthropic = null;

function getClient() {
  if (!anthropic) {
    anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }
  return anthropic;
}

/**
 * Generate landing page code using Claude API with streaming
 * @param {string} prompt - User's description of the landing page
 * @param {object} userPreferences - Optional user preferences (colors, brand name)
 * @param {function} onChunk - Callback for each streamed chunk
 * @returns {Promise<string>} - Complete generated code
 */
export async function generateLandingPage(prompt, userPreferences = {}, onChunk) {
  logger.info('Starting landing page generation');
  logger.debug('Prompt:', prompt);
  logger.debug('User preferences:', userPreferences);

  const systemPrompt = getSystemPrompt(userPreferences);

  try {
    const client = getClient();
    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8000,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: `Create a landing page based on this description:\n\n${prompt}\n\nGenerate only the React component code, starting with "function LandingPage()". Do not include any explanations or markdown.`,
        },
      ],
    });

    let fullContent = '';

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        const text = event.delta.text;
        fullContent += text;
        if (onChunk) {
          onChunk(text);
        }
      }
    }

    logger.info('Generation completed successfully');
    return fullContent;
  } catch (error) {
    logger.error('Claude API error:', error.message);
    throw error;
  }
}

/**
 * Generate landing page with SSE streaming
 * @param {object} res - Express response object
 * @param {string} prompt - User's description
 * @param {object} userPreferences - Optional preferences
 */
export async function streamLandingPage(res, prompt, userPreferences = {}) {
  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  // Send initial event
  res.write(`event: message_start\ndata: ${JSON.stringify({ type: 'message_start' })}\n\n`);

  const systemPrompt = getSystemPrompt(userPreferences);

  try {
    const client = getClient();
    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8000,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: `Create a landing page based on this description:\n\n${prompt}\n\nGenerate only the React component code, starting with "function LandingPage()". Do not include any explanations or markdown.`,
        },
      ],
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        const data = {
          type: 'content_block_delta',
          delta: {
            type: 'text_delta',
            text: event.delta.text,
          },
        };
        res.write(`event: content_block_delta\ndata: ${JSON.stringify(data)}\n\n`);
      }
    }

    // Send completion event
    res.write(`event: message_stop\ndata: ${JSON.stringify({ type: 'message_stop' })}\n\n`);
    res.end();

    logger.info('Streaming completed successfully');
  } catch (error) {
    logger.error('Streaming error:', error.message);

    const errorData = {
      type: 'error',
      error: {
        message: error.message,
        code: error.status || 500,
      },
    };
    res.write(`event: error\ndata: ${JSON.stringify(errorData)}\n\n`);
    res.end();
  }
}

/**
 * Edit existing landing page with SSE streaming
 * @param {object} res - Express response object
 * @param {string} currentCode - Current landing page code
 * @param {string} editRequest - User's edit request
 * @param {object} userPreferences - Optional preferences
 */
export async function streamEditLandingPage(res, currentCode, editRequest, userPreferences = {}) {
  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  // Send initial event
  res.write(`event: message_start\ndata: ${JSON.stringify({ type: 'message_start' })}\n\n`);

  const systemPrompt = getEditSystemPrompt(userPreferences);

  try {
    const client = getClient();
    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8000,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: `Here is the current landing page code:\n\n\`\`\`jsx\n${currentCode}\n\`\`\`\n\nPlease make the following changes: ${editRequest}\n\nReturn ONLY the complete updated React component code. Do not include explanations or markdown code blocks.`,
        },
      ],
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        const data = {
          type: 'content_block_delta',
          delta: {
            type: 'text_delta',
            text: event.delta.text,
          },
        };
        res.write(`event: content_block_delta\ndata: ${JSON.stringify(data)}\n\n`);
      }
    }

    // Send completion event
    res.write(`event: message_stop\ndata: ${JSON.stringify({ type: 'message_stop' })}\n\n`);
    res.end();

    logger.info('Edit streaming completed successfully');
  } catch (error) {
    logger.error('Edit streaming error:', error.message);

    const errorData = {
      type: 'error',
      error: {
        message: error.message,
        code: error.status || 500,
      },
    };
    res.write(`event: error\ndata: ${JSON.stringify(errorData)}\n\n`);
    res.end();
  }
}
